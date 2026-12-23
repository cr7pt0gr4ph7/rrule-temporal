import {RRuleTemporal} from '../src';
import {fromText} from '../src/fromtext';
import {toText} from '../src/totext';

const LOCALES = ['en', 'de', 'es', 'fr', 'hi', 'ar', 'he', 'yue', 'zh'];
const FREQS = ['YEARLY', 'MONTHLY', 'WEEKLY', 'DAILY', 'HOURLY', 'MINUTELY', 'SECONDLY'];

const parse = (rrule: string) =>
  new RRuleTemporal({rruleString: `DTSTART;TZID=UTC:20250106T093000\nRRULE:${rrule}`, strict: true});
const range = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i);
const bothEnds = (max: number) => [...range(-max, -1), ...range(1, max)];

/** Every valid combination of these parts. totext.i18n.full.test.ts checks their descriptions. */
function combinations(freq: string): RRuleTemporal[] {
  const parts = [
    ['BYDAY=TU,SA', 'BYDAY=1MO,-2FR'],
    ['BYMONTH=1,12'],
    ['BYMONTHDAY=1,-1'],
    ['BYYEARDAY=100,-2'],
    ['BYWEEKNO=20,-1'],
    ['BYHOUR=18'],
    ['BYMINUTE=5'],
    ['BYSECOND=10'],
    ['BYSETPOS=2,-1'],
  ];
  const rrules = parts.reduce(
    (rows, choices) => rows.flatMap((row) => [row, ...choices.map((part) => `${row};${part}`)]),
    [`FREQ=${freq}`],
  );
  return rrules.flatMap((rrule) => {
    try {
      return [parse(rrule)];
    } catch {
      return []; // Not valid
    }
  });
}

const VALUES = [
  ...['MO', 'FR'].flatMap((day) => bothEnds(53).map((n) => `FREQ=YEARLY;BYDAY=${n}${day}`)),
  ...bothEnds(31).map((n) => `FREQ=MONTHLY;BYMONTHDAY=${n}`),
  ...bothEnds(53).map((n) => `FREQ=YEARLY;BYWEEKNO=${n}`),
  ...[1, 14, 100, 366].flatMap((n) => [`FREQ=YEARLY;BYYEARDAY=${n}`, `FREQ=YEARLY;BYYEARDAY=-${n}`]),
  ...range(1, 12).flatMap((n) => [
    `RSCALE=CHINESE;FREQ=YEARLY;BYMONTH=${n}`,
    `RSCALE=CHINESE;FREQ=YEARLY;BYMONTH=${n}L`,
  ]),
  'FREQ=YEARLY;BYWEEKNO=-2,-3,-14',
  'FREQ=YEARLY;BYDAY=2FR,-1FR,-2FR,-3FR,-4MO,-14MO',
  'FREQ=MONTHLY;BYMONTHDAY=-2,-3,-14',
  'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
  'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=2',
  'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA,SU;BYSETPOS=-1',
].map(parse);

describe.each(LOCALES)('fromText restores in %s', (locale) => {
  /** The rule parts, without those that the text has and DTSTART implies. */
  function parts(rule: RRuleTemporal) {
    const {dtstart, byDay, byHour, byMinute, bySecond, ...rest} = rule.options();
    const weekday = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][dtstart.dayOfWeek - 1]!;
    return JSON.stringify({
      ...['freq', 'interval', 'byMonth', 'byMonthDay', 'byYearDay', 'byWeekNo', 'bySetPos', 'rscale', 'skip'].map(
        (name) => rest[name as keyof typeof rest],
      ),
      byDay: byDay ?? (rest.freq === 'WEEKLY' ? [weekday] : undefined),
      // Only DAILY and larger rules, and those with a smaller unit, are bound to the time of DTSTART
      byHour: byHour ?? (FREQS.indexOf(rest.freq) < 4 ? [dtstart.hour] : undefined),
      byMinute: byMinute ?? (FREQS.indexOf(rest.freq) < 5 ? [dtstart.minute] : undefined),
      bySecond: bySecond ?? (FREQS.indexOf(rest.freq) < 6 ? [dtstart.second] : undefined),
    });
  }

  function expectRestored(rules: RRuleTemporal[]): void {
    const wrong = rules
      .map((rule) => {
        const text = toText(rule, locale);
        return {text, before: parts(rule), after: parts(fromText(text, locale, {dtstart: rule.options().dtstart}))};
      })
      .filter(({before, after}) => before !== after);
    expect(wrong).toEqual([]);
  }

  test.each(FREQS)('%s with every combination of BYxxx parts', (freq) => expectRestored(combinations(freq)), 60_000);

  test('every value of the numbered parts', () => expectRestored(VALUES));
});
