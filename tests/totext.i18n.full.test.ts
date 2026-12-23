import {RRuleTemporal} from '../src';
import {toText} from '../src/totext';

/**
 * Describes every combination of rule parts that RFC 5545 allows, in every language.
 *
 * Each language lists the wording of each part once. The expected text of a rule is put together
 * from these, in the order in which toText() writes the parts. A second group of tests goes through
 * all values of each part and checks that only equivalent rules have the same description.
 */
const FREQS = ['YEARLY', 'MONTHLY', 'WEEKLY', 'DAILY', 'HOURLY', 'MINUTELY', 'SECONDLY'] as const;
type Freq = (typeof FREQS)[number];

interface Wording {
  /** FREQ, in the order of FREQS */
  every: string[];
  /** The same with INTERVAL=2 */
  everyOther: string[];
  /** DTSTART is a Monday, which is the day of a WEEKLY rule without BYDAY */
  monday: string;
  /** BYDAY=TU,SA */
  days: string;
  /** BYDAY=1MO,-2FR */
  nthDays: string;
  /** BYMONTH=1,12 */
  months: string;
  /** BYMONTHDAY=1,-1 */
  monthDays: string;
  /** BYYEARDAY=100,-2 */
  yearDays: string;
  /** BYWEEKNO=20,-1 */
  weeks: string;
  /** A time of day, such as "9:30". The hour 18 alone is all of that hour. */
  at: (time: string) => string;
  minute: (n: number) => string;
  second: (n: number) => string;
  /** UNTIL=20261231T093000Z */
  until: string;
  /** COUNT=3 */
  count: string;
  /** BYSETPOS=2,-1 */
  positions: string;
  /** WKST=SU */
  weekStart: string;
  /** Rules with a wording of their own, or with values that the parts above do not have */
  special: Record<string, string>;
}

const twelveHours =
  (before: string, am: string, pm: string, format = (time: string, half: string) => `${time} ${half}`) =>
  (time: string) => {
    const [hour, ...rest] = time.split(':');
    return before + format([Number(hour) % 12 || 12, ...rest].join(':'), Number(hour) < 12 ? am : pm);
  };

const WEEKDAYS = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
const FRIDAYS = 'FREQ=YEARLY;BYDAY=2FR,13FR,-1FR,-3FR,-4FR,-13FR';
const MONTH_DAYS = 'FREQ=MONTHLY;BYMONTHDAY=2,-2,-3,-4,-13';
const WEEKS = 'FREQ=YEARLY;BYWEEKNO=-2,-3,-4,-14';
const MONTHS = 'RSCALE=HEBREW;FREQ=YEARLY;BYMONTH=1,5L';

const LANGUAGES: Record<string, Wording> = {
  en: {
    every: ['year', 'month', 'week', 'day', 'hour', 'minute', 'second'].map((unit) => `every ${unit}`),
    everyOther: ['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds'].map((unit) => `every 2 ${unit}`),
    monday: 'on Monday',
    days: 'on Tuesday and Saturday',
    nthDays: 'on 1st Monday and 2nd to last Friday',
    months: 'in January and December',
    monthDays: 'on the 1st and last day of the month',
    yearDays: 'on the 100th and 2nd to last day of the year',
    weeks: 'in week 20 and in the last week of the year',
    at: twelveHours('at ', 'AM', 'PM'),
    minute: (n) => `at minute ${n}`,
    second: (n) => `at second ${n}`,
    until: 'until December 31, 2026',
    count: 'for 3 times',
    positions: 'on the 2nd and last instance',
    weekStart: 'week starts on Sunday',
    special: {
      [WEEKDAYS]: 'every weekday at 9:30 AM',
      [`${WEEKDAYS};BYSETPOS=2`]:
        'every week on Monday, Tuesday, Wednesday, Thursday and Friday at 9:30 AM on the 2nd instance',
      [`${WEEKDAYS},SA,SU`]: 'every day at 9:30 AM',
      [`${WEEKDAYS},SA,SU;BYSETPOS=-1`]:
        'every week on Monday, Tuesday, Wednesday, Thursday, Friday, Saturday and Sunday at 9:30 AM on the last instance',
      [FRIDAYS]:
        'every year on 2nd Friday, 13th Friday, last Friday, 3rd to last Friday, 4th to last Friday ' +
        'and 13th to last Friday at 9:30 AM',
      [MONTH_DAYS]:
        'every month on the 2nd, 2nd to last, 3rd to last, 4th to last and 13th to last day of the month at 9:30 AM',
      [WEEKS]: 'every year in the 2nd to last, 3rd to last, 4th to last and 14th to last week of the year at 9:30 AM',
      [MONTHS]: 'every year in month 1 and month 5L at 9:30 AM (RSCALE=HEBREW;SKIP=OMIT)',
      'FREQ=DAILY;COUNT=1': 'every day at 9:30 AM for 1 time',
      'FREQ=DAILY;BYHOUR=0,12;BYMINUTE=0,15': 'every day at 12 AM, 12:15 AM, 12 PM and 12:15 PM',
      'FREQ=MINUTELY;BYHOUR=9;BYMINUTE=0': 'every minute at 9:00 AM',
      'FREQ=SECONDLY;BYHOUR=9;BYMINUTE=0;BYSECOND=0': 'every second at 9:00:00 AM',
    },
  },
  de: {
    every: ['Jahr', 'Monat', 'Woche', 'Tag', 'Stunde', 'Minute', 'Sekunde'].map((unit) => `jede/n/s ${unit}`),
    everyOther: ['Jahre', 'Monate', 'Wochen', 'Tage', 'Stunden', 'Minuten', 'Sekunden'].map(
      (unit) => `jede/n/s 2 ${unit}`,
    ),
    monday: 'am Montag',
    days: 'am Dienstag und Samstag',
    nthDays: 'am 1. Montag und vorletzten Freitag',
    months: 'im Januar und Dezember',
    monthDays: 'am 1. und letzten Tag des Monats',
    yearDays: 'am 100. und vorletzten Tag des Jahres',
    weeks: 'in Kalenderwoche 20 und in der letzten Woche des Jahres',
    at: (time) => (time.includes(':') ? `um ${time}` : `um ${time} Uhr`),
    minute: (n) => `in Minute ${n}`,
    second: (n) => `in Sekunde ${n}`,
    until: 'bis 31. Dezember 2026',
    count: 'für 3 Mal',
    positions: 'am 2. und letzten Vorkommen',
    weekStart: 'Woche beginnt am Sonntag',
    special: {
      [WEEKDAYS]: 'jede/n/s Tag von Montag bis Freitag um 9:30',
      [`${WEEKDAYS},SA,SU`]: 'jede/n/s Tag um 9:30',
      [FRIDAYS]:
        'jede/n/s Jahr am 2. Freitag, 13. Freitag, letzten Freitag, drittletzten Freitag, viertletzten Freitag ' +
        'und 13.-letzten Freitag um 9:30',
      [MONTH_DAYS]:
        'jede/n/s Monat am 2., vorletzten, drittletzten, viertletzten und 13.-letzten Tag des Monats um 9:30',
      [WEEKS]: 'jede/n/s Jahr in der vorletzten, drittletzten, viertletzten und 14.-letzten Woche des Jahres um 9:30',
      [MONTHS]: 'jede/n/s Jahr im Monat 1 und Monat 5L um 9:30 (RSCALE=HEBREW;SKIP=OMIT)',
    },
  },
  es: {
    every: ['año', 'mes', 'semana', 'día', 'hora', 'minuto', 'segundo'].map((unit) => `cada ${unit}`),
    everyOther: ['años', 'meses', 'semanas', 'días', 'horas', 'minutos', 'segundos'].map((unit) => `cada 2 ${unit}`),
    monday: 'en lunes',
    days: 'en martes y sábado',
    nthDays: 'en 1º lunes y penúltimo viernes',
    months: 'en enero y diciembre',
    monthDays: 'el 1º y último día del mes',
    yearDays: 'el 100º y penúltimo día del año',
    weeks: 'en la semana 20 y en la última semana del año',
    at: (time) => `a las ${time}`,
    minute: (n) => `en el minuto ${n}`,
    second: (n) => `en el segundo ${n}`,
    until: 'hasta 31 de diciembre de 2026',
    count: 'durante 3 veces',
    positions: 'el 2º y último ocasión',
    weekStart: 'la semana comienza el domingo',
    special: {
      [WEEKDAYS]: 'cada día de lunes a viernes a las 9:30',
      [`${WEEKDAYS},SA,SU`]: 'cada día a las 9:30',
      [FRIDAYS]:
        'cada año en 2º viernes, 13º viernes, último viernes, antepenúltimo viernes, 4º viernes por el final ' +
        'y 13º viernes por el final a las 9:30',
      [MONTH_DAYS]:
        'cada mes el 2º, penúltimo, antepenúltimo, 4º por el final y 13º por el final día del mes a las 9:30',
      [WEEKS]: 'cada año en la penúltima, antepenúltima, 4ª por el final y 14ª por el final semana del año a las 9:30',
      [MONTHS]: 'cada año en el mes 1 y el mes 5L a las 9:30 (RSCALE=HEBREW;SKIP=OMIT)',
    },
  },
  fr: {
    every: ['année', 'mois', 'semaine', 'jour', 'heure', 'minute', 'seconde'].map((unit) => `chaque ${unit}`),
    everyOther: ['ans', 'mois', 'semaines', 'jours', 'heures', 'minutes', 'secondes'].map((unit) => `chaque 2 ${unit}`),
    monday: 'le lundi',
    days: 'le mardi et samedi',
    nthDays: 'le 1er lundi et avant-dernier vendredi',
    months: 'dans janvier et décembre',
    monthDays: 'le 1er et dernier jour du mois',
    yearDays: "le 100e et avant-dernier jour de l'année",
    weeks: "dans la semaine 20 et dans la dernière semaine de l'année",
    at: (time) => (time.includes(':') ? `à ${time}` : `à ${time} h`),
    minute: (n) => `à la minute ${n}`,
    second: (n) => `à la seconde ${n}`,
    until: "jusqu'au 31 décembre 2026",
    count: 'pendant 3 fois',
    positions: 'le 2e et dernier occurrence',
    weekStart: 'la semaine commence le dimanche',
    special: {
      [WEEKDAYS]: 'chaque jour de semaine à 9:30',
      [`${WEEKDAYS},SA,SU`]: 'chaque jour à 9:30',
      [FRIDAYS]:
        'chaque année le 2e vendredi, 13e vendredi, dernier vendredi, 3e vendredi avant la fin, ' +
        '4e vendredi avant la fin et 13e vendredi avant la fin à 9:30',
      [MONTH_DAYS]:
        'chaque mois le 2e, avant-dernier, 3e avant la fin, 4e avant la fin et 13e avant la fin jour du mois à 9:30',
      [WEEKS]:
        "chaque année dans l'avant-dernière, 3e avant la fin, 4e avant la fin et 14e avant la fin " +
        "semaine de l'année à 9:30",
      [MONTHS]: 'chaque année dans le mois 1 et le mois 5L à 9:30 (RSCALE=HEBREW;SKIP=OMIT)',
      'FREQ=MONTHLY;BYDAY=-2FR': "chaque mois l'avant-dernier vendredi à 9:30",
      'FREQ=MONTHLY;BYMONTHDAY=-2': "chaque mois l'avant-dernier jour du mois à 9:30",
      'FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-2': "chaque mois le vendredi à 9:30 l'avant-dernier occurrence",
    },
  },
  hi: {
    every: ['साल', 'महीना', 'सप्ताह', 'दिन', 'घंटा', 'मिनट', 'सेकंड'].map((unit) => `हर ${unit}`),
    everyOther: ['साल', 'महीने', 'सप्ताह', 'दिन', 'घंटे', 'मिनट', 'सेकंड'].map((unit) => `हर 2 ${unit}`),
    monday: 'को सोमवार',
    days: 'को मंगलवार और शनिवार',
    nthDays: 'को 1वां सोमवार और 2रा अंतिम शुक्रवार',
    months: 'में जनवरी और दिसंबर',
    monthDays: 'को 1वां और आखिरी महीने का दिन',
    yearDays: 'को 100वां और 2रा अंतिम साल का दिन',
    weeks: 'सप्ताह 20 और साल के आखिरी सप्ताह में',
    at: twelveHours('पर ', 'am', 'pm'),
    minute: (n) => `मिनट पर ${n}`,
    second: (n) => `सेकंड पर ${n}`,
    until: 'तक 31 दिसंबर 2026',
    count: 'के लिए 3 बार',
    positions: 'को 2वां और आखिरी बार',
    weekStart: 'सप्ताह शुरू होता है रविवार',
    special: {
      [WEEKDAYS]: 'हर सोमवार से शुक्रवार पर 9:30 am',
      [`${WEEKDAYS},SA,SU`]: 'हर दिन पर 9:30 am',
      [FRIDAYS]:
        'हर साल को 2वां शुक्रवार, 13वां शुक्रवार, आखिरी शुक्रवार, 3रा अंतिम शुक्रवार, 4था अंतिम शुक्रवार ' +
        'और 13वां अंतिम शुक्रवार पर 9:30 am',
      [MONTH_DAYS]: 'हर महीना को 2वां, 2रा अंतिम, 3रा अंतिम, 4था अंतिम और 13वां अंतिम महीने का दिन पर 9:30 am',
      [WEEKS]: 'हर साल साल के 2रा अंतिम, 3रा अंतिम, 4था अंतिम और 14वां अंतिम सप्ताह में पर 9:30 am',
      [MONTHS]: 'हर साल में महीना 1 और महीना 5L पर 9:30 am (RSCALE=HEBREW;SKIP=OMIT)',
    },
  },
  ar: {
    every: ['سنة', 'شهر', 'أسبوع', 'يوم', 'ساعة', 'دقيقة', 'ثانية'].map((unit) => `كل ${unit}`),
    everyOther: ['سنوات', 'أشهر', 'أسابيع', 'أيام', 'ساعات', 'دقائق', 'ثواني'].map((unit) => `كل 2 ${unit}`),
    monday: 'في الاثنين',
    days: 'في الثلاثاء و السبت',
    nthDays: 'في الأول الاثنين و الجمعة قبل الأخيرة',
    months: 'في يناير و ديسمبر',
    monthDays: 'في الـ الأول و الأخير يوم من الشهر',
    yearDays: 'في الـ 100 و قبل الأخير يوم من السنة',
    weeks: 'في الأسبوع 20 و في الأسبوع الأخير من السنة',
    at: twelveHours('عند ', 'ص', 'م'),
    minute: (n) => `في الدقيقة ${n}`,
    second: (n) => `في الثانية ${n}`,
    until: 'حتى 31 ديسمبر 2026',
    count: 'لمدة 3 مرات',
    positions: 'في الـ الثاني و الأخير مرة',
    weekStart: 'يبدأ الأسبوع يوم الأحد',
    special: {
      [WEEKDAYS]: 'كل يوم من الاثنين إلى الجمعة عند 9:30 ص',
      [`${WEEKDAYS},SA,SU`]: 'كل يوم عند 9:30 ص',
      [FRIDAYS]:
        'كل سنة في الثاني الجمعة, الثالث عشر الجمعة, الجمعة الأخيرة, الجمعة الثالثة من الآخر, ' +
        'الجمعة الرابعة من الآخر و الجمعة الثالثة عشرة من الآخر عند 9:30 ص',
      'FREQ=YEARLY;BYDAY=-1MO,-3MO,-13MO,-14MO':
        'كل سنة في الاثنين الأخير, الاثنين الثالث من الآخر, الاثنين الثالث عشر من الآخر ' +
        'و الاثنين 14 من الآخر عند 9:30 ص',
      [MONTH_DAYS]:
        'كل شهر في الـ الثاني, قبل الأخير, الثالث من الآخر, الرابع من الآخر و الثالث عشر من الآخر ' +
        'يوم من الشهر عند 9:30 ص',
      [WEEKS]: 'كل سنة في الأسبوع قبل الأخير, الثالث من الآخر, الرابع من الآخر و 14 من الآخر من السنة عند 9:30 ص',
      [MONTHS]: 'كل سنة في شهر 1 و شهر 5L عند 9:30 ص (RSCALE=HEBREW;SKIP=OMIT)',
    },
  },
  he: {
    every: ['שנה', 'חודש', 'שבוע', 'יום', 'שעה', 'דקה', 'שניה'].map((unit) => `כל ${unit}`),
    everyOther: ['שנים', 'חודשים', 'שבועות', 'ימים', 'שעות', 'דקות', 'שניות'].map((unit) => `כל 2 ${unit}`),
    monday: 'ב יום שני',
    days: 'ב יום שלישי ו יום שבת',
    nthDays: 'ב ראשון יום שני ו יום שישי לפני האחרון',
    months: 'ב ינואר ו דצמבר',
    monthDays: 'ב ראשון ו אחרון יום בחודש',
    yearDays: 'ב 100 ו לפני אחרון יום בשנה',
    weeks: 'בשבוע 20 ו בשבוע האחרון בשנה',
    at: (time) => `בשעה ${time}`,
    minute: (n) => `בדקה ${n}`,
    second: (n) => `בשניה ${n}`,
    until: 'עד 31 בדצמבר 2026',
    count: 'במשך 3 פעמים',
    positions: 'ב שני ו אחרון פעם',
    weekStart: 'שבוע מתחיל ב יום ראשון',
    special: {
      [WEEKDAYS]: 'כל יום משני עד שישי בשעה 9:30',
      [`${WEEKDAYS},SA,SU`]: 'כל יום בשעה 9:30',
      [FRIDAYS]:
        'כל שנה ב שני יום שישי, שלושה עשר יום שישי, יום שישי האחרון, יום שישי השלישי מהסוף, ' +
        'יום שישי הרביעי מהסוף ו יום שישי השלושה עשר מהסוף בשעה 9:30',
      [MONTH_DAYS]: 'כל חודש ב שני, לפני אחרון, שלישי מהסוף, רביעי מהסוף ו שלושה עשר מהסוף יום בחודש בשעה 9:30',
      [WEEKS]: 'כל שנה בשבוע לפני האחרון, השלישי מהסוף, הרביעי מהסוף ו ה-14 מהסוף בשנה בשעה 9:30',
      [MONTHS]: 'כל שנה ב חודש 1 ו חודש 5L בשעה 9:30 (RSCALE=HEBREW;SKIP=OMIT)',
    },
  },
  yue: {
    every: ['年', '月', '週', '日', '小時', '分鐘', '秒'].map((unit) => `每 ${unit}`),
    everyOther: ['年', '月', '週', '日', '小時', '分鐘', '秒'].map((unit) => `每 2 ${unit}`),
    monday: '在 星期一',
    days: '在 星期二 和 星期六',
    nthDays: '在 第1 星期一 和 倒數第2個 星期五',
    months: '於 一月 和 十二月',
    monthDays: '在 第1 和 最後 月的日子',
    yearDays: '在 第100 和 倒數第2 年的日子',
    weeks: '第 20 週 和 在全年 最後一 週',
    at: twelveHours('在 ', '上晝', '下晝', (time, half) => half + (time.includes(':') ? time : `${time}時`)),
    minute: (n) => `在第 ${n} 分鐘`,
    second: (n) => `在第 ${n} 秒`,
    until: '直到 2026年12月31日',
    count: '共 3 次',
    positions: '在 第2 和 最後 次',
    weekStart: '星期開始於 星期日',
    special: {
      [WEEKDAYS]: '每 平日 在 上晝9:30',
      [`${WEEKDAYS},SA,SU`]: '每 日 在 上晝9:30',
      [FRIDAYS]:
        '每 年 在 第2 星期五, 第13 星期五, 最後一個 星期五, 倒數第3個 星期五, 倒數第4個 星期五 ' +
        '和 倒數第13個 星期五 在 上晝9:30',
      [MONTH_DAYS]: '每 月 在 第2, 倒數第2, 倒數第3, 倒數第4 和 倒數第13 月的日子 在 上晝9:30',
      [WEEKS]: '每 年 在全年 倒數第2, 倒數第3, 倒數第4 和 倒數第14 週 在 上晝9:30',
      [MONTHS]: '每 年 於 1月 和 5L月 在 上晝9:30 (RSCALE=HEBREW;SKIP=OMIT)',
    },
  },
  zh: {
    every: ['年', '月', '周', '日', '小时', '分钟', '秒'].map((unit) => `每 ${unit}`),
    everyOther: ['年', '月', '周', '日', '小时', '分钟', '秒'].map((unit) => `每 2 ${unit}`),
    monday: '在 星期一',
    days: '在 星期二 和 星期六',
    nthDays: '在 第1 星期一 和 倒数第2个 星期五',
    months: '在 一月 和 十二月',
    monthDays: '在 第1 和 最后 月的日子',
    yearDays: '在 第100 和 倒数第2 年的日子',
    weeks: '第 20 周 和 在全年 最后一 周',
    at: (time) => (time.includes(':') ? `在 ${time}` : `在 ${time}时`),
    minute: (n) => `在第 ${n} 分钟`,
    second: (n) => `在第 ${n} 秒`,
    until: '直到 2026年12月31日',
    count: '共 3 次',
    positions: '在 第2 和 最后 次',
    weekStart: '星期开始于 星期日',
    special: {
      [WEEKDAYS]: '每 工作日 在 9:30',
      [`${WEEKDAYS},SA,SU`]: '每 日 在 9:30',
      [FRIDAYS]:
        '每 年 在 第2 星期五, 第13 星期五, 最后一个 星期五, 倒数第3个 星期五, 倒数第4个 星期五 ' +
        '和 倒数第13个 星期五 在 9:30',
      [MONTH_DAYS]: '每 月 在 第2, 倒数第2, 倒数第3, 倒数第4 和 倒数第13 月的日子 在 9:30',
      [WEEKS]: '每 年 在全年 倒数第2, 倒数第3, 倒数第4 和 倒数第14 周 在 9:30',
      [MONTHS]: '每 年 在 1月 和 5L月 在 9:30 (RSCALE=HEBREW;SKIP=OMIT)',
    },
  },
};

/** Letter case and the kind of space in localized times depend on the ICU version. */
const normalize = (text: string) => text.replace(/\s+/g, ' ').toLowerCase();
const describeRule = (rule: RRuleTemporal, locale: string) =>
  normalize(toText(rule, locale, {excludeTzAbbreviation: true}));

const parse = (rrule: string) =>
  new RRuleTemporal({rruleString: `DTSTART;TZID=UTC:20250106T093000\nRRULE:${rrule}`, strict: true});

const occurrences = (rrule: string) =>
  parse(rrule)
    .all((_, i) => i < 10)
    .join();

function isValid(rrule: string): boolean {
  try {
    parse(rrule);
    return true;
  } catch {
    return false;
  }
}

/** Every way to take one element of each list. */
function product(...lists: string[][]): string[][] {
  return lists.reduce<string[][]>((rows, list) => rows.flatMap((row) => list.map((value) => [...row, value])), [[]]);
}
const rrules = (...lists: string[][]) =>
  product(...lists)
    .map((parts) => parts.filter(Boolean).join(';'))
    .filter(isValid);

const optional = (...parts: string[]) => ['', ...parts];

/** Every combination of the BYxxx parts. */
const partCombinations = (freq: Freq) =>
  rrules(
    [`FREQ=${freq}`],
    optional('BYDAY=TU,SA', 'BYDAY=1MO,-2FR'),
    optional('BYMONTH=1,12'),
    optional('BYMONTHDAY=1,-1'),
    optional('BYYEARDAY=100,-2'),
    optional('BYWEEKNO=20,-1'),
    optional('BYHOUR=18'),
    optional('BYMINUTE=5'),
    optional('BYSECOND=10'),
    optional('BYSETPOS=2,-1'),
  );

/** Every combination of the parts that apply to the rule as a whole. */
const limitCombinations = (freq: Freq) =>
  rrules(
    optional('RSCALE=GREGORIAN', 'RSCALE=GREGORIAN;SKIP=FORWARD'),
    [`FREQ=${freq}`],
    optional('INTERVAL=2'),
    optional('BYDAY=TU,SA'),
    optional('BYSETPOS=2,-1'),
    optional('UNTIL=20261231T093000Z', 'COUNT=3'),
    optional('WKST=SU'),
  );

function expectedTimes(freq: Freq, parts: Map<string, string>, wording: Wording): string[] {
  const [hour, minute, second] = ['BYHOUR', 'BYMINUTE', 'BYSECOND'].map((name) => parts.get(name));
  const pad = (n: string) => n.padStart(2, '0');
  const minuteAndSecond = [
    ...(minute ? [wording.minute(Number(minute))] : []),
    ...(second ? [wording.second(Number(second))] : []),
  ];
  switch (freq) {
    case 'SECONDLY':
    case 'MINUTELY':
      if (!hour) return minuteAndSecond;
      // The hour alone is all of the hour, and the second then is one in each minute
      if (!minute) return [wording.at(hour), ...minuteAndSecond];
      return [wording.at([hour, pad(minute), ...(second ? [second] : [])].join(':'))];
    case 'HOURLY':
      // DTSTART is at 9:30:00, so the second is one in the 30th minute of each hour
      if (!hour) return second && !minute ? [wording.minute(30), ...minuteAndSecond] : minuteAndSecond;
  }
  return [wording.at([hour ?? '9', pad(minute ?? '30'), ...(second ? [second] : [])].join(':'))];
}

function expectedText(rrule: string, wording: Wording): string {
  const parts = new Map(rrule.split(';').map((part) => part.split('=') as [string, string]));
  const freq = parts.get('FREQ') as Freq;
  const byDay = parts.get('BYDAY');
  const when = (name: string, text: string) => (parts.has(name) ? [text] : []);
  return normalize(
    [
      (parts.has('INTERVAL') ? wording.everyOther : wording.every)[FREQS.indexOf(freq)],
      ...when('BYDAY', byDay === 'TU,SA' ? wording.days : wording.nthDays),
      ...(freq === 'WEEKLY' && !byDay ? [wording.monday] : []),
      ...when('BYMONTH', wording.months),
      ...when('BYMONTHDAY', wording.monthDays),
      ...when('BYYEARDAY', wording.yearDays),
      ...when('BYWEEKNO', wording.weeks),
      ...expectedTimes(freq, parts, wording),
      ...when('UNTIL', wording.until),
      ...when('COUNT', wording.count),
      ...when('BYSETPOS', wording.positions),
      ...when('WKST', wording.weekStart),
      ...when('RSCALE', `(RSCALE=GREGORIAN;SKIP=${parts.get('SKIP') ?? 'OMIT'})`),
    ].join(' '),
  );
}

const range = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i);
const bothEnds = (max: number) => [...range(-max, -1), ...range(1, max)];
const WEEKDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** Rules with each value of a part. */
const VALUES: Record<string, string[]> = {
  INTERVAL: range(1, 60).flatMap((n) => FREQS.map((freq) => `FREQ=${freq};INTERVAL=${n}`)),
  COUNT: range(1, 100).map((n) => `FREQ=DAILY;COUNT=${n}`),
  UNTIL: range(1, 28).flatMap((day) =>
    range(1, 12).map((month) => `FREQ=DAILY;UNTIL=${2025 * 10000 + month * 100 + day}T235959Z`),
  ),
  'BYDAY (weekly)': range(1, 127).map(
    (bits) => `FREQ=WEEKLY;BYDAY=${WEEKDAY_CODES.filter((_, i) => bits & (1 << i)).join(',')}`,
  ),
  'BYDAY (monthly)': WEEKDAY_CODES.flatMap((day) => ['', ...bothEnds(5)].map((n) => `FREQ=MONTHLY;BYDAY=${n}${day}`)),
  'BYDAY (yearly)': WEEKDAY_CODES.flatMap((day) => ['', ...bothEnds(53)].map((n) => `FREQ=YEARLY;BYDAY=${n}${day}`)),
  BYMONTH: range(1, 12).map((n) => `FREQ=YEARLY;BYMONTH=${n}`),
  'BYMONTH (leap months)': range(1, 12).flatMap((n) => [
    `RSCALE=CHINESE;FREQ=YEARLY;BYMONTH=${n}`,
    `RSCALE=CHINESE;FREQ=YEARLY;BYMONTH=${n}L`,
  ]),
  BYMONTHDAY: bothEnds(31).map((n) => `FREQ=MONTHLY;BYMONTHDAY=${n}`),
  BYYEARDAY: bothEnds(366).map((n) => `FREQ=YEARLY;BYYEARDAY=${n}`),
  BYWEEKNO: bothEnds(53).map((n) => `FREQ=YEARLY;BYWEEKNO=${n}`),
  BYSETPOS: bothEnds(366).map((n) => `FREQ=YEARLY;BYDAY=MO,TU;BYSETPOS=${n}`),
  WKST: WEEKDAY_CODES.map((day) => `FREQ=WEEKLY;WKST=${day}`),
  BYHOUR: FREQS.flatMap((freq) => range(0, 23).map((n) => `FREQ=${freq};BYHOUR=${n}`)),
  BYMINUTE: FREQS.flatMap((freq) => range(0, 59).map((n) => `FREQ=${freq};BYMINUTE=${n}`)),
  BYSECOND: FREQS.flatMap((freq) => range(0, 59).map((n) => `FREQ=${freq};BYSECOND=${n}`)),
  'BYHOUR, BYMINUTE and BYSECOND': (['DAILY', 'HOURLY', 'MINUTELY', 'SECONDLY'] as const).flatMap((freq) =>
    rrules(
      [`FREQ=${freq}`],
      optional('BYHOUR=0', 'BYHOUR=12', 'BYHOUR=0,12'),
      optional('BYMINUTE=0', 'BYMINUTE=5', 'BYMINUTE=0,5'),
      optional('BYSECOND=0', 'BYSECOND=5', 'BYSECOND=0,5'),
    ),
  ),
  SKIP: ['OMIT', 'BACKWARD', 'FORWARD'].map((skip) => `RSCALE=GREGORIAN;SKIP=${skip};FREQ=MONTHLY`),
};

describe.each(Object.entries(LANGUAGES))('toText in %s', (locale, wording) => {
  function expectAll(rules: string[]): void {
    const wrong = rules
      .map((rrule) => ({rrule, text: describeRule(parse(rrule), locale), expected: expectedText(rrule, wording)}))
      .filter(({text, expected}) => text !== expected);
    expect(wrong).toEqual([]);
  }

  test.each(FREQS)('%s with every combination of BYxxx parts', (freq) => expectAll(partCombinations(freq)));

  test.each(FREQS)('%s with every combination of the other parts', (freq) => expectAll(limitCombinations(freq)));

  test.each(Object.entries(wording.special))('%s', (rrule, expected) => {
    expect(describeRule(parse(rrule), locale)).toBe(normalize(expected));
  });

  test.each(Object.entries(VALUES))('different values of %s have different texts', (_, rules) => {
    const seen = new Map<string, string>();
    const same: string[][] = [];
    for (const rrule of rules) {
      const text = describeRule(parse(rrule), locale);
      expect(text).not.toMatch(/undefined|null|NaN/i);
      const other = seen.get(text);
      if (other && occurrences(other) !== occurrences(rrule)) same.push([other, rrule, text]);
      seen.set(text, rrule);
    }
    expect(same).toEqual([]);
  });
});

test('the combinations include every rule that is valid', () => {
  const count = (list: (freq: Freq) => string[]) => Object.fromEntries(FREQS.map((freq) => [freq, list(freq).length]));
  expect(count(partCombinations)).toEqual({
    YEARLY: 639, // Without a numbered BYDAY next to BYWEEKNO, and without BYSETPOS on its own
    MONTHLY: 191, // Without BYYEARDAY and BYWEEKNO
    WEEKLY: 63, // Without BYMONTHDAY, BYYEARDAY, BYWEEKNO and a numbered BYDAY
    DAILY: 127, // Without BYYEARDAY, BYWEEKNO and a numbered BYDAY
    HOURLY: 255, // Without BYWEEKNO and a numbered BYDAY
    MINUTELY: 255,
    SECONDLY: 255,
  });
  expect(count(limitCombinations)).toEqual(Object.fromEntries(FREQS.map((freq) => [freq, 108])));
});
