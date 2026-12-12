// The one place a chart turns a number or a date into text: axis ticks,
// readouts, legends, summaries and data tables all go through a Formatter, so
// a value reads the same wherever it appears. Kept free of React so server
// code and tests can import it.

/** Writes a value for a reader: an axis tick, a readout, a table cell. */
export type Formatter = (value: number) => string;

/** Writes an instant: epoch milliseconds, an ISO string or a Date. */
export type DateFormatter = (value: number | string | Date) => string;

// U+2212, which lines up with the plus sign in tabular figures where the
// hyphen-minus Intl writes does not.
const minus = "−";

const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function cached<F>(cache: Map<string, F>, key: string, create: () => F): F {
  let format = cache.get(key);
  if (format === undefined) {
    format = create();
    cache.set(key, format);
  }
  return format;
}

/**
 * A Formatter from `Intl.NumberFormat` options, in the reader's locale
 * unless `locale` is given. Negative values take a true minus sign, negative
 * zero reads as zero, and a value that is not finite reads as a dash.
 */
export function numberFormat(
  options: Intl.NumberFormatOptions = {},
  locale?: string,
): Formatter {
  const format = cached(
    numberFormats,
    JSON.stringify([locale ?? null, options]),
    () => new Intl.NumberFormat(locale, options),
  );
  return (value) =>
    Number.isFinite(value)
      ? format.format(value === 0 ? 0 : value).replace("-", minus)
      : "–";
}

/**
 * Grouped thousands: 12,480. What a chart writes values with when its
 * `format` is optional and left out. DivergingBarChart writes it signed, and
 * Meter writes a percentage of its whole instead.
 */
export const formatNumber: Formatter = numberFormat({
  maximumFractionDigits: 2,
});

/** Short forms for large numbers on tight axes: 12K, 1.4M. */
export const formatCompact: Formatter = numberFormat({
  notation: "compact",
  maximumFractionDigits: 1,
});

/** A fraction as a whole percentage: 0.42 reads 42%. */
export const formatPercent: Formatter = numberFormat({
  style: "percent",
  maximumFractionDigits: 0,
});

/**
 * The same formatter with the sign always written, for a change: +12, −4.
 * Zero stays bare, since it went neither way.
 */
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
 * locale unless `locale` is given. An invalid instant reads as a dash.
 */
export function dateFormat(
  options: Intl.DateTimeFormatOptions,
  locale?: string,
): DateFormatter {
  const format = cached(
    dateFormats,
    JSON.stringify([locale ?? null, options]),
    () => new Intl.DateTimeFormat(locale, options),
  );
  return (value) => {
    const instant = value instanceof Date ? value : new Date(value);
    return Number.isFinite(instant.getTime()) ? format.format(instant) : "–";
  };
}

/** A day: Mar 4. */
export const formatDay: DateFormatter = dateFormat({
  month: "short",
  day: "numeric",
});

/** A time of day: 9:05 PM. */
export const formatClock: DateFormatter = dateFormat({
  hour: "numeric",
  minute: "2-digit",
});

/** A day and a time: Mar 4, 9:05 PM. */
export const formatMoment: DateFormatter = dateFormat({
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
