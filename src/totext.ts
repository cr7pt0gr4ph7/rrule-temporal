import {Temporal} from './temporal-impl';
import {RRuleTemporal, allowedWeekdays, type TemporalZonedDateTime, type Weekday} from './index';
import {
  formatTime,
  hasGregorianMonths,
  localizedDateFormat,
  nthWeekday,
  numberedMonth,
  ordinal,
  resolveTextLocale,
  tzAbbreviation,
  type LocaleData,
} from './text-locales';

const workweekWeekdays = allowedWeekdays.slice(0, 5);
const byDayTokenRegex = new RegExp(`^([+-]?\\d+)?(${allowedWeekdays.join('|')})$`);
const weekdayIndexByToken = Object.fromEntries(allowedWeekdays.map((weekday, idx) => [weekday, idx])) as Record<
  Weekday,
  number
>;

function list(arr: (string | number)[], mapFn: (x: string | number) => string = (x) => `${x}`, final: string): string {
  const mapped = arr.map(mapFn);
  if (mapped.length === 1) return mapped[0]!;
  return mapped.slice(0, -1).join(', ') + ` ${final} ` + mapped[mapped.length - 1];
}

function formatByDayToken(tok: string | number, locale: LocaleData): string {
  if (typeof tok === 'number') return tok.toString();
  const m = tok.toUpperCase().match(byDayTokenRegex);
  if (!m) return tok;
  const ord = m[1] ? parseInt(m[1], 10) : 0;
  const weekday = m[2] as Weekday;
  const idx = weekdayIndexByToken[weekday];
  const name = locale.weekdayNames[idx!];
  if (ord === 0) return name!;
  return nthWeekday(ord, name!, locale);
}

function weekdayTokenFromZdt(zdt: TemporalZonedDateTime): string {
  return allowedWeekdays[zdt.dayOfWeek - 1]!;
}

function formatLocalizedDate(zdt: TemporalZonedDateTime, timeZone: string, locale: string): string {
  return localizedDateFormat(locale, timeZone).format(new Date(zdt.epochMilliseconds));
}

/**
 * Months of other calendars and leap months such as "5L" have no name here, so their number is
 * written. The month can also be a code, such as "M05L".
 */
function formatMonth(month: string | number, rscale: string | undefined, locale: LocaleData): string {
  const number = `${month}`.replace(/^M0?/i, '');
  const name = hasGregorianMonths(rscale) ? locale.monthNames[Number(number) - 1] : undefined;
  return name ?? numberedMonth(number, locale);
}

export interface ToTextOptions {
  /** Add the date of DTSTART. */
  includeDtstart?: boolean;
  /** Leave out the time zone abbreviation after times. */
  excludeTzAbbreviation?: boolean;
  /**
   * Write everything that toString() does, so that fromText() can restore an equivalent rule
   * from the text alone: DTSTART with its time and the time zone identifier (instead of an
   * abbreviation), the time of UNTIL, and each additional and excluded date.
   */
  lossless?: boolean;
}

interface MomentContext {
  timeZone: string;
  allDay: boolean;
  locale: string;
  data: LocaleData;
}

/**
 * A date with its time in the rule's zone. Only the date is written for the start of a day in an
 * all-day rule. A time that a clock change repeats has its UTC offset when it is the later one.
 */
function formatMoment(value: TemporalZonedDateTime, rule: MomentContext): string {
  const {timeZone, allDay, locale, data} = rule;
  const local = Temporal.Instant.fromEpochMilliseconds(value.epochMilliseconds).toZonedDateTimeISO(timeZone);
  // Formatted as a UTC date, because Intl does not support offset time zones such as +05:30 everywhere
  const date = formatLocalizedDate(local.toPlainDate().toZonedDateTime('UTC'), 'UTC', locale);
  if (allDay && local.equals(local.startOfDay())) return date;
  const time = formatTime(locale, local.hour, local.minute, local.second);
  const isDefaultOffset = local.toPlainDateTime().toZonedDateTime(timeZone).equals(local);
  return `${date} ${data.words.at} ${time}${isDefaultOffset ? '' : ` ${local.offset}`}`;
}

export function toText(input: RRuleTemporal | string, locale?: string, options: ToTextOptions = {}): string {
  const rule = typeof input === 'string' ? new RRuleTemporal({rruleString: input}) : input;
  const opts = rule.options();
  const {data, dateLocale} = resolveTextLocale(locale);
  const {
    freq,
    interval = 1,
    count,
    until,
    byDay,
    byHour,
    byMinute,
    bySecond,
    byMonth,
    byMonthDay,
    byYearDay,
    byWeekNo,
    bySetPos,
    wkst,
    rDate,
    exDate,
  } = opts;

  const timeZone = opts.dtstart.timeZoneId;
  // allDay only takes effect when DTSTART is the start of its day
  const allDay = opts.allDay === true && opts.dtstart.equals(opts.dtstart.startOfDay());
  const context: MomentContext = {timeZone, allDay, locale: dateLocale, data};
  const moment = (value: TemporalZonedDateTime) => formatMoment(value, context);
  const moments = (values: TemporalZonedDateTime[]) => (options.lossless ? [`(${values.map(moment).join('; ')})`] : []);

  const dayOrLarger = freq === 'YEARLY' || freq === 'MONTHLY' || freq === 'WEEKLY' || freq === 'DAILY';
  const hasExplicitTime = Boolean(byHour || byMinute || bySecond);
  const dtstartHasTime = opts.dtstart.hour !== 0 || opts.dtstart.minute !== 0 || opts.dtstart.second !== 0;
  const shouldDefaultTime = dayOrLarger && (hasExplicitTime || dtstartHasTime);

  const textByDay = byDay ?? (freq === 'WEEKLY' ? [weekdayTokenFromZdt(opts.dtstart)] : undefined);
  const textByHour = byHour ?? (shouldDefaultTime ? [opts.dtstart.hour] : undefined);
  // DTSTART only fixes the units that the frequency does not step through: a MINUTELY rule
  // with BYHOUR=9 has every minute from 9:00 to 9:59, whichever minute DTSTART is in.
  const everyMinute = freq === 'MINUTELY' || freq === 'SECONDLY';
  const everySecond = freq === 'SECONDLY';
  const minutesInTime = textByHour && (byMinute ?? (everyMinute ? undefined : [opts.dtstart.minute]));
  const secondsInTime = minutesInTime && (bySecond ?? (everySecond ? undefined : [opts.dtstart.second]));
  // For these rules "9 AM" is the whole hour, so the single minute or second is written as 9:00
  const timeDigits = everySecond && secondsInTime ? 3 : everyMinute && minutesInTime ? 2 : 1;

  const parts: string[] = [data.words.every];

  const baseKey = {
    YEARLY: 'year',
    MONTHLY: 'month',
    WEEKLY: 'week',
    DAILY: 'day',
    HOURLY: 'hour',
    MINUTELY: 'minute',
    SECONDLY: 'second',
  }[freq] as keyof LocaleData['units'];
  const base = data.units[baseKey];

  // BYSETPOS selects from the days of a week, so the text has to say "every week"
  const canNameDays = freq === 'WEEKLY' && interval === 1 && !bySetPos;
  const daysNormalized = textByDay?.map((d) => d.toUpperCase());
  const isWeekdays =
    daysNormalized &&
    daysNormalized.length === workweekWeekdays.length &&
    workweekWeekdays.every((d) => daysNormalized.includes(d));
  const isEveryday =
    daysNormalized &&
    daysNormalized.length === allowedWeekdays.length &&
    allowedWeekdays.every((d) => daysNormalized.includes(d));

  if (canNameDays && isWeekdays) {
    parts.push(data.words.weekday);
  } else if (canNameDays && isEveryday) {
    parts.push(data.units.day.singular);
  } else {
    if (interval !== 1) {
      parts.push(interval.toString(), base.plural);
    } else {
      parts.push(base.singular);
    }
  }

  const daysInFrequency = canNameDays && (isWeekdays || isEveryday);
  if (textByDay && !daysInFrequency) {
    parts.push(
      data.words.on,
      list(textByDay, (t) => formatByDayToken(t, data), data.words.and),
    );
  }

  if (byMonth) {
    parts.push(
      data.words.in,
      list(byMonth, (m) => formatMonth(m, opts.rscale, data), data.words.and),
    );
  }

  if (byMonthDay) {
    parts.push(
      data.words.on_the,
      list(byMonthDay, (d) => ordinal(d as number, data), data.words.and),
      data.words.day_of_month,
    );
  }

  if (byYearDay) {
    parts.push(
      data.words.on_the,
      list(byYearDay, (d) => ordinal(d as number, data), data.words.and),
      data.words.day_of_year,
    );
  }

  if (byWeekNo) {
    const weeks = byWeekNo.filter((n) => n > 0);
    const weeksFromEnd = byWeekNo.filter((n) => n < 0);
    if (weeks.length) {
      parts.push(data.words.in_week, list(weeks, undefined, data.words.and));
      if (data.words.week_suffix) parts.push(data.words.week_suffix);
    }
    if (weeksFromEnd.length) {
      const weekOrdinal = data.weekOrdinal ?? ((n: number) => ordinal(n, data));
      if (weeks.length) parts.push(data.words.and);
      parts.push(
        data.words.in_the_week,
        list(weeksFromEnd, (n) => weekOrdinal(n as number), data.words.and),
        data.words.week_of_year,
      );
    }
  }

  if (textByHour) {
    const times = textByHour.flatMap((h) =>
      (minutesInTime ?? [0]).flatMap((m) =>
        (secondsInTime ?? [0]).map((s) => formatTime(dateLocale, h, m, s, timeDigits)),
      ),
    );
    parts.push(data.words.at, list(times, undefined, data.words.and));
    if (!options.excludeTzAbbreviation && !options.lossless) parts.push(tzAbbreviation(opts.dtstart, dateLocale));
  }

  // "every hour at second 10" would leave out that DTSTART fixes the minute
  const minutes = byMinute ?? (freq === 'HOURLY' && bySecond ? [opts.dtstart.minute] : undefined);
  if (minutes && !minutesInTime) {
    parts.push(data.words.at_minute, list(minutes, undefined, data.words.and));
    if (data.words.minute_suffix) parts.push(data.words.minute_suffix);
  }

  if (bySecond && !secondsInTime) {
    parts.push(data.words.at_second, list(bySecond, undefined, data.words.and));
    if (data.words.second_suffix) parts.push(data.words.second_suffix);
  }

  if (options.lossless) {
    parts.push(data.words.starting_from, moment(opts.dtstart), timeZone);
  } else if (options.includeDtstart) {
    parts.push(data.words.starting_from, formatLocalizedDate(opts.dtstart, timeZone, dateLocale));
  }

  if (until) {
    parts.push(data.words.until, options.lossless ? moment(until) : formatLocalizedDate(until, timeZone, dateLocale));
  }
  if (count !== undefined && count !== Infinity) {
    parts.push(data.words.for, count.toString(), count === 1 ? data.words.time : data.words.times);
  }

  if (bySetPos) {
    parts.push(
      data.words.on_the,
      list(bySetPos, (n) => ordinal(n as number, data), data.words.and),
      data.words.instance,
    );
  }

  if (wkst) {
    const wkName = formatByDayToken(wkst, data);
    parts.push(data.words.week_starts_on, wkName);
  }

  if (rDate && rDate.length) {
    parts.push(
      data.words.with,
      `${rDate.length}`,
      rDate.length === 1 ? data.words.additional_date : data.words.additional_dates,
      ...moments(rDate),
    );
  }

  if (exDate && exDate.length) {
    parts.push(
      data.words.excluding,
      `${exDate.length}`,
      exDate.length === 1 ? data.words.date : data.words.dates,
      ...moments(exDate),
    );
  }

  // Mention RSCALE/SKIP explicitly when present (language-agnostic annotation)
  if (opts.rscale) {
    const rscale = opts.rscale as string;
    const skip = opts.skip as string | undefined;
    parts.push(`(RSCALE=${rscale}${skip ? `;SKIP=${skip}` : ''})`);
  }

  let text = parts.join(' ');
  for (const [separate, contracted] of data.contractions ?? []) text = text.split(separate).join(contracted);
  return text;
}
