import {RRuleTemporal} from '../src';
import {fromText} from '../src/fromtext';
import {Temporal} from '../src/temporal-impl';
import {toText} from '../src/totext';

const LOCALES = ['en', 'en-GB', 'de', 'es', 'es-MX', 'hi', 'yue', 'ar', 'ar-EG', 'he', 'zh', 'zh-TW', 'fr', 'fr-CA'];
const START = 'DTSTART;TZID=UTC:20250106T093000';
const MIDNIGHT = 'DTSTART;TZID=UTC:20250106T000000';

const zdt = (value: string) => Temporal.ZonedDateTime.from(value);
const rruleLine = (rule: RRuleTemporal) => rule.toString().split('\n')[1];

describe('fromText', () => {
  // Rules whose text, with the start date, has every detail
  const rules: [string, string][] = [
    [START, 'FREQ=DAILY'],
    [MIDNIGHT, 'FREQ=DAILY'],
    [MIDNIGHT, 'FREQ=DAILY;BYHOUR=0'],
    [START, 'FREQ=DAILY;INTERVAL=3;COUNT=1'],
    [START, 'FREQ=DAILY;COUNT=10'],
    [START, 'FREQ=DAILY;BYHOUR=9,12,17'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=DAILY;BYHOUR=9,17;BYMINUTE=0,30;BYSECOND=0,15'],
    [START, 'FREQ=DAILY;UNTIL=20251231T235959Z'],
    [START, 'FREQ=WEEKLY;BYDAY=MO'],
    [START, 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'],
    [START, 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH,SU;WKST=SU'],
    [START, 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR'],
    [START, 'FREQ=WEEKLY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR,SA,SU'],
    [START, 'FREQ=MONTHLY;BYDAY=2TU,-1FR'],
    [START, 'FREQ=MONTHLY;BYDAY=-2FR,-3MO,3MO'],
    [START, 'FREQ=MONTHLY;BYMONTHDAY=-1,-2,-13,-14,-31,14'],
    [START, 'FREQ=YEARLY;BYYEARDAY=-2,-100,-366'],
    [START, 'FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=-2,-3'],
    [START, 'FREQ=DAILY;COUNT=3;UNTIL=20250107T235959Z'],
    [START, 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=1,-1'],
    [START, 'FREQ=MONTHLY;BYMONTHDAY=1,2,3,11,12,13,21,31,-1'],
    [START, 'FREQ=YEARLY;BYMONTH=1,5,11,12;BYMONTHDAY=15;COUNT=5;BYSETPOS=2'],
    [START, 'FREQ=YEARLY;BYYEARDAY=1,100,200,366,-1'],
    [START, 'FREQ=YEARLY;BYDAY=MO;BYWEEKNO=1,20,53'],
    [START, 'FREQ=YEARLY;BYDAY=20MO'],
    [MIDNIGHT, 'FREQ=HOURLY;BYMINUTE=5,35'],
    [MIDNIGHT, 'FREQ=HOURLY;INTERVAL=4'],
    [MIDNIGHT, 'FREQ=HOURLY;BYMINUTE=5;BYSECOND=30'],
    [MIDNIGHT, 'FREQ=HOURLY;BYMINUTE=0;BYSECOND=5'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=MINUTELY;BYHOUR=9'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=MINUTELY;BYHOUR=9,17;BYMINUTE=0'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=MINUTELY;BYHOUR=9;BYSECOND=10'],
    [MIDNIGHT, 'FREQ=MINUTELY;BYMINUTE=5'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=SECONDLY;BYHOUR=9'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=SECONDLY;BYHOUR=9;BYMINUTE=0'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=SECONDLY;BYHOUR=9;BYMINUTE=0;BYSECOND=0'],
    ['DTSTART;TZID=UTC:20250106T090000', 'FREQ=SECONDLY;BYHOUR=9;BYSECOND=0'],
    [MIDNIGHT, 'RSCALE=CHINESE;SKIP=OMIT;FREQ=YEARLY;BYMONTH=1,6L;BYMONTHDAY=1'],
    [MIDNIGHT, 'RSCALE=GREGORIAN;SKIP=OMIT;FREQ=YEARLY;BYMONTH=2'],
    [MIDNIGHT, 'FREQ=MINUTELY;INTERVAL=15;BYSECOND=10'],
    [MIDNIGHT, 'FREQ=SECONDLY;INTERVAL=30'],
    [MIDNIGHT, 'RSCALE=HEBREW;SKIP=FORWARD;FREQ=MONTHLY;BYMONTHDAY=30'],
  ];

  describe.each(LOCALES)('%s', (locale) => {
    test.each(rules)('%s %s', (dtstart, rrule) => {
      const rule = new RRuleTemporal({rruleString: `${dtstart}\nRRULE:${rrule}`});
      const text = toText(rule, locale, {includeDtstart: true});
      const parsed = fromText(text, locale);
      expect(toText(parsed, locale, {includeDtstart: true})).toBe(text);
      expect(parsed.options().dtstart.toString()).toBe(rule.options().dtstart.toString());
      const limited = (_: unknown, i: number) => i < 20;
      const dates = (r: RRuleTemporal) => r.all(limited).map((d) => d.toString());
      expect(rruleLine(parsed)).toBe(rruleLine(rule));
      expect(dates(parsed)).toEqual(dates(rule));
    });

    test('every hour, minute and second of the day', () => {
      for (let h = 0; h < 24; h++) {
        for (const [m, s] of [
          [0, 0],
          [5, 0],
          [59, 9],
          [0, 30],
        ] as const) {
          const dtstart = zdt('2025-01-06T00:00[UTC]').with({hour: h, minute: m, second: s});
          const text = toText(new RRuleTemporal({freq: 'DAILY', byHour: [h], dtstart}), locale, {includeDtstart: true});
          expect(fromText(text, locale).options().dtstart.toString()).toBe(dtstart.toString());
        }
      }
    });

    test('every month in dates', () => {
      for (let month = 1; month <= 12; month++) {
        const dtstart = zdt('2011-01-11T00:00[UTC]').with({month});
        const until = dtstart.with({year: 2012, day: month});
        const text = toText(new RRuleTemporal({freq: 'DAILY', dtstart, until}), locale, {includeDtstart: true});
        const opts = fromText(text, locale).options();
        expect(opts.dtstart.toPlainDate().toString()).toBe(dtstart.toPlainDate().toString());
        expect(opts.until!.toPlainDate().toString()).toBe(until.toPlainDate().toString());
      }
    });

    test('additional and excluded dates', () => {
      const dtstart = zdt('2025-01-06T09:30[UTC]');
      const rDate = [dtstart.add({hours: 1})];
      const exDate = [dtstart.add({days: 1}), dtstart.add({days: 2})];
      const text = toText(new RRuleTemporal({freq: 'DAILY', count: 5, dtstart, rDate, exDate}), locale);
      expect(toText(fromText(text, locale, {dtstart, rDate, exDate}), locale)).toBe(text);
    });
  });

  test('ignores case and white space', () => {
    const rule = fromText('  Every WEEK on monday\n and Wednesday at 9\u202fam utc ', 'en');
    expect(rruleLine(rule)).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,WE');
    expect(rule.options().dtstart.hour).toBe(9);
  });

  test('uses English for unsupported languages, as toText does', () => {
    expect(rruleLine(fromText('every 2 days', 'ja'))).toBe('RRULE:FREQ=DAILY;INTERVAL=2');
  });

  test('starts today at the first listed time without a start date', () => {
    const {dtstart} = fromText('every day at 5 PM and 9 AM', 'en', {tzid: 'Asia/Tokyo'}).options();
    expect(dtstart.timeZoneId).toBe('Asia/Tokyo');
    expect(dtstart.hour).toBe(9);
    expect(Math.abs(dtstart.epochMilliseconds - Date.now())).toBeLessThan(26 * 3600 * 1000);
  });

  test('dtstart takes precedence and keeps differing times explicit', () => {
    const dtstart = zdt('2025-03-01T08:15[America/Chicago]');
    const rule = fromText('every day at 9:30 AM CST starting from January 1, 2020', 'en', {dtstart});
    expect(rule.options().dtstart.toString()).toBe(dtstart.toString());
    expect(rruleLine(rule)).toBe('RRULE:FREQ=DAILY;BYHOUR=9;BYMINUTE=30');
  });

  test('requires a time zone when the text has an ambiguous abbreviation', () => {
    expect(() => fromText('every day at 9 AM CST', 'en')).toThrow('"CST" does not identify a time zone');
    expect(() => fromText('every day at 9 AM GMT+1', 'en')).toThrow('"GMT+1"');
    expect(fromText('every day at 9 AM CST', 'en', {tzid: 'America/Chicago'}).options().dtstart.timeZoneId).toBe(
      'America/Chicago',
    );
  });

  test('does not take the minutes of a time for a time zone', () => {
    const {dtstart} = fromText('chaque jour à 17 h 30', 'fr-CA').options();
    expect(dtstart.toPlainTime().toString()).toBe('17:30:00');
  });

  test('until includes the whole day in the time zone of the rule', () => {
    const dtstart = zdt('2025-01-01T21:00[America/Chicago]');
    const rule = fromText('every day at 9 PM CST until January 3, 2025', 'en', {dtstart});
    expect(rule.all()).toHaveLength(3);
  });

  test('requires the dates that the text only counts', () => {
    const dtstart = zdt('2025-01-01T00:00[UTC]');
    expect(() => fromText('every day excluding 2 dates', 'en')).toThrow('exDate option');
    expect(() => fromText('every day excluding 2 dates', 'en', {exDate: [dtstart]})).toThrow('exDate option');
    expect(() => fromText('every day with 1 additional date', 'en')).toThrow('rDate option');
  });

  test.each([
    '',
    'every',
    'every fortnight',
    'every day at',
    'every day at 25 PM',
    'every day until February 30, 2025',
    'every week on Monday, Tuesday',
    'every day for 3 times or so',
    'every day at 9 AM and 5:30 PM',
  ])('rejects "%s"', (text) => {
    expect(() => fromText(text, 'en')).toThrow('Cannot parse rule text');
  });

  test('reports where parsing stopped', () => {
    expect(() => fromText('Every week on Monday or Tuesday', 'en')).toThrow('unexpected "or Tuesday"');
  });
});
