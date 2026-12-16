// A chart's value axis: where its one scale starts and ends and the round
// values it marks. Every chart that draws a value axis takes its ticks from
// here, so axes across a page step the same way.

export interface Scale {
  readonly minimum: number;
  readonly maximum: number;
  readonly ticks: ReadonlyArray<number>;
  readonly log: boolean;
}

// Arithmetic on round steps leaves float residue (0.1 * 3 is
// 0.30000000000000004).
const tidy = (value: number) => Number(value.toPrecision(12));

/**
 * Round ticks for a linear scale: multiples of 1, 2 or 5 of a power of ten,
 * in at most `intervals` steps, the first at or below `low` and the last at
 * or above `high`. Five intervals at most keep a chart's guides readable at
 * a quarter of a desktop's width.
 *
 * `unit` is the size the ticks are round in, where readings are written in
 * a unit other than the one they are stored in: bytes written as GiB take
 * `1024 ** 3`, so the ticks fall on 1, 2, 3 GiB rather than on round
 * numbers of bytes. Defaults to 1. The optional minimum tick step is in
 * the original units. Set it to 1 for integer counts.
 */
export function roundScale(
  low: number,
  high: number,
  intervals = 5,
  unit = 1,
  minTickStep = 0,
): Scale {
  if (!(minTickStep >= 0 && Number.isFinite(minTickStep))) {
    return roundScale(low, high, intervals, unit);
  }
  if (!Number.isFinite(low) || !Number.isFinite(high)) {
    return roundScale(0, 1, 5, unit, minTickStep);
  }
  if (!Number.isSafeInteger(intervals) || intervals < 1 || intervals > 1000) {
    return roundScale(low, high, 5, unit, minTickStep);
  }
  if (
    unit !== 1 &&
    unit > 0 &&
    Number.isFinite(unit) &&
    Number.isFinite(low / unit) &&
    Number.isFinite(high / unit)
  ) {
    const inUnits = roundScale(
      low / unit,
      high / unit,
      intervals,
      1,
      minTickStep / unit,
    );
    const ticks = inUnits.ticks.map((tick) => tidy(tick * unit));
    const minimum = ticks[0] ?? 0;
    const maximum = ticks.at(-1) ?? 0;
    if (
      ticks.every(Number.isFinite) &&
      minimum < maximum &&
      minimum <= Math.min(low, high) &&
      maximum >= Math.max(low, high)
    ) {
      return { minimum, maximum, ticks, log: false };
    }
  }
  // At large magnitudes adding a fixed epsilon leaves the endpoint unchanged.
  const pad = Math.max(1e-9, Math.abs(low) * 1e-9);
  const from = low === high && low > 0 ? low - pad : Math.min(low, high);
  const to = low === high && low <= 0 ? high + pad : Math.max(low, high);
  let decade = Math.floor(
    Math.log10(Math.max(minTickStep, (to - from) / intervals)),
  );
  for (let attempt = 0; attempt < 6 && Number.isFinite(decade); attempt++) {
    for (const multiple of [1, 2, 5]) {
      const step = tidy(multiple * 10 ** decade);
      if (step < minTickStep) {
        continue;
      }
      const first = Math.floor(tidy(from / step));
      const last = Math.ceil(tidy(to / step));
      if (last > first && last - first <= intervals) {
        const ticks = Array.from({ length: last - first + 1 }, (_, i) =>
          tidy((first + i) * step),
        );
        if (!ticks.every(Number.isFinite) || ticks[0] === ticks.at(-1)) {
          continue;
        }
        return {
          minimum: ticks[0] ?? from,
          maximum: ticks.at(-1) ?? to,
          ticks,
          log: false,
        };
      }
    }
    decade += 1;
  }
  return { minimum: from, maximum: to, ticks: [from, to], log: false };
}

/**
 * The linear scale for a set of readings. Starts at zero unless every
 * reading is negative, so bars and areas keep their true proportions; a
 * chart with no readings gets zero to one.
 */
export function scaleFor(
  values: ReadonlyArray<number | null | undefined>,
  {
    zero = true,
    intervals = 5,
    minTickStep,
  }: {
    zero?: boolean;
    intervals?: number;
    minTickStep?: number | undefined;
  } = {},
): Scale {
  const finite = values.filter(
    (value): value is number =>
      typeof value === "number" && Number.isFinite(value),
  );
  if (!finite.length) {
    return roundScale(0, 1, intervals, 1, minTickStep);
  }
  let low = Math.min(...finite);
  let high = Math.max(...finite);
  if (zero) {
    low = Math.min(0, low);
    high = Math.max(0, high);
  }
  if (low === high) {
    high = low + 1;
  }
  return roundScale(low, high, intervals, 1, minTickStep);
}

/**
 * Round values to mark a logarithmic scale with: 1, 2 and 5 of each
 * decade, or the decades alone where those crowd it.
 */
export function logTicks([low, high]: readonly [
  number,
  number,
]): Array<number> {
  if (!(low > 0 && high >= low && Number.isFinite(high))) {
    return [];
  }
  const all: Array<number> = [];
  for (
    let decade = Math.floor(Math.log10(low));
    decade <= Math.ceil(Math.log10(high));
    decade += 1
  ) {
    for (const step of [1, 2, 5]) {
      const tick = Number((step * 10 ** decade).toPrecision(1));
      if (tick >= low && tick <= high) {
        all.push(tick);
      }
    }
  }
  return all.length > 5
    ? all.filter((tick) => Number.isInteger(Math.log10(tick)))
    : all;
}

/**
 * A logarithmic scale from decade to decade around `low` and `high`, both
 * above zero: for readings orders of magnitude apart, such as milliseconds
 * beside seconds.
 */
export function logScale(low: number, high: number): Scale {
  if (!(low > 0 && high > 0 && Number.isFinite(low) && Number.isFinite(high))) {
    return logScale(1, 10);
  }
  if (low > high) {
    return logScale(high, low);
  }
  const minimum = Math.max(
    Number.MIN_VALUE,
    tidy(10 ** Math.floor(Math.log10(low) + 1e-9)),
  );
  const maximum = Math.max(
    tidy(10 ** Math.ceil(Math.log10(high) - 1e-9)),
    minimum * 10,
  );
  const end = Math.min(Number.MAX_VALUE, maximum);
  return { minimum, maximum: end, ticks: logTicks([minimum, end]), log: true };
}

/** Where a value sits along a scale, from 0 at its start to 1 at its end. */
export function position(scale: Scale, value: number): number {
  if (scale.log) {
    const from = Math.log10(scale.minimum);
    const to = Math.log10(scale.maximum);
    return (Math.log10(Math.max(value, scale.minimum)) - from) / (to - from);
  }
  const width = scale.maximum - scale.minimum;
  // Opposite finite extremes can overflow when subtracted.
  return Number.isFinite(width)
    ? (value - scale.minimum) / (width || 1)
    : (value / 2 - scale.minimum / 2) / (scale.maximum / 2 - scale.minimum / 2);
}
