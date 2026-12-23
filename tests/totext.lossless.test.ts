import {RRuleTemporal} from '../src';
import {Temporal} from '../src/temporal-impl';
import {toText} from '../src/totext';

const parse = (...lines: string[]) => new RRuleTemporal({rruleString: lines.join('\n')});
const write = (rule: RRuleTemporal, locale = 'en') => toText(rule, locale, {lossless: true});

describe('toText lossless', () => {
  test('writes the start, time zone, end and dates', () => {
    const rule = parse(
      'DTSTART;TZID=America/Chicago:20250106T093000',
      'RRULE:FREQ=WEEKLY;UNTIL=20250331T220000Z',
      'RDATE:20250107T150000Z,20250108T150000Z',
      'EXDATE:20250113T153000Z',
    );
    expect(write(rule)).toBe(
      'every week on Monday at 9:30 AM starting from January 6, 2025 at 9:30 AM America/Chicago ' +
        'until March 31, 2025 at 5 PM ' +
        'with 2 additional dates (January 7, 2025 at 9 AM; January 8, 2025 at 9 AM) ' +
        'excluding 1 date (January 13, 2025 at 9:30 AM)',
    );
  });

  test('all-day rules have no times', () => {
    const rule = parse(
      'DTSTART;VALUE=DATE:20250106',
      'RRULE:FREQ=DAILY;UNTIL=20250110',
      'RDATE;VALUE=DATE:20250120',
      'EXDATE;VALUE=DATE:20250107',
    );
    const text = write(rule);
    expect(text).toBe(
      'every day starting from January 6, 2025 UTC until January 10, 2025 ' +
        'with 1 additional date (January 20, 2025) excluding 1 date (January 7, 2025)',
    );
  });

  test('midnight is a time in other rules', () => {
    const text = write(parse('DTSTART;TZID=UTC:20250106T000000', 'RRULE:FREQ=DAILY'));
    expect(text).toBe('every day starting from January 6, 2025 at 12 AM UTC');
  });

  test('tells the two times of a repeated hour apart', () => {
    const dtstart = Temporal.ZonedDateTime.from('2025-11-01T01:30[America/Chicago]');
    for (const offset of ['-05:00', '-06:00']) {
      const until = Temporal.ZonedDateTime.from(`2025-11-02T01:30:00${offset}[America/Chicago]`);
      const text = write(new RRuleTemporal({freq: 'HOURLY', dtstart, until}));
      expect(text.endsWith('-06:00')).toBe(offset === '-06:00');
    }
  });

  test.each(['+05:30', 'Asia/Kolkata', 'America/Argentina/Buenos_Aires'])('time zone %s', (timeZone) => {
    const dtstart = Temporal.PlainDateTime.from('2025-01-06T09:30').toZonedDateTime(timeZone);
    expect(write(new RRuleTemporal({freq: 'DAILY', dtstart}))).toBe(
      `every day at 9:30 AM starting from January 6, 2025 at 9:30 AM ${timeZone}`,
    );
  });

  test.each([
    ['de', 'jede/n/s Tag um 9:30 beginnend am 6. Januar 2025 um 9:30 UTC ohne 1 Datum (7. Januar 2025 um 9:30)'],
    ['zh', '每 日 在 9:30 从 2025年1月6日 在 9:30 UTC 排除 1 日期 (2025年1月7日 在 9:30)'],
  ])('uses the words of %s', (locale, expected) => {
    const rule = parse('DTSTART;TZID=UTC:20250106T093000', 'RRULE:FREQ=DAILY', 'EXDATE:20250107T093000Z');
    expect(write(rule, locale)).toBe(expected);
  });
});
