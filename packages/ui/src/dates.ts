// Calendar dates for Calendar, MonthCalendar and the date pickers. A date is
// an ISO string, `2026-12-10`, and a month is `2026-12`: the same values a
// native `<input type="date">` and `<input type="month">` hold, with no time
// and no time zone, so a date never moves a day when it crosses a boundary.
// Inside, a date is a whole number of days since 1970-01-01 and a month a
// whole number of months since year 0, so stepping and comparing is integer
// arithmetic. Names and the first day of the week come from `Intl`. See
// decision 0015.

/** A calendar date as an ISO string: `"2026-12-10"`. */
export type IsoDate = string;

/** A calendar month as an ISO string: `"2026-12"`. */
export type IsoMonth = string;

/** Two dates, `start` on or before `end`. Both days are included. */
export interface DateRange {
  start: IsoDate;
  end: IsoDate;
}

/** A day of the week, as `Date.prototype.getDay` counts: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const weekdays = [
  0, 1, 2, 3, 4, 5, 6,
] as const satisfies ReadonlyArray<Weekday>;

/** A count of days from a Sunday, as the weekday it lands on. */
export function toWeekday(days: number): Weekday {
  return weekdays[((days % 7) + 7) % 7] ?? 0;
}

/** Today in the person's own time zone, as an ISO date. */
export function today(): IsoDate {
  const now = new Date();
  return isoOfDay(dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate()));
}

// Days -----------------------------------------------------------------------

/** Days since 1970-01-01. */
export type Day = number;
/** Months since January of year 0: `year * 12 + month - 1`. */
export type Month = number;

export interface Parts {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

export const isLeapYear = (year: number) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

// Howard Hinnant's days_from_civil and civil_from_days, exact for every date
// in the proleptic Gregorian calendar.
export function dayOf(year: number, month: number, day: number): Day {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy =
    Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146_097 + doe - 719_468;
}

export function partsOf(day: Day): Parts {
  const z = day + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor(
    (doe -
      Math.floor(doe / 1460) +
      Math.floor(doe / 36_524) -
      Math.floor(doe / 146_096)) /
      365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (m <= 2 ? 1 : 0), month: m, day: d };
}

/** 1970-01-01 was a Thursday. */
export const weekdayOf = (day: Day): Weekday => toWeekday(day + 4);

export const monthOf = (day: Day): Month => {
  const { year, month } = partsOf(day);
  return year * 12 + month - 1;
};

export const yearOf = (month: Month) => Math.floor(month / 12);

/** The month's number in its year, 1 to 12. */
export const monthNumber = (month: Month) => month - yearOf(month) * 12 + 1;

export const firstDayOf = (month: Month): Day =>
  dayOf(yearOf(month), monthNumber(month), 1);

export const lastDayOf = (month: Month): Day =>
  dayOf(
    yearOf(month),
    monthNumber(month),
    daysInMonth(yearOf(month), monthNumber(month)),
  );

/** The same day of the month `count` months on, or the month's last day. */
export function addMonths(day: Day, count: number): Day {
  const parts = partsOf(day);
  const target = parts.year * 12 + parts.month - 1 + count;
  const year = yearOf(target);
  const month = monthNumber(target);
  return dayOf(year, month, Math.min(parts.day, daysInMonth(year, month)));
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

// ISO strings ----------------------------------------------------------------

const pad = (value: number, width: number) =>
  String(Math.abs(value)).padStart(width, "0");

const dateFormat = /^(\d{4})-(\d{2})-(\d{2})$/;
const monthFormat = /^(\d{4})-(\d{2})(?:-\d{2})?$/;

/** The day an ISO date names, or null for anything that is not one. */
export function parseDay(text: string | null | undefined): Day | null {
  const match = text == null ? null : dateFormat.exec(text);
  if (!match) {
    return null;
  }
  const [year, month, day] = match.slice(1).map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return dayOf(year, month, day);
}

/** The month an ISO month names, or null. A full date names its month. */
export function parseMonth(text: string | null | undefined): Month | null {
  const match = text == null ? null : monthFormat.exec(text);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  return month < 1 || month > 12 ? null : year * 12 + month - 1;
}

export function isoOfDay(day: Day): IsoDate {
  const { year, month, day: date } = partsOf(day);
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(date, 2)}`;
}

export const isoOfMonth = (month: Month): IsoMonth =>
  `${pad(yearOf(month), 4)}-${pad(monthNumber(month), 2)}`;

// Locale ---------------------------------------------------------------------

// Regions whose week starts on Sunday or Saturday, from CLDR's weekData, for
// browsers without Intl.Locale's week info. Every other region starts Monday.
const sundayRegions = new Set(
  "AG AS BD BR BS BT BW BZ CA CN CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW".split(
    " ",
  ),
);
const saturdayRegions = new Set(
  "AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY".split(" "),
);

interface WeekInfo {
  /** 1 is Monday, 7 is Sunday. */
  firstDay: number;
}
type LocaleWithWeek = Intl.Locale & {
  getWeekInfo?: () => WeekInfo;
  weekInfo?: WeekInfo;
};

/**
 * The first day of the week where `locale` is used, 0 for Sunday to 6 for
 * Saturday. A tag that is not valid gives Monday.
 */
export function weekStartOf(locale: string): Weekday {
  try {
    const info = new Intl.Locale(locale) as LocaleWithWeek;
    const week = info.getWeekInfo?.() ?? info.weekInfo;
    if (week) {
      return toWeekday(week.firstDay);
    }
    const region = info.maximize().region ?? "";
    if (sundayRegions.has(region)) {
      return 0;
    }
    if (saturdayRegions.has(region)) {
      return 6;
    }
  } catch {
    // An invalid tag falls back to Monday, the most common start.
  }
  return 1;
}

/** Names and formats for dates in one locale. */
export interface DateFormatting {
  locale: string;
  weekStart: Weekday;
  /** "December 2026" */
  monthYear: (month: Month) => string;
  /** "Dec", or "December" when long. */
  monthName: (month: Month, width: "short" | "long") => string;
  /** "2026", in the locale's digits. */
  year: (year: number) => string;
  /** "Thu", or "Thursday" when long. */
  weekday: (weekday: Weekday, width: "short" | "long") => string;
  /** "10", in the locale's digits. */
  dayNumber: (day: Day) => string;
  /** "Thursday, December 10, 2026" */
  fullDate: (day: Day) => string;
  /** "Dec 10, 2026" */
  date: (day: Day) => string;
  /** "Dec 10", for a date in the year being read. */
  monthDay: (day: Day) => string;
  /**
   * A distance in days from today, in the locale's words with a capital:
   * "Today", "Tomorrow", "In 3 days", "Yesterday", "3 days ago".
   */
  relativeDays: (days: number) => string;
  /** "Dec 4 – 10, 2026" */
  range: (start: Day, end: Day) => string;
}

// A date in UTC with the day's fields, for formatters that are told UTC.
const utc = (day: Day) => new Date(day * 86_400_000);
const utcOfMonth = (month: Month) => utc(firstDayOf(month));

const cache = new Map<string, DateFormatting>();

/** Formatting for `locale`, or for the runtime's own locale. */
export function dateFormatting(locale?: string): DateFormatting {
  const resolved = locale ?? new Intl.DateTimeFormat().resolvedOptions().locale;
  const cached = cache.get(resolved);
  if (cached) {
    return cached;
  }
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(resolved, { ...options, timeZone: "UTC" });
  const monthYear = format({ month: "long", year: "numeric" });
  const monthShort = format({ month: "short" });
  const monthLong = format({ month: "long" });
  const year = format({ year: "numeric" });
  const weekdayShort = format({ weekday: "short" });
  const weekdayLong = format({ weekday: "long" });
  const dayNumber = format({ day: "numeric" });
  const fullDate = format({
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const medium = format({ month: "short", day: "numeric", year: "numeric" });
  const monthDay = format({ month: "short", day: "numeric" });
  const relative = new Intl.RelativeTimeFormat(resolved, { numeric: "auto" });
  // 1970-01-04 was a Sunday, day 3.
  const sunday = 3;
  const formatting: DateFormatting = {
    locale: resolved,
    weekStart: weekStartOf(resolved),
    monthYear: (month) => monthYear.format(utcOfMonth(month)),
    monthName: (month, width) =>
      (width === "long" ? monthLong : monthShort).format(utcOfMonth(month)),
    year: (value) => year.format(utc(dayOf(value, 1, 1))),
    weekday: (weekday, width) =>
      (width === "long" ? weekdayLong : weekdayShort).format(
        utc(sunday + weekday),
      ),
    dayNumber: (day) => dayNumber.format(utc(day)),
    fullDate: (day) => fullDate.format(utc(day)),
    date: (day) => medium.format(utc(day)),
    monthDay: (day) => monthDay.format(utc(day)),
    relativeDays: (days) => {
      const words = relative.format(days, "day");
      return words.charAt(0).toLocaleUpperCase(resolved) + words.slice(1);
    },
    // ICU builds differ in the spaces around a range's dash: Node writes
    // thin spaces, browsers plain ones. Plain spaces everywhere keep a page
    // rendered on a server the same once it runs in the browser.
    range: (start, end) =>
      start === end
        ? medium.format(utc(start))
        : medium
            .formatRange(utc(start), utc(end))
            .replaceAll(/[\u2009\u202F]/g, " "),
  };
  cache.set(resolved, formatting);
  return formatting;
}

// Instants -------------------------------------------------------------------
// Everything above is a calendar date, with no time. A comment, a message or
// an edit happens at an instant instead: an ISO string with its offset,
// `2026-12-10T14:32:00Z`, which names one moment everywhere and is read in
// the person's own time zone. How long ago it was is counted in elapsed
// time, so it reads the same in every zone; only its date and clock time
// depend on one.

/** An instant as an ISO string with its offset: `"2026-12-10T14:32:00Z"`. */
export type IsoInstant = string;

const instantFormat =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/i;

/**
 * Milliseconds since 1970-01-01T00:00Z, or null for anything that is not
 * an ISO instant with an offset. One without an offset would be read in
 * whatever zone the code runs in, so it is no value.
 */
export function parseInstant(text: string | null | undefined): number | null {
  if (text == null || !instantFormat.test(text)) {
    return null;
  }
  const time = Date.parse(text);
  return Number.isNaN(time) ? null : time;
}

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

/** Names for instants in one locale, and in one time zone or the person's. */
export interface InstantFormatting {
  /**
   * How long before `now` an instant was, in short words with a capital:
   * "Now" under a minute, "5m ago", "2h ago", "3d ago" under a week. Null
   * from a week on, and for an instant more than a minute after `now`,
   * where the date says more.
   */
  elapsed: (then: number, now: number) => string | null;
  /** "Dec 10", or "Dec 10, 2025" when it is not in the year of `now`. */
  date: (then: number, now: number | null) => string;
  /** "Thursday, December 10, 2026 at 2:32 PM" */
  full: (then: number) => string;
}

const instantCache = new Map<string, InstantFormatting>();

/**
 * Formatting for instants in `locale`, or the runtime's own, and in
 * `timeZone`, or the person's own. A page rendered on a server passes
 * `"UTC"` until it runs in the browser, so both render the same.
 */
export function instantFormatting(
  locale?: string,
  timeZone?: string,
): InstantFormatting {
  const resolved = locale ?? new Intl.DateTimeFormat().resolvedOptions().locale;
  const key = `${resolved} ${timeZone ?? ""}`;
  const cached = instantCache.get(key);
  if (cached) {
    return cached;
  }
  const zone = timeZone === undefined ? {} : { timeZone };
  const year = new Intl.DateTimeFormat(resolved, { year: "numeric", ...zone });
  const monthDay = new Intl.DateTimeFormat(resolved, {
    month: "short",
    day: "numeric",
    ...zone,
  });
  const medium = new Intl.DateTimeFormat(resolved, {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...zone,
  });
  const full = new Intl.DateTimeFormat(resolved, {
    dateStyle: "full",
    timeStyle: "short",
    ...zone,
  });
  const narrow = new Intl.RelativeTimeFormat(resolved, {
    style: "narrow",
    numeric: "always",
  });
  const words = new Intl.RelativeTimeFormat(resolved, { numeric: "auto" });
  const capital = (text: string) =>
    text.charAt(0).toLocaleUpperCase(resolved) + text.slice(1);
  const formatting: InstantFormatting = {
    elapsed: (then, now) => {
      const past = now - then;
      if (past < -minute || past >= 7 * day) {
        return null;
      }
      if (past < minute) {
        return capital(words.format(0, "second"));
      }
      if (past < hour) {
        return narrow.format(-Math.floor(past / minute), "minute");
      }
      if (past < day) {
        return narrow.format(-Math.floor(past / hour), "hour");
      }
      return narrow.format(-Math.floor(past / day), "day");
    },
    date: (then, now) =>
      now !== null && year.format(then) === year.format(now)
        ? monthDay.format(then)
        : medium.format(then),
    // ICU builds differ in the space before AM and PM, as in a range.
    full: (then) => full.format(then).replaceAll(/[\u2009\u202F]/g, " "),
  };
  instantCache.set(key, formatting);
  return formatting;
}
