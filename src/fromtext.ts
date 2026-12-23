import {Temporal} from './temporal-impl';
import {RRuleTemporal, allowedWeekdays, type Freq, type TemporalZonedDateTimeInput} from './index';
import {
  formatTime,
  localizedDateFormat,
  nthWeekday,
  numberedMonth,
  ordinal,
  resolveTextLocale,
  tzAbbreviation,
  type LocaleData,
} from './text-locales';

export interface FromTextOptions {
  /**
   * DTSTART of the rule. Takes precedence over a "starting from" date in the text. Without
   * either, the rule starts today, at the first time of day the text names (or midnight).
   */
  dtstart?: TemporalZonedDateTimeInput;
  /**
   * Time zone of the rule when `dtstart` is not given. Required when the text only has the
   * abbreviation of a time zone other than UTC, because one such as "CST" does not identify it.
   */
  tzid?: string;
  /** The additional dates. Required when the text only contains their number. */
  rDate?: TemporalZonedDateTimeInput[];
  /** The excluded dates. Required when the text only contains their number. */
  exDate?: TemporalZonedDateTimeInput[];
}

/** `digits` is how many of the units the text names: 1 for "9 AM", 2 for "9:00 AM". */
type TimeOfDay = [hour: number, minute: number, second: number, digits: number];

/** A date, with the time and the UTC offset if the text has them. */
interface Moment {
  date: Temporal.PlainDate;
  time?: TimeOfDay;
  offset?: string;
}

/** What the text says, before it is combined with the caller's options. */
interface Draft {
  freq: Freq;
  interval?: number;
  byDay?: string[];
  byMonth?: Array<number | string>;
  byMonthDay?: number[];
  byYearDay?: number[];
  byWeekNo?: number[];
  times?: TimeOfDay[];
  zone?: string;
  byMinute?: number[];
  bySecond?: number[];
  start?: Moment;
  startZone?: string;
  until?: Moment;
  count?: number;
  bySetPos?: number[];
  wkst?: string;
  rDates?: DateList;
  exDates?: DateList;
  rscale?: string;
  skip?: 'OMIT' | 'BACKWARD' | 'FORWARD';
}

/** Additional or excluded dates. The text always has their number, but only lossless text has the dates. */
interface DateList {
  count: number;
  dates?: Moment[];
}

/** Every way to read something at a position: the value, and the position after it. */
type Matches<T> = Array<[value: T, end: number]>;
type Matcher<T> = (pos: number) => Matches<T>;
/** Reads one clause, which starts after a space, and returns the draft extended with it. */
type Clause = (pos: number, draft: Draft) => Matches<Draft>;

const FREQ_UNITS: Array<[Freq, keyof LocaleData['units']]> = [
  ['YEARLY', 'year'],
  ['MONTHLY', 'month'],
  ['WEEKLY', 'week'],
  ['DAILY', 'day'],
  ['HOURLY', 'hour'],
  ['MINUTELY', 'minute'],
  ['SECONDLY', 'second'],
];
/** Longest localized time or date, in characters, that is considered. */
const MAX_FORMATTED_LENGTH = 48;

/** Intl output uses various space characters, which vary between ICU versions. */
function normalizeText(text: string): string {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim();
}

function fold(text: string): string {
  return normalizeText(text).toLowerCase();
}

/**
 * Parses the clauses in the order toText() writes them. The same word can introduce different
 * clauses in some languages (Chinese "在" stands for on, in and at), so all readings are followed
 * until the rest of the text decides between them. Localized times and dates are recognized by
 * formatting candidates and comparing the result, which needs no per-locale patterns.
 */
function parseText(input: string, data: LocaleData, dateLocale: string): Draft {
  const {words, units} = data;
  let original = normalizeText(input);
  // "l'avant-dernier" is read as "le avant-dernier"
  for (const [separate, contracted] of data.contractions ?? []) {
    original = original.replace(new RegExp(contracted, 'gi'), separate);
  }
  const text = original.toLowerCase();

  const digits = new Map<string, string>();
  const digitFormat = new Intl.NumberFormat(dateLocale, {useGrouping: false});
  for (let d = 0; d < 10; d++) digits.set(digitFormat.format(d), `${d}`);

  const isBoundary = (pos: number) => pos === text.length || ' ,;)'.includes(text[pos]!);

  const foldedPhrases = new Map<string, string>();
  function phrase(pos: number, ...alternatives: string[]): number[] {
    const ends = new Set<number>();
    for (const alternative of alternatives) {
      const folded = foldedPhrases.get(alternative) ?? fold(alternative);
      foldedPhrases.set(alternative, folded);
      const end = pos + folded.length;
      if (folded && text.startsWith(folded, pos) && isBoundary(end)) ends.add(end);
    }
    return [...ends];
  }

  function integer(pos: number): Matches<number> {
    const m = /^-?\d+/.exec(text.slice(pos, pos + 20));
    return m && isBoundary(pos + m[0].length) ? [[parseInt(m[0], 10), pos + m[0].length]] : [];
  }

  function oneOf<T>(choices: Array<[string, T]>): Matcher<T> {
    return (pos) => choices.flatMap(([name, value]) => phrase(pos, name).map((end): [T, number] => [value, end]));
  }

  const weekday = oneOf(data.weekdayNames.map((name, i): [string, string] => [name, allowedWeekdays[i]!]));
  const monthName = oneOf(data.monthNames.map((name, i): [string, number | string] => [name, i + 1]));

  /** A month name, or "month 5L" */
  function month(pos: number): Matches<number | string> {
    const m = /^\D*?(\d+)(l?)/.exec(text.slice(pos, pos + 20));
    if (!m) return monthName(pos);
    const leap = `${m[1]}L`;
    const numbered = phrase(pos, numberedMonth(m[2] ? leap : m[1]!, data));
    return [
      ...monthName(pos),
      ...numbered.map((end): [number | string, number] => [m[2] ? leap : parseInt(m[1]!, 10), end]),
    ];
  }

  /** Reads the number that `write` has written. */
  function numberedBy(write: (n: number) => string): Matcher<number> {
    return (pos) => {
      const candidates = new Set<number>();
      // Some languages spell out small ordinals. The others contain the number.
      for (let n = 1; n <= 31; n++) candidates.add(n).add(-n);
      const written = /^[^\d,]*(\d+)/.exec(text.slice(pos, pos + 20));
      if (written) candidates.add(parseInt(written[1]!, 10)).add(-parseInt(written[1]!, 10));
      return [...candidates].flatMap((n) => phrase(pos, write(n)).map((end): [number, number] => [n, end]));
    };
  }

  const ordinalNumber = numberedBy((n) => ordinal(n, data));
  const weekOrdinal = numberedBy((n) => (data.weekOrdinal ? data.weekOrdinal(n) : ordinal(n, data)));
  // Depending on the language, the ordinal is before, after or around the weekday
  const nthWeekdays = data.weekdayNames.map((name, i): [string, Matcher<number>] => [
    allowedWeekdays[i]!,
    numberedBy((n) => nthWeekday(n, name, data)),
  ]);

  function byDayToken(pos: number): Matches<string> {
    return weekday(pos).concat(
      nthWeekdays.flatMap(([day, nth]) => nth(pos).map(([n, end]): [string, number] => [`${n}${day}`, end])),
    );
  }

  /** "a", "a and b" or "a, b and c" */
  function list<T>(item: Matcher<T>): Matcher<T[]> {
    const and = ` ${fold(words.and)} `;
    return (pos) => {
      const results: Matches<T[]> = [];
      const extend = (values: T[], end: number) => {
        if (text.startsWith(and, end)) {
          for (const [value, next] of item(end + and.length)) results.push([[...values, value], next]);
        }
        if (text.startsWith(', ', end)) {
          for (const [value, next] of item(end + 2)) extend([...values, value], next);
        }
      };
      for (const [value, end] of item(pos)) {
        extend([value], end);
        results.push([[value], end]);
      }
      return results;
    };
  }

  /** Calls `read` with the numbers in each stretch of text that could be one formatted value. */
  function formatted<T>(pos: number, read: (candidate: string, numbers: number[]) => T | undefined): Matches<T> {
    const results: Matches<T> = [];
    const limit = Math.min(text.length, pos + MAX_FORMATTED_LENGTH);
    for (let end = pos + 1; end <= limit; end++) {
      if (!isBoundary(end)) continue;
      const candidate = text.slice(pos, end);
      const ascii = [...candidate].map((char) => digits.get(char) ?? char).join('');
      const value = read(candidate, (ascii.match(/\d+/g) ?? []).map(Number));
      if (value !== undefined) results.push([value, end]);
    }
    return results;
  }

  function time(pos: number): Matches<TimeOfDay> {
    return formatted(pos, (candidate, numbers) => {
      const [hour, minute = 0, second = 0] = numbers;
      if (hour === undefined || numbers.length > 3 || hour > 24 || minute > 59 || second > 59) return undefined;
      const digits = numbers.length;
      const hours = [hour % 24, (hour + 12) % 24];
      const match = hours.find((h) => fold(formatTime(dateLocale, h, minute, second, digits)) === candidate);
      return match === undefined ? undefined : [match, minute, second, digits];
    });
  }

  function date(pos: number): Matches<Temporal.PlainDate> {
    const format = localizedDateFormat(dateLocale, 'UTC');
    const {calendar} = format.resolvedOptions();
    return formatted(pos, (candidate, numbers) => {
      if (numbers.length < 2 || numbers.length > 3) return undefined;
      for (const day of new Set(numbers)) {
        if (day < 1 || day > 31) continue;
        for (const year of new Set(numbers)) {
          for (let m = 1; m <= 13; m++) {
            let value: Temporal.PlainDate;
            try {
              value = Temporal.PlainDate.from({calendar, year, month: m, day}, {overflow: 'reject'}).withCalendar(
                'iso8601',
              );
            } catch {
              continue; // No such date
            }
            const epochMs = value.toZonedDateTime('UTC').epochMilliseconds;
            if (fold(format.format(new Date(epochMs))) === candidate) return value;
          }
        }
      }
      return undefined;
    });
  }

  /** "January 5, 2025", "January 5, 2025 at 9 AM" or "January 5, 2025 at 9 AM -06:00" */
  function moment(pos: number): Matches<Moment> {
    return date(pos).flatMap(([day, end]): Matches<Moment> => {
      const timed = text[end] === ' ' ? phrase(end + 1, words.at).filter((atEnd) => text[atEnd] === ' ') : [];
      return [
        [{date: day}, end],
        ...timed
          .flatMap((atEnd) => time(atEnd + 1))
          .flatMap(([value, timeEnd]): Matches<Moment> => {
            const offset = /^ ([+-]\d\d:\d\d(?::\d\d)?)(?=[ ;)]|$)/.exec(text.slice(timeEnd, timeEnd + 12));
            const withoutOffset: [Moment, number] = [{date: day, time: value}, timeEnd];
            if (!offset) return [withoutOffset];
            return [withoutOffset, [{date: day, time: value, offset: offset[1]}, timeEnd + offset[0].length]];
          }),
      ];
    });
  }

  /** Any word at a position, in its original letter case. A digit belongs to the time: "17 h 30". */
  function zoneName(pos: number): Matches<string> {
    const zone = /^[^\s\d,;()][^\s,;()]*/.exec(original.slice(pos))?.[0];
    return zone ? [[zone, pos + zone.length]] : [];
  }

  /** "2 dates" or "2 dates (January 5, 2025; January 6, 2025)" */
  function dateList(...nouns: string[]): Matcher<DateList> {
    const more = (dates: Moment[], pos: number, count: number): Matches<DateList> =>
      moment(pos).flatMap(([value, end]): Matches<DateList> => {
        const all = [...dates, value];
        if (text.startsWith('; ', end)) return more(all, end + 2, count);
        return text[end] === ')' && all.length === count ? [[{count, dates: all}, end + 1]] : [];
      });
    return (pos) =>
      integer(pos)
        .filter(([, end]) => text[end] === ' ')
        .flatMap(([count, end]) =>
          phrase(end + 1, ...nouns).flatMap(
            (nounEnd): Matches<DateList> => [
              [{count}, nounEnd],
              ...(text.startsWith(' (', nounEnd) ? more([], nounEnd + 2, count) : []),
            ],
          ),
        );
  }

  /** `prefix value`, or `prefix value suffix` */
  function clause<T>(
    prefix: string,
    value: Matcher<T>,
    assign: (value: T) => Partial<Draft>,
    ...suffixes: string[]
  ): Clause {
    return (pos, draft) =>
      phrase(pos, prefix)
        .filter((end) => text[end] === ' ')
        .flatMap((end) => value(end + 1))
        .flatMap(([parsed, end]) => {
          const ends = !suffixes.length ? [end] : text[end] === ' ' ? phrase(end + 1, ...suffixes) : [];
          return ends.map((last): [Draft, number] => [{...draft, ...assign(parsed)}, last]);
        });
  }

  const suffix = (word?: string) => (word ? [word] : []);

  /** "in the last week of the year", with an "and" when it follows "in week 20" */
  const weeksFromEnd: Clause = (pos, draft) => {
    const {byWeekNo = []} = draft;
    const starts = byWeekNo.length ? phrase(pos, words.and).filter((end) => text[end] === ' ') : [pos - 1];
    const read = clause(
      words.in_the_week,
      list(weekOrdinal),
      (weeks) => ({byWeekNo: [...byWeekNo, ...weeks]}),
      words.week_of_year,
    );
    return starts.flatMap((end) => read(end + 1, draft));
  };

  // Each entry is optional
  const clauses: Clause[] = [
    clause(words.on, list(byDayToken), (byDay) => ({byDay})),
    clause(words.in, list(month), (byMonth) => ({byMonth})),
    clause(words.on_the, list(ordinalNumber), (byMonthDay) => ({byMonthDay}), words.day_of_month),
    clause(words.on_the, list(ordinalNumber), (byYearDay) => ({byYearDay}), words.day_of_year),
    clause(words.in_week, list(integer), (byWeekNo) => ({byWeekNo}), ...suffix(words.week_suffix)),
    weeksFromEnd,
    clause(words.at, list(time), (times) => ({times})),
    (pos, draft) => (draft.times ? zoneName(pos).map(([zone, end]): [Draft, number] => [{...draft, zone}, end]) : []),
    clause(words.at_minute, list(integer), (byMinute) => ({byMinute}), ...suffix(words.minute_suffix)),
    clause(words.at_second, list(integer), (bySecond) => ({bySecond}), ...suffix(words.second_suffix)),
    clause(words.starting_from, moment, (start) => ({start})),
    (pos, draft) =>
      draft.start ? zoneName(pos).map(([startZone, end]): [Draft, number] => [{...draft, startZone}, end]) : [],
    clause(words.until, moment, (value) => ({until: value})),
    clause(words.for, integer, (value) => ({count: value}), words.time, words.times),
    clause(words.on_the, list(ordinalNumber), (bySetPos) => ({bySetPos}), words.instance),
    clause(words.week_starts_on, weekday, (wkst) => ({wkst})),
    clause(words.with, dateList(words.additional_date, words.additional_dates), (rDates) => ({rDates})),
    clause(words.excluding, dateList(words.date, words.dates), (exDates) => ({exDates})),
    (pos, draft) => {
      const m = /^\(rscale=([^\s;()]+)(?:;skip=(omit|backward|forward))?\)/.exec(text.slice(pos));
      if (!m) return [];
      const skip = m[2]?.toUpperCase() as Draft['skip'];
      return [[{...draft, rscale: m[1]!.toUpperCase(), skip}, pos + m[0].length]];
    },
  ];

  let states: Matches<Draft> = [];
  let furthest = 0;
  for (const everyEnd of phrase(0, words.every)) {
    furthest = everyEnd;
    if (text[everyEnd] !== ' ') continue;
    const pos = everyEnd + 1;
    for (const end of phrase(pos, words.weekday)) {
      states.push([{freq: 'WEEKLY', byDay: allowedWeekdays.slice(0, 5)}, end]);
    }
    for (const [freq, unit] of FREQ_UNITS) {
      const {singular, plural} = units[unit];
      for (const end of phrase(pos, singular)) states.push([{freq}, end]);
      for (const [interval, end] of integer(pos)) {
        if (text[end] !== ' ') continue;
        for (const last of phrase(end + 1, singular, plural)) states.push([{freq, interval}, last]);
      }
    }
  }

  for (const read of clauses) {
    // Readings that use a clause come before those that skip it
    states = states.flatMap((state) => {
      const [draft, end] = state;
      furthest = Math.max(furthest, end);
      return text[end] === ' ' ? [...read(end + 1, draft), state] : [state];
    });
  }

  const complete = states.find(([, end]) => end === text.length);
  if (!complete) {
    for (const [, end] of states) furthest = Math.max(furthest, end);
    const rest = original.slice(furthest).trim();
    throw new Error(`Cannot parse rule text: ${rest ? `unexpected "${rest}"` : 'unexpected end'} in "${original}"`);
  }
  return complete[0];
}

function isTimeZoneId(zone: string): boolean {
  try {
    Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(zone);
    return true;
  } catch {
    return false;
  }
}

function resolveTimeZone({startZone, zone = startZone}: Draft, tzid: string | undefined, dateLocale: string): string {
  if (tzid) return tzid;
  // Lossless text has an identifier after the start date. After a time, "EST" or "MST" is an
  // abbreviation, although there are identifiers with these names.
  if (startZone && isTimeZoneId(startZone)) return startZone;
  if (!zone) return 'UTC';
  if (zone.includes('/') && isTimeZoneId(zone)) return zone;
  const utc = tzAbbreviation(Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO('UTC'), dateLocale);
  if (zone.toUpperCase() === 'UTC' || fold(zone) === fold(utc)) return 'UTC';
  throw new Error(`"${zone}" does not identify a time zone - provide it in the tzid or dtstart option`);
}

/** Splits times into BYHOUR, BYMINUTE and BYSECOND, leaving out what DTSTART already implies. */
function timeRuleParts(times: TimeOfDay[], freq: Freq, dtstart: Temporal.ZonedDateTime) {
  const [byHour, byMinute, bySecond] = [0, 1, 2].map((i) =>
    [...new Set(times.map((time) => time[i]!))].sort((a, b) => a - b),
  ) as [number[], number[], number[]];
  const distinct = new Set(times.map((time) => time.slice(0, 3).join(':')));
  if (distinct.size !== byHour.length * byMinute.length * bySecond.length) {
    throw new Error('Cannot parse rule text: a single rule cannot have this combination of times');
  }

  // "every minute at 9 AM" is the whole hour, and "every second at 9:05 AM" the whole minute
  const digits = Math.max(...times.map((time) => time[3]));
  if (freq === 'SECONDLY' || (freq === 'MINUTELY' && digits === 1)) {
    return {byHour, ...(digits > 1 ? {byMinute} : {}), ...(digits > 2 ? {bySecond} : {})};
  }

  const impliedHour = byHour.length === 1 && byHour[0] === dtstart.hour;
  const impliedMinute = byMinute.length === 1 && byMinute[0] === dtstart.minute;
  const impliedSecond = bySecond.length === 1 && bySecond[0] === dtstart.second;
  const isDayOrLarger = freq === 'YEARLY' || freq === 'MONTHLY' || freq === 'WEEKLY' || freq === 'DAILY';
  // toText() does not mention an implied midnight, so a midnight in the text was explicit
  const isMidnight = dtstart.hour === 0 && dtstart.minute === 0 && dtstart.second === 0;
  if (isDayOrLarger && !isMidnight && impliedHour && impliedMinute && impliedSecond) return {};
  return {
    byHour,
    ...(impliedMinute && freq !== 'MINUTELY' ? {} : {byMinute}),
    ...(impliedSecond ? {} : {bySecond}),
  };
}

/** Without a time, this is the start of the day. */
function toZonedDateTime({date, time, offset}: Moment, timeZone: string): Temporal.ZonedDateTime {
  if (!time) return date.toZonedDateTime(timeZone);
  const [hour, minute, second] = time;
  const local = date.toPlainDateTime(Temporal.PlainTime.from({hour, minute, second}));
  return offset ? Temporal.ZonedDateTime.from(`${local}${offset}[${timeZone}]`) : local.toZonedDateTime(timeZone);
}

function resolveDates(
  name: 'rDate' | 'exDate',
  list: DateList | undefined,
  given: TemporalZonedDateTimeInput[] | undefined,
  timeZone: string,
): TemporalZonedDateTimeInput[] | undefined {
  if (!given && list?.dates) return list.dates.map((moment) => toZonedDateTime(moment, timeZone));
  if (list && !list.dates && given?.length !== list.count) {
    throw new Error(
      `The text mentions ${list.count} ${name === 'rDate' ? 'additional' : 'excluded'} date(s) but not which - ` +
        `provide exactly that many in the ${name} option`,
    );
  }
  return given;
}

/**
 * Creates a rule from a description written by toText() in the same locale.
 *
 * Letter case and the kind and amount of white space do not matter; otherwise the wording has to
 * be that of toText(). Text written with the `lossless` option has everything needed to restore
 * the rule. For other text, the options provide what it lacks. Throws when the text cannot be
 * parsed, or when it refers to a time zone or dates that neither it nor the options identify.
 */
export function fromText(text: string, locale?: string, options: FromTextOptions = {}): RRuleTemporal {
  const {data, dateLocale} = resolveTextLocale(locale);
  const draft = parseText(text, data, dateLocale);

  let dtstart: Temporal.ZonedDateTime;
  if (options.dtstart) {
    dtstart = Temporal.ZonedDateTime.from(options.dtstart.toString());
  } else {
    const timeZone = resolveTimeZone(draft, options.tzid, dateLocale);
    const [earliest] = [...(draft.times ?? [])].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    dtstart = toZonedDateTime({date: Temporal.Now.plainDateISO(timeZone), time: earliest, ...draft.start}, timeZone);
  }

  const {timeZoneId} = dtstart;
  const {freq, interval, byDay, byMonth, byMonthDay, byYearDay, byWeekNo, bySetPos, times, start, until} = draft;
  // Lossless text always has the time of DTSTART, except when it is a DATE value
  const allDay = Boolean(start && draft.startZone && !start.time);
  const parts = {
    interval,
    count: draft.count,
    // Without a time, all of the last day is included
    until: until && toZonedDateTime(until.time || allDay ? until : {...until, time: [23, 59, 59, 3]}, timeZoneId),
    byDay,
    byMonth,
    byMonthDay,
    byYearDay,
    byWeekNo,
    bySetPos,
    ...(times ? timeRuleParts(times, freq, dtstart) : {byMinute: draft.byMinute, bySecond: draft.bySecond}),
    ...(times && draft.bySecond ? {bySecond: draft.bySecond} : {}),
    wkst: draft.wkst,
    rscale: draft.rscale,
    skip: draft.skip,
    rDate: resolveDates('rDate', draft.rDates, options.rDate, timeZoneId),
    exDate: resolveDates('exDate', draft.exDates, options.exDate, timeZoneId),
    allDay: allDay || undefined,
  };
  return new RRuleTemporal({freq, dtstart, ...parts});
}
