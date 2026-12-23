import {Temporal} from './temporal-impl';
import {RRuleTemporal, allowedWeekdays, type TemporalZonedDateTime, type Weekday} from './index';

interface UnitStrings {
  singular: string;
  plural: string;
}

interface LocaleData {
  weekdayNames: string[];
  monthNames: string[];
  units: {
    year: UnitStrings;
    month: UnitStrings;
    week: UnitStrings;
    day: UnitStrings;
    hour: UnitStrings;
    minute: UnitStrings;
    second: UnitStrings;
  };
  words: {
    every: string;
    weekday: string;
    on: string;
    in: string;
    on_the: string;
    day_of_month: string;
    day_of_year: string;
    in_week: string;
    /** Written after the numbers, in languages where in_week does not name the unit. */
    week_suffix?: string;
    /** Around the weeks that are counted from the end of the year. */
    in_the_week: string;
    week_of_year: string;
    at: string;
    at_minute: string;
    at_second: string;
    /** Written after the numbers, in languages where at_minute and at_second do not name the unit. */
    minute_suffix?: string;
    second_suffix?: string;
    until: string;
    for: string;
    time: string;
    times: string;
    instance: string;
    week_starts_on: string;
    with: string;
    additional_date: string;
    additional_dates: string;
    excluding: string;
    date: string;
    dates: string;
    and: string;
    starting_from: string;
  };
  /** Negative numbers count from the end: -1 is the last, -2 the one before it. */
  ordinal?: (n: number) => string;
  /** The ordinal of a week that is counted from the end, where it differs from `ordinal`. */
  weekOrdinal?: (n: number) => string;
  /** "last Friday", where this is not the ordinal followed by the weekday. */
  nthWeekday?: (n: number, weekday: string) => string;
  /** "month 5L", for months that have no name. The default is the unit followed by the number. */
  numberedMonth?: (month: string) => string;
  /** Pairs of words that are contracted when they meet, such as "le avant-" to "l'avant-". */
  contractions?: Array<[separate: string, contracted: string]>;
}

const en: LocaleData = {
  weekdayNames: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  monthNames: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  units: {
    year: {singular: 'year', plural: 'years'},
    month: {singular: 'month', plural: 'months'},
    week: {singular: 'week', plural: 'weeks'},
    day: {singular: 'day', plural: 'days'},
    hour: {singular: 'hour', plural: 'hours'},
    minute: {singular: 'minute', plural: 'minutes'},
    second: {singular: 'second', plural: 'seconds'},
  },
  words: {
    every: 'every',
    weekday: 'weekday',
    on: 'on',
    in: 'in',
    on_the: 'on the',
    day_of_month: 'day of the month',
    day_of_year: 'day of the year',
    in_week: 'in week',
    in_the_week: 'in the',
    week_of_year: 'week of the year',
    at: 'at',
    at_minute: 'at minute',
    at_second: 'at second',
    until: 'until',
    for: 'for',
    time: 'time',
    times: 'times',
    instance: 'instance',
    week_starts_on: 'week starts on',
    with: 'with',
    additional_date: 'additional date',
    additional_dates: 'additional dates',
    excluding: 'excluding',
    date: 'date',
    dates: 'dates',
    and: 'and',
    starting_from: 'starting from',
  },
  ordinal: (n: number) => {
    const abs = Math.abs(n);
    const suffix =
      abs % 10 === 1 && abs % 100 !== 11
        ? 'st'
        : abs % 10 === 2 && abs % 100 !== 12
          ? 'nd'
          : abs % 10 === 3 && abs % 100 !== 13
            ? 'rd'
            : 'th';
    return n === -1 ? 'last' : n < 0 ? `${abs}${suffix} to last` : `${abs}${suffix}`;
  },
};

/** "vorletzten" is the second to last, "drittletzten" the third to last, and so on. */
const germanFromEnd = [
  '',
  '',
  'vor',
  'dritt',
  'viert',
  'fünft',
  'sechst',
  'siebt',
  'acht',
  'neunt',
  'zehnt',
  'elft',
  'zwölft',
];

const de: LocaleData = {
  weekdayNames: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  monthNames: [
    'Januar',
    'Februar',
    'März',
    'April',
    'Mai',
    'Juni',
    'Juli',
    'August',
    'September',
    'Oktober',
    'November',
    'Dezember',
  ],
  units: {
    year: {singular: 'Jahr', plural: 'Jahre'},
    month: {singular: 'Monat', plural: 'Monate'},
    week: {singular: 'Woche', plural: 'Wochen'},
    day: {singular: 'Tag', plural: 'Tage'},
    hour: {singular: 'Stunde', plural: 'Stunden'},
    minute: {singular: 'Minute', plural: 'Minuten'},
    second: {singular: 'Sekunde', plural: 'Sekunden'},
  },
  words: {
    every: 'jede/n/s',
    // Not "Werktag", which includes Saturday
    weekday: 'Tag von Montag bis Freitag',
    on: 'am',
    in: 'im',
    on_the: 'am',
    day_of_month: 'Tag des Monats',
    day_of_year: 'Tag des Jahres',
    in_week: 'in Kalenderwoche',
    in_the_week: 'in der',
    week_of_year: 'Woche des Jahres',
    at: 'um',
    at_minute: 'in Minute',
    at_second: 'in Sekunde',
    until: 'bis',
    for: 'für',
    time: 'Mal',
    times: 'Mal',
    instance: 'Vorkommen',
    week_starts_on: 'Woche beginnt am',
    with: 'mit',
    additional_date: 'zusätzlichem Datum',
    additional_dates: 'zusätzlichen Daten',
    excluding: 'ohne',
    date: 'Datum',
    dates: 'Daten',
    and: 'und',
    starting_from: 'beginnend am',
  },
  ordinal: (n: number) => {
    if (n === -1) return 'letzten';
    if (n < 0) return `${germanFromEnd[-n] ?? `${-n}.-`}letzten`;
    return `${Math.abs(n)}.`;
  },
};

const spanishFromEnd = [undefined, 'último', 'penúltimo', 'antepenúltimo'];

const es: LocaleData = {
  weekdayNames: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
  monthNames: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],
  units: {
    year: {singular: 'año', plural: 'años'},
    month: {singular: 'mes', plural: 'meses'},
    week: {singular: 'semana', plural: 'semanas'},
    day: {singular: 'día', plural: 'días'},
    hour: {singular: 'hora', plural: 'horas'},
    minute: {singular: 'minuto', plural: 'minutos'},
    second: {singular: 'segundo', plural: 'segundos'},
  },
  words: {
    every: 'cada',
    weekday: 'día de lunes a viernes',
    on: 'en',
    in: 'en',
    on_the: 'el',
    day_of_month: 'día del mes',
    day_of_year: 'día del año',
    in_week: 'en la semana',
    in_the_week: 'en la',
    week_of_year: 'semana del año',
    at: 'a las',
    at_minute: 'en el minuto',
    at_second: 'en el segundo',
    until: 'hasta',
    for: 'durante',
    time: 'vez',
    times: 'veces',
    instance: 'ocasión',
    week_starts_on: 'la semana comienza el',
    with: 'con',
    additional_date: 'fecha adicional',
    additional_dates: 'fechas adicionales',
    excluding: 'excluyendo',
    date: 'fecha',
    dates: 'fechas',
    and: 'y',
    starting_from: 'a partir de',
  },
  ordinal: (n: number) => (n > 0 ? `${n}º` : (spanishFromEnd[-n] ?? `${-n}º por el final`)),
  weekOrdinal: (n: number) => (spanishFromEnd[-n] ? `${spanishFromEnd[-n]!.slice(0, -1)}a` : `${-n}ª por el final`),
  nthWeekday: (n: number, weekday: string) =>
    n < -3 ? `${-n}º ${weekday} por el final` : `${es.ordinal!(n)} ${weekday}`,
  numberedMonth: (month: string) => `el mes ${month}`,
};

const hi: LocaleData = {
  weekdayNames: ['सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार'],
  monthNames: [
    'जनवरी',
    'फरवरी',
    'मार्च',
    'अप्रैल',
    'मई',
    'जून',
    'जुलाई',
    'अगस्त',
    'सितंबर',
    'अक्टूबर',
    'नवंबर',
    'दिसंबर',
  ],
  units: {
    year: {singular: 'साल', plural: 'साल'},
    month: {singular: 'महीना', plural: 'महीने'},
    week: {singular: 'सप्ताह', plural: 'सप्ताह'},
    day: {singular: 'दिन', plural: 'दिन'},
    hour: {singular: 'घंटा', plural: 'घंटे'},
    minute: {singular: 'मिनट', plural: 'मिनट'},
    second: {singular: 'सेकंड', plural: 'सेकंड'},
  },
  words: {
    every: 'हर',
    weekday: 'सोमवार से शुक्रवार',
    on: 'को',
    in: 'में',
    on_the: 'को',
    day_of_month: 'महीने का दिन',
    day_of_year: 'साल का दिन',
    in_week: 'सप्ताह',
    in_the_week: 'साल के',
    week_of_year: 'सप्ताह में',
    at: 'पर',
    at_minute: 'मिनट पर',
    at_second: 'सेकंड पर',
    until: 'तक',
    for: 'के लिए',
    time: 'बार',
    times: 'बार',
    instance: 'बार',
    week_starts_on: 'सप्ताह शुरू होता है',
    with: 'साथ',
    additional_date: 'अतिरिक्त तारीख',
    additional_dates: 'अतिरिक्त तारीखें',
    excluding: 'को छोड़कर',
    date: 'तारीख',
    dates: 'तारीखें',
    and: 'और',
    starting_from: 'से शुरू',
  },
  ordinal: (n: number) => {
    if (n === -1) return 'आखिरी';
    if (n > 0) return `${n}वां`;
    return `${-n}${{2: 'रा', 3: 'रा', 4: 'था', 6: 'ठा'}[-n] ?? 'वां'} अंतिम`;
  },
};

const yue: LocaleData = {
  weekdayNames: ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'],
  monthNames: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
  units: {
    year: {singular: '年', plural: '年'},
    month: {singular: '月', plural: '月'},
    week: {singular: '週', plural: '週'},
    day: {singular: '日', plural: '日'},
    hour: {singular: '小時', plural: '小時'},
    minute: {singular: '分鐘', plural: '分鐘'},
    second: {singular: '秒', plural: '秒'},
  },
  words: {
    every: '每',
    weekday: '平日',
    on: '在',
    in: '於',
    on_the: '在',
    day_of_month: '月的日子',
    day_of_year: '年的日子',
    in_week: '第',
    week_suffix: '週',
    in_the_week: '在全年',
    week_of_year: '週',
    at: '在',
    at_minute: '在第',
    at_second: '在第',
    minute_suffix: '分鐘',
    second_suffix: '秒',
    until: '直到',
    for: '共',
    time: '次',
    times: '次',
    instance: '次',
    week_starts_on: '星期開始於',
    with: '帶有',
    additional_date: '額外日期',
    additional_dates: '額外日期',
    excluding: '排除',
    date: '日期',
    dates: '日期',
    and: '和',
    starting_from: '由',
  },
  ordinal: (n: number) => (n === -1 ? '最後' : n < 0 ? `倒數第${-n}` : `第${n}`),
  weekOrdinal: (n: number) => (n === -1 ? '最後一' : `倒數第${-n}`),
  nthWeekday: (n: number, weekday: string) =>
    n === -1 ? `最後一個 ${weekday}` : n < 0 ? `倒數第${-n}個 ${weekday}` : `第${n} ${weekday}`,
  numberedMonth: (month: string) => `${month}月`,
};

const ar: LocaleData = {
  weekdayNames: ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'],
  monthNames: [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ],
  units: {
    year: {singular: 'سنة', plural: 'سنوات'},
    month: {singular: 'شهر', plural: 'أشهر'},
    week: {singular: 'أسبوع', plural: 'أسابيع'},
    day: {singular: 'يوم', plural: 'أيام'},
    hour: {singular: 'ساعة', plural: 'ساعات'},
    minute: {singular: 'دقيقة', plural: 'دقائق'},
    second: {singular: 'ثانية', plural: 'ثواني'},
  },
  words: {
    every: 'كل',
    weekday: 'يوم من الاثنين إلى الجمعة',
    on: 'في',
    in: 'في',
    on_the: 'في الـ',
    day_of_month: 'يوم من الشهر',
    day_of_year: 'يوم من السنة',
    in_week: 'في الأسبوع',
    in_the_week: 'في الأسبوع',
    week_of_year: 'من السنة',
    at: 'عند',
    at_minute: 'في الدقيقة',
    at_second: 'في الثانية',
    until: 'حتى',
    for: 'لمدة',
    time: 'مرة',
    times: 'مرات',
    instance: 'مرة',
    week_starts_on: 'يبدأ الأسبوع يوم',
    with: 'مع',
    additional_date: 'تاريخ إضافي',
    additional_dates: 'تواريخ إضافية',
    excluding: 'باستثناء',
    date: 'تاريخ',
    dates: 'تواريخ',
    and: 'و',
    starting_from: 'ابتداءً من',
  },
  ordinal: (n: number) => {
    if (n === -1) return 'الأخير';
    const abs = Math.abs(n);
    const map: Record<number, string> = {
      1: 'الأول',
      2: 'الثاني',
      3: 'الثالث',
      4: 'الرابع',
      5: 'الخامس',
      6: 'السادس',
      7: 'السابع',
      8: 'الثامن',
      9: 'التاسع',
      10: 'العاشر',
      11: 'الحادي عشر',
      12: 'الثاني عشر',
      13: 'الثالث عشر',
    };
    const position = map[abs] || abs.toString();
    if (n === -2) return 'قبل الأخير';
    return n < 0 ? `${position} من الآخر` : position;
  },
  // Counted from the end, the ordinal follows the weekday and agrees with it. Only Friday is feminine.
  nthWeekday: (n: number, weekday: string) => {
    if (n > 0) return `${ar.ordinal!(n)} ${weekday}`;
    const position = ar.ordinal!(n);
    if (weekday !== 'الجمعة') return `${weekday} ${position}`;
    return `${weekday} ${position.replace(/(ال(?!آخر)\S+|عشر)(?!\S)/g, '$1ة')}`;
  },
};

const he: LocaleData = {
  weekdayNames: ['יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'יום שבת', 'יום ראשון'],
  monthNames: [
    'ינואר',
    'פברואר',
    'מרץ',
    'אפריל',
    'מאי',
    'יוני',
    'יולי',
    'אוגוסט',
    'ספטמבר',
    'אוקטובר',
    'נובמבר',
    'דצמבר',
  ],
  units: {
    year: {singular: 'שנה', plural: 'שנים'},
    month: {singular: 'חודש', plural: 'חודשים'},
    week: {singular: 'שבוע', plural: 'שבועות'},
    day: {singular: 'יום', plural: 'ימים'},
    hour: {singular: 'שעה', plural: 'שעות'},
    minute: {singular: 'דקה', plural: 'דקות'},
    second: {singular: 'שניה', plural: 'שניות'},
  },
  words: {
    every: 'כל',
    // Not "יום חול", which is any day but Saturday
    weekday: 'יום משני עד שישי',
    on: 'ב',
    in: 'ב',
    on_the: 'ב',
    day_of_month: 'יום בחודש',
    day_of_year: 'יום בשנה',
    in_week: 'בשבוע',
    in_the_week: 'בשבוע',
    week_of_year: 'בשנה',
    at: 'בשעה',
    at_minute: 'בדקה',
    at_second: 'בשניה',
    until: 'עד',
    for: 'במשך',
    time: 'פעם',
    times: 'פעמים',
    instance: 'פעם',
    week_starts_on: 'שבוע מתחיל ב',
    with: 'עם',
    additional_date: 'תאריך נוסף',
    additional_dates: 'תאריכים נוספים',
    excluding: 'למעט',
    date: 'תאריך',
    dates: 'תאריכים',
    and: 'ו',
    starting_from: 'החל מ',
  },
  ordinal: (n: number) => {
    if (n === -1) return 'אחרון';
    const abs = Math.abs(n);
    const map: Record<number, string> = {
      1: 'ראשון',
      2: 'שני',
      3: 'שלישי',
      4: 'רביעי',
      5: 'חמישי',
      6: 'שישי',
      7: 'שביעי',
      8: 'שמיני',
      9: 'תשיעי',
      10: 'עשירי',
      11: 'אחד עשר',
      12: 'שנים עשר',
      13: 'שלושה עשר',
    };
    const position = map[abs] || abs.toString();
    if (n === -2) return 'לפני אחרון';
    return n < 0 ? `${position} מהסוף` : position;
  },
  weekOrdinal: (n: number) => {
    if (n === -2) return 'לפני האחרון';
    return n < -13 ? `ה-${-n} מהסוף` : `ה${he.ordinal!(n)}`;
  },
  // Counted from the end, the ordinal follows the weekday
  nthWeekday: (n: number, weekday: string) =>
    n > 0 ? `${he.ordinal!(n)} ${weekday}` : `${weekday} ${he.weekOrdinal!(n)}`,
};

const zh: LocaleData = {
  weekdayNames: ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'],
  monthNames: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
  units: {
    year: {singular: '年', plural: '年'},
    month: {singular: '月', plural: '月'},
    week: {singular: '周', plural: '周'},
    day: {singular: '日', plural: '日'},
    hour: {singular: '小时', plural: '小时'},
    minute: {singular: '分钟', plural: '分钟'},
    second: {singular: '秒', plural: '秒'},
  },
  words: {
    every: '每',
    weekday: '工作日',
    on: '在',
    in: '在',
    on_the: '在',
    day_of_month: '月的日子',
    day_of_year: '年的日子',
    in_week: '第',
    week_suffix: '周',
    in_the_week: '在全年',
    week_of_year: '周',
    at: '在',
    at_minute: '在第',
    at_second: '在第',
    minute_suffix: '分钟',
    second_suffix: '秒',
    until: '直到',
    for: '共',
    time: '次',
    times: '次',
    instance: '次',
    week_starts_on: '星期开始于',
    with: '带有',
    additional_date: '额外日期',
    additional_dates: '额外日期',
    excluding: '排除',
    date: '日期',
    dates: '日期',
    and: '和',
    starting_from: '从',
  },
  ordinal: (n: number) => (n === -1 ? '最后' : n < 0 ? `倒数第${-n}` : `第${n}`),
  weekOrdinal: (n: number) => (n === -1 ? '最后一' : `倒数第${-n}`),
  nthWeekday: (n: number, weekday: string) =>
    n === -1 ? `最后一个 ${weekday}` : n < 0 ? `倒数第${-n}个 ${weekday}` : `第${n} ${weekday}`,
  numberedMonth: (month: string) => `${month}月`,
};

const fr: LocaleData = {
  weekdayNames: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
  monthNames: [
    'janvier',
    'février',
    'mars',
    'avril',
    'mai',
    'juin',
    'juillet',
    'août',
    'septembre',
    'octobre',
    'novembre',
    'décembre',
  ],
  units: {
    year: {singular: 'année', plural: 'ans'},
    month: {singular: 'mois', plural: 'mois'},
    week: {singular: 'semaine', plural: 'semaines'},
    day: {singular: 'jour', plural: 'jours'},
    hour: {singular: 'heure', plural: 'heures'},
    minute: {singular: 'minute', plural: 'minutes'},
    second: {singular: 'seconde', plural: 'secondes'},
  },
  words: {
    every: 'chaque',
    weekday: 'jour de semaine',
    on: 'le',
    in: 'dans',
    on_the: 'le',
    day_of_month: 'jour du mois',
    day_of_year: "jour de l'année",
    in_week: 'dans la semaine',
    in_the_week: 'dans la',
    week_of_year: "semaine de l'année",
    at: 'à',
    at_minute: 'à la minute',
    at_second: 'à la seconde',
    until: "jusqu'au",
    for: 'pendant',
    time: 'fois',
    times: 'fois',
    instance: 'occurrence',
    week_starts_on: 'la semaine commence le',
    with: 'avec',
    additional_date: 'date supplémentaire',
    additional_dates: 'dates supplémentaires',
    excluding: 'en excluant',
    date: 'date',
    dates: 'dates',
    and: 'et',
    starting_from: 'à partir du',
  },
  ordinal: (n: number) => {
    const abs = Math.abs(n);
    if (n === -1) return 'dernier';
    if (n === -2) return 'avant-dernier';
    if (n < 0) return `${abs}e avant la fin`;
    if (abs === 1) return '1er';
    return `${abs}e`;
  },
  weekOrdinal: (n: number) => (n > -3 ? fr.ordinal!(n).replace('dernier', 'dernière') : fr.ordinal!(n)),
  nthWeekday: (n: number, weekday: string) =>
    n < -2 ? `${-n}e ${weekday} avant la fin` : `${fr.ordinal!(n)} ${weekday}`,
  numberedMonth: (month: string) => `le mois ${month}`,
  contractions: [
    ['dans la avant-', "dans l'avant-"],
    ['le avant-', "l'avant-"],
  ],
};

const ALL_LOCALES: Record<string, LocaleData> = {en, de, es, hi, yue, ar, he, zh, fr};
const env = typeof process !== 'undefined' && process.env ? process.env.TOTEXT_LANGS : undefined;
const active = env
  ? env
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : Object.keys(ALL_LOCALES);
const LOCALES: Record<string, LocaleData> = {};
for (const l of active) {
  if (ALL_LOCALES[l]) LOCALES[l] = ALL_LOCALES[l];
}
const workweekWeekdays = allowedWeekdays.slice(0, 5);
const byDayTokenRegex = new RegExp(`^([+-]?\\d+)?(${allowedWeekdays.join('|')})$`);
const weekdayIndexByToken = Object.fromEntries(allowedWeekdays.map((weekday, idx) => [weekday, idx])) as Record<
  Weekday,
  number
>;

function defaultOrdinal(n: number): string {
  const abs = Math.abs(n);
  const suffix =
    abs % 10 === 1 && abs % 100 !== 11
      ? 'st'
      : abs % 10 === 2 && abs % 100 !== 12
        ? 'nd'
        : abs % 10 === 3 && abs % 100 !== 13
          ? 'rd'
          : 'th';
  return n === -1 ? 'last' : n < 0 ? `${abs}${suffix} to last` : `${abs}${suffix}`;
}

function ordinal(n: number, locale: LocaleData): string {
  return locale.ordinal ? locale.ordinal(n) : defaultOrdinal(n);
}

function nthWeekday(n: number, weekday: string, locale: LocaleData): string {
  return locale.nthWeekday ? locale.nthWeekday(n, weekday) : `${ordinal(n, locale)} ${weekday}`;
}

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

/** `digits` is the least number of units to write: 2 also writes a zero minute, 3 also a zero second. */
function formatTime(
  _zdt: TemporalZonedDateTime,
  locale: string,
  hour: number,
  minute: number,
  second: number,
  digits = 1,
): string {
  // Format via Intl directly (not Temporal's toLocaleString, whose option
  // handling differs between implementations) so output is identical
  // whether the native Temporal or the polyfill is active.
  const options: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    timeZone: 'UTC',
  };

  if (second || digits > 2) options.second = '2-digit';
  if (second || minute || digits > 1) options.minute = '2-digit';

  const sample = new Date(Date.UTC(2000, 0, 1, hour, minute, second));

  try {
    return new Intl.DateTimeFormat(locale, options).format(sample);
  } catch {
    return new Intl.DateTimeFormat('en', options).format(sample);
  }
}

function weekdayTokenFromZdt(zdt: TemporalZonedDateTime): string {
  return allowedWeekdays[zdt.dayOfWeek - 1]!;
}

function tzAbbreviation(zdt: TemporalZonedDateTime, locale: string): string {
  const options: Intl.DateTimeFormatOptions = {
    timeZone: zdt.timeZoneId,
    timeZoneName: 'short',
    hour: 'numeric',
  };

  let formatter;
  try {
    formatter = new Intl.DateTimeFormat(locale, options);
  } catch {
    formatter = Intl.DateTimeFormat('en', options);
  }

  const parts = formatter.formatToParts(new Date(zdt.epochMilliseconds));
  const tzPart = parts.find((p) => p.type === 'timeZoneName');
  return tzPart?.value || zdt.timeZoneId;
}

function formatLocalizedDate(zdt: TemporalZonedDateTime, timeZone: string, locale: string): string {
  // Format via Intl directly (not Temporal's toLocaleString) so output is
  // identical whether the native Temporal or the polyfill is active.
  const options: Intl.DateTimeFormatOptions = {dateStyle: 'long', timeZone};
  const sample = new Date(zdt.epochMilliseconds);
  try {
    return new Intl.DateTimeFormat(locale, options).format(sample);
  } catch {
    return new Intl.DateTimeFormat('en', options).format(sample);
  }
}

/** Whether the months of an RSCALE calendar are those of `monthNames`. */
function hasGregorianMonths(rscale: string | undefined): boolean {
  return !rscale || ['GREGORIAN', 'GREGORY', 'ISO8601'].includes(rscale.toUpperCase());
}

/**
 * Months of other calendars and leap months such as "5L" have no name here, so their number is
 * written. The month can also be a code, such as "M05L".
 */
function formatMonth(month: string | number, rscale: string | undefined, locale: LocaleData): string {
  const number = `${month}`.replace(/^M0?/i, '');
  const name = hasGregorianMonths(rscale) ? locale.monthNames[Number(number) - 1] : undefined;
  return name ?? locale.numberedMonth?.(number) ?? `${locale.units.month.singular} ${number}`;
}

export interface ToTextOptions {
  /** Add the date of DTSTART. */
  includeDtstart?: boolean;
  /** Leave out the time zone abbreviation after times. */
  excludeTzAbbreviation?: boolean;
  /**
   * Write everything that toString() does, so that the text identifies the rule: DTSTART with
   * its time and the time zone identifier (instead of an abbreviation), the time of UNTIL, and
   * each additional and excluded date.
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
  const time = formatTime(value, locale, local.hour, local.minute, local.second);
  const isDefaultOffset = local.toPlainDateTime().toZonedDateTime(timeZone).equals(local);
  return `${date} ${data.words.at} ${time}${isDefaultOffset ? '' : ` ${local.offset}`}`;
}

export function toText(input: RRuleTemporal | string, locale?: string, options: ToTextOptions = {}): string {
  const rule = typeof input === 'string' ? new RRuleTemporal({rruleString: input}) : input;
  const opts = rule.options();
  const resolvedLocale = locale ?? Intl.DateTimeFormat().resolvedOptions().locale;
  const lang = resolvedLocale.split('-')[0];
  const data = LOCALES[lang!] || en;
  const dateLocale = LOCALES[lang!] ? resolvedLocale : 'en';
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
        (secondsInTime ?? [0]).map((s) => formatTime(opts.dtstart, dateLocale, h, m, s, timeDigits)),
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
