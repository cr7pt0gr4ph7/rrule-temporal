import {RRuleTemporal} from '../src';
import {fromText} from '../src/fromtext';
import {Temporal} from '../src/temporal-impl';
import {toText} from '../src/totext';

const LOCALES = ['en', 'en-GB', 'de', 'es', 'es-MX', 'hi', 'yue', 'ar', 'ar-EG', 'he', 'zh', 'zh-TW', 'fr', 'fr-CA'];
const parse = (...lines: string[]) => new RRuleTemporal({rruleString: lines.join('\n')});
const write = (rule: RRuleTemporal, locale = 'en') => toText(rule, locale, {lossless: true});

/** The first occurrences, or the error for a random rule that never matches. */
function occurrences(rule: RRuleTemporal): number[] | string {
  try {
    return rule.all((_, i) => i < 12).map((date) => date.epochMilliseconds);
  } catch (error) {
    return (error as Error).message;
  }
}

/** The lines of toString() other than RRULE, where implied parts can differ. */
const dateLines = (rule: RRuleTemporal) =>
  rule
    .toString()
    .split('\n')
    .filter((line) => !line.startsWith('RRULE'));

function expectRestored(rule: RRuleTemporal, locale: string): void {
  const text = write(rule, locale);
  const restored = fromText(text, locale);
  expect(write(restored, locale)).toBe(text);
  expect(dateLines(restored)).toEqual(dateLines(rule));
  expect(restored.toString().match(/UNTIL=\w+/)?.[0]).toEqual(rule.toString().match(/UNTIL=\w+/)?.[0]);
  expect(occurrences(restored)).toEqual(occurrences(rule));
}

describe('fromText with lossless text', () => {
  test('all-day rules stay all-day', () => {
    const rule = parse(
      'DTSTART;VALUE=DATE:20250106',
      'RRULE:FREQ=DAILY;UNTIL=20250110',
      'RDATE;VALUE=DATE:20250120',
      'EXDATE;VALUE=DATE:20250107',
    );
    expect(fromText(write(rule), 'en').toString()).toBe(rule.toString());
  });

  test('midnight is a time in other rules', () => {
    const text = write(parse('DTSTART;TZID=UTC:20250106T000000', 'RRULE:FREQ=DAILY'));
    expect(fromText(text, 'en').toString()).toContain('DTSTART;TZID=UTC:20250106T000000');
  });

  test('tells the two times of a repeated hour apart', () => {
    const dtstart = Temporal.ZonedDateTime.from('2025-11-01T01:30[America/Chicago]');
    for (const offset of ['-05:00', '-06:00']) {
      const until = Temporal.ZonedDateTime.from(`2025-11-02T01:30:00${offset}[America/Chicago]`);
      const text = write(new RRuleTemporal({freq: 'HOURLY', dtstart, until}));
      expect(fromText(text, 'en').options().until!.toString()).toBe(until.toString());
    }
  });

  test.each(['+05:30', 'Asia/Kolkata', 'America/Argentina/Buenos_Aires'])('time zone %s', (timeZone) => {
    const dtstart = Temporal.PlainDateTime.from('2025-01-06T09:30').toZonedDateTime(timeZone);
    const restored = fromText(write(new RRuleTemporal({freq: 'DAILY', dtstart})), 'en');
    expect(restored.options().dtstart.toString()).toBe(dtstart.toString());
  });

  test('options take precedence over the text', () => {
    const text = 'every day starting from January 6, 2025 at 9 AM UTC excluding 1 date (January 7, 2025 at 9 AM)';
    const exDate = [Temporal.ZonedDateTime.from('2025-01-08T09:00[Asia/Tokyo]')];
    const {dtstart, exDate: actual} = fromText(text, 'en', {tzid: 'Asia/Tokyo', exDate}).options();
    expect(dtstart.toString()).toBe('2025-01-06T09:00:00+09:00[Asia/Tokyo]');
    expect(actual!.map(String)).toEqual(exDate.map(String));
  });

  test('rejects a list of dates that does not match its number', () => {
    expect(() => fromText('every day excluding 2 dates (January 7, 2025 at 9 AM)', 'en')).toThrow(
      'Cannot parse rule text',
    );
  });

  test('reads a time zone identifier after a time', () => {
    expect(fromText('every day at 9 AM America/Chicago', 'en').options().dtstart.timeZoneId).toBe('America/Chicago');
    expect(() => fromText('every day at 9 AM EST', 'en')).toThrow('"EST" does not identify a time zone');
  });

  describe.each(LOCALES)('restores random rules in %s', (locale) => {
    // Deterministic, so that a failure can be repeated, but different in each locale
    let seed = 20250106 + LOCALES.indexOf(locale) * 7919;
    const random = (n: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return Math.floor((seed / 2 ** 32) * n);
    };
    const pick = <T>(values: T[]): T => values[random(values.length)]!;
    const some = <T>(values: T[]): T[] => [...new Set(Array.from({length: 1 + random(3)}, () => pick(values)))];
    const maybe = (part: string) => (random(4) === 0 ? [part] : []);

    test('60 rules', () => {
      for (let i = 0; i < 60; i++) {
        const freq = pick(['YEARLY', 'MONTHLY', 'WEEKLY', 'DAILY', 'HOURLY', 'MINUTELY', 'SECONDLY']);
        const large = freq === 'YEARLY' || freq === 'MONTHLY';
        const zone = pick(['UTC', 'America/Chicago', 'Europe/Berlin', 'Asia/Kolkata']);
        const time = pick(['T000000', 'T093000', 'T140507', 'T230000']);
        const days = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
        const rule = [
          `FREQ=${freq}`,
          ...maybe(`INTERVAL=${2 + random(3)}`),
          ...pick([[], [`COUNT=${1 + random(9)}`], ['UNTIL=20250801T045959Z']]),
          ...maybe(`BYDAY=${some(large ? [...days, '1MO', '-1FR', '-2TU'] : days)}`),
          ...maybe(`BYMONTH=${some([1, 2, 3, 6, 7, 11, 12])}`),
          ...(freq === 'WEEKLY' ? [] : maybe(`BYMONTHDAY=${some([1, 2, 11, 15, 22, -1, -2, -15])}`)),
          ...maybe(`BYHOUR=${some([0, 9, 12, 17, 23])}`),
          ...maybe(`BYMINUTE=${some([0, 5, 30])}`),
          ...maybe(`BYSECOND=${some([0, 7, 30])}`),
          ...maybe(`WKST=${pick(['SU', 'MO'])}`),
        ];
        const lines = [
          `DTSTART;TZID=${zone}:20250106${time}`,
          `RRULE:${rule.join(';')}`,
          ...maybe('RDATE:20250211T100000Z,20250212T000000Z'),
          ...maybe('EXDATE:20250107T153000Z'),
        ];
        try {
          expectRestored(parse(...lines), locale);
        } catch (error) {
          throw new Error(`${lines.join('\n')}\n${write(parse(...lines), locale)}\n${(error as Error).message}`);
        }
      }
    }, 60_000);

    test('all-day and RSCALE rules', () => {
      expectRestored(parse('DTSTART;VALUE=DATE:20250106', 'RRULE:FREQ=WEEKLY;UNTIL=20250310'), locale);
      expectRestored(
        parse('DTSTART;VALUE=DATE:20250106', 'RRULE:RSCALE=HEBREW;SKIP=FORWARD;FREQ=YEARLY;BYMONTH=5L;BYMONTHDAY=8'),
        locale,
      );
    });
  });
});
