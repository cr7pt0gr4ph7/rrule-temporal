import {RRuleTemporal} from '../src';
import {Temporal} from '../src/temporal-impl';
import {toText} from '../src/totext';

const describeRule = (rrule: string, locale = 'en') =>
  toText(`DTSTART;TZID=UTC:20250106T093000\nRRULE:${rrule}`, locale, {excludeTzAbbreviation: true});

describe('toText describes the rule accurately', () => {
  test.each([
    ['FREQ=MONTHLY;BYDAY=-1FR,-2FR', 'every month on last Friday and 2nd to last Friday at 9:30 AM'],
    ['FREQ=MONTHLY;BYMONTHDAY=-1,-3', 'every month on the last and 3rd to last day of the month at 9:30 AM'],
    [
      'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR',
      'every 2 weeks on Monday, Tuesday, Wednesday, Thursday and Friday at 9:30 AM',
    ],
    ['FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'every weekday at 9:30 AM'],
    ['FREQ=HOURLY;BYHOUR=9', 'every hour at 9:30 AM'],
    ['FREQ=MINUTELY;BYHOUR=9', 'every minute at 9 AM'],
    ['FREQ=MINUTELY;BYHOUR=9;BYMINUTE=0', 'every minute at 9:00 AM'],
    ['FREQ=MINUTELY;BYHOUR=9;BYSECOND=10', 'every minute at 9 AM at second 10'],
    ['FREQ=SECONDLY;BYHOUR=9;BYMINUTE=5', 'every second at 9:05 AM'],
    ['FREQ=SECONDLY;BYHOUR=9;BYMINUTE=5;BYSECOND=0', 'every second at 9:05:00 AM'],
    ['FREQ=HOURLY;BYMINUTE=5;BYSECOND=30', 'every hour at minute 5 at second 30'],
    ['FREQ=DAILY;UNTIL=20250110T000000Z;COUNT=3', 'every day at 9:30 AM until January 10, 2025 for 3 times'],
    [
      'RSCALE=CHINESE;FREQ=YEARLY;BYMONTH=1,5L',
      'every year in month 1 and month 5L at 9:30 AM (RSCALE=CHINESE;SKIP=OMIT)',
    ],
    ['RSCALE=GREGORIAN;FREQ=YEARLY;BYMONTH=1', 'every year in January at 9:30 AM (RSCALE=GREGORIAN;SKIP=OMIT)'],
  ])('%s', (rrule, expected) => {
    expect(describeRule(rrule)).toBe(expected);
  });

  test.each([
    ['de', 'am vorletzten Freitag'],
    ['es', 'en penúltimo viernes'],
    ['hi', 'को 2रा अंतिम शुक्रवार'],
    ['yue', '在 倒數第2個 星期五'],
    ['ar', 'في الجمعة قبل الأخيرة'],
    ['he', 'ב יום שישי לפני האחרון'],
    ['zh', '在 倒数第2个 星期五'],
    ['fr', "l'avant-dernier vendredi"],
  ])('second to last in %s', (locale, expected) => {
    expect(describeRule('FREQ=MONTHLY;BYDAY=-2FR', locale)).toContain(expected);
  });

  test('Chinese names the unit of minutes and seconds', () => {
    expect(describeRule('FREQ=HOURLY;BYMINUTE=5', 'zh')).toBe('每 小时 在第 5 分钟');
    expect(describeRule('FREQ=HOURLY;BYSECOND=5', 'yue')).toBe('每 小時 在第 30 分鐘 在第 5 秒');
  });

  test('month codes have the names or numbers of their months', () => {
    expect(describeRule('FREQ=YEARLY;BYMONTH=M01,M12')).toBe('every year in January and December at 9:30 AM');
    expect(describeRule('RSCALE=CHINESE;FREQ=YEARLY;BYMONTH=M05L')).toContain('in month 5L');
  });

  test('UNTIL is a date in the time zone of the rule', () => {
    const dtstart = Temporal.ZonedDateTime.from('2025-12-01T00:00[America/Chicago]');
    const until = Temporal.ZonedDateTime.from('2026-01-01T03:30[UTC]');
    expect(toText(new RRuleTemporal({freq: 'DAILY', dtstart, until}), 'en')).toBe('every day until December 31, 2025');
  });

  test('an infinite count is not a limit', () => {
    const dtstart = Temporal.ZonedDateTime.from('2025-01-01T00:00[UTC]');
    expect(toText(new RRuleTemporal({freq: 'DAILY', dtstart, count: Infinity}), 'en')).toBe('every day');
  });
});
