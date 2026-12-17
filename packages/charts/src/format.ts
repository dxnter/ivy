// The one place a chart turns a number or a date into text: axis ticks,
// readouts, legends, summaries and data tables all go through a Formatter, so
// a value reads the same wherever it appears. Kept free of React so server
// code and tests can import it.
//
// The factories are marked free of side effects and build their `Intl`
// object on first use, so a bundle drops the shared formatters it never
// calls, and a page builds only the ones it writes a value with.

/** Writes a value for a reader: an axis tick, a readout, a table cell. */
export type Formatter = (value: number) => string;

/** Writes an instant: epoch milliseconds, an ISO string or a Date. */
export type DateFormatter = (value: number | string | Date) => string;

// U+2212, which lines up with the plus sign in tabular figures where the
// hyphen-minus Intl writes does not.
const minus = "−";

const numberFormats = new Map<string, Formatter>();
const dateFormats = new Map<string, DateFormatter>();

/**
 * A Formatter from `Intl.NumberFormat` options, in the reader's locale
 * unless `locale` is given. Negative values take a true minus sign, negative
 * zero reads as zero, and a value that is not finite reads as a dash. The
 * same options and locale give back the same function.
 */
/* @__NO_SIDE_EFFECTS__ */
export function numberFormat(
  options: Intl.NumberFormatOptions = {},
  locale?: string,
): Formatter {
  const key = JSON.stringify([locale ?? null, options]);
  let formatter = numberFormats.get(key);
  if (formatter === undefined) {
    let format: Intl.NumberFormat | undefined;
    formatter = (value) => {
      if (!Number.isFinite(value)) {
        return "–";
      }
      format ??= new Intl.NumberFormat(locale, options);
      return format.format(value === 0 ? 0 : value).replace("-", minus);
    };
    numberFormats.set(key, formatter);
  }
  return formatter;
}

const numberOptions: Intl.NumberFormatOptions = { maximumFractionDigits: 2 };
const percentOptions: Intl.NumberFormatOptions = {
  style: "percent",
  maximumFractionDigits: 0,
};

/** `formatNumber` in a locale, or the reader's: what a chart's `locale` sets. */
/* @__NO_SIDE_EFFECTS__ */
export function numberIn(locale?: string): Formatter {
  return numberFormat(numberOptions, locale);
}

/** `formatPercent` in a locale, or the reader's. */
/* @__NO_SIDE_EFFECTS__ */
export function percentIn(locale?: string): Formatter {
  return numberFormat(percentOptions, locale);
}

/**
 * Grouped thousands: 12,480. What a chart writes values with when its
 * `format` is optional and left out. DivergingBarChart writes it signed, and
 * Meter writes a percentage of its whole instead.
 */
export const formatNumber: Formatter = /* @__PURE__ */ numberIn();

/** Short forms for large numbers on tight axes: 12K, 1.4M. */
export const formatCompact: Formatter = /* @__PURE__ */ numberFormat({
  notation: "compact",
  maximumFractionDigits: 1,
});

/** A fraction as a whole percentage: 0.42 reads 42%. */
export const formatPercent: Formatter = /* @__PURE__ */ percentIn();

/**
 * The same formatter with the sign always written, for a change: +12, −4.
 * Zero stays bare, since it went neither way.
 */
/* @__NO_SIDE_EFFECTS__ */
export function signed(format: Formatter): Formatter {
  return (value) => {
    if (!Number.isFinite(value)) {
      return "–";
    }
    const zero = format(0);
    if (format(Math.abs(value)) === zero) {
      return zero;
    }
    return value > 0 ? `+${format(value)}` : format(value);
  };
}

/**
 * A DateFormatter from `Intl.DateTimeFormat` options, in the reader's
 * locale and time zone unless `locale`, or a `timeZone` among the options,
 * is given. An invalid instant reads as a dash. The same options and locale
 * give back the same function.
 */
/* @__NO_SIDE_EFFECTS__ */
export function dateFormat(
  options: Intl.DateTimeFormatOptions,
  locale?: string,
): DateFormatter {
  const key = JSON.stringify([locale ?? null, options]);
  let formatter = dateFormats.get(key);
  if (formatter === undefined) {
    let format: Intl.DateTimeFormat | undefined;
    formatter = (value) => {
      const instant = value instanceof Date ? value : new Date(value);
      if (!Number.isFinite(instant.getTime())) {
        return "–";
      }
      format ??= new Intl.DateTimeFormat(locale, options);
      return format.format(instant);
    };
    dateFormats.set(key, formatter);
  }
  return formatter;
}

const dayOptions: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
};
const clockOptions: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};
// Written out rather than spread from the two above: a bundler cannot
// prove a spread free of side effects, and would keep it.
const momentOptions: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

/** A chart's day, clock and moment formatters. */
export interface TimeFormats {
  day: DateFormatter;
  clock: DateFormatter;
  moment: DateFormatter;
}

/**
 * `formatDay`, `formatClock` and `formatMoment` in a locale and a time
 * zone, or the reader's: what a chart's `locale` and `timeZone` set.
 */
/* @__NO_SIDE_EFFECTS__ */
export function timesIn(locale?: string, timeZone?: string): TimeFormats {
  const zone = timeZone === undefined ? {} : { timeZone };
  return {
    day: dateFormat({ ...dayOptions, ...zone }, locale),
    clock: dateFormat({ ...clockOptions, ...zone }, locale),
    moment: dateFormat({ ...momentOptions, ...zone }, locale),
  };
}

/** A day: Mar 4. */
export const formatDay: DateFormatter = /* @__PURE__ */ dateFormat(dayOptions);

/** A time of day: 9:05 PM. */
export const formatClock: DateFormatter =
  /* @__PURE__ */ dateFormat(clockOptions);

/** A day and a time: Mar 4, 9:05 PM. */
export const formatMoment: DateFormatter =
  /* @__PURE__ */ dateFormat(momentOptions);
