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

function linearScale(
  ticks: ReadonlyArray<number>,
  low: number,
  high: number,
): Scale | undefined {
  const minimum = ticks[0];
  const maximum = ticks.at(-1);
  if (
    minimum !== undefined &&
    maximum !== undefined &&
    minimum < maximum &&
    minimum <= Math.min(low, high) &&
    maximum >= Math.max(low, high) &&
    ticks.every(
      (tick, i) => Number.isFinite(tick) && tick > (ticks[i - 1] ?? -Infinity),
    )
  ) {
    return { minimum, maximum, ticks, log: false };
  }
  return undefined;
}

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
    // Remove conversion residue in both directions (0.07 / 0.01 exceeds
    // 7 by one rounding error), without losing digits on narrow scales.
    const clean = (value: number) => {
      const rounded = tidy(value);
      return Math.abs(rounded - value) <= Number.EPSILON * Math.abs(value)
        ? rounded
        : value;
    };
    const inUnits = roundScale(
      clean(low / unit),
      clean(high / unit),
      intervals,
      1,
      minTickStep / unit,
    );
    const ticks = inUnits.ticks.map((tick) => clean(tick * unit));
    const scale = linearScale(ticks, low, high);
    if (scale) {
      return scale;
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
      // Apply the decimal exponent once so 3 tenths is 0.3 and large
      // neighboring marks retain all their significant digits.
      const tick = (index: number) => Number(`${index * multiple}e${decade}`);
      const step = tick(1);
      if (step === 0 || step < minTickStep) {
        continue;
      }
      // Division can round either way at a mark. Compare the actual ticks.
      let first = Math.round(from / step);
      let last = Math.round(to / step);
      if (tick(first) > from) {
        first -= 1;
      }
      if (tick(last) < to) {
        last += 1;
      }
      if (last > first && last - first <= intervals) {
        const ticks = Array.from({ length: last - first + 1 }, (_, i) =>
          tick(first + i),
        );
        const scale = linearScale(ticks, from, to);
        if (scale) {
          return scale;
        }
      }
    }
    decade += 1;
  }
  return { minimum: from, maximum: to, ticks: [from, to], log: false };
}

/** Finite endpoints without spreading a long series into one function call. */
export function extent(
  values: ReadonlyArray<number | null | undefined>,
): [number, number] {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  return [low, high];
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
  let [low, high] = extent(values);
  if (low === Infinity) {
    return roundScale(0, 1, intervals, 1, minTickStep);
  }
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
