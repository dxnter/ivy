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
 * numbers of bytes. Defaults to 1.
 */
export function roundScale(
  low: number,
  high: number,
  intervals = 5,
  unit = 1,
): Scale {
  if (unit !== 1 && unit > 0) {
    const inUnits = roundScale(low / unit, high / unit, intervals);
    return {
      minimum: tidy(inUnits.minimum * unit),
      maximum: tidy(inUnits.maximum * unit),
      ticks: inUnits.ticks.map((tick) => tidy(tick * unit)),
      log: false,
    };
  }
  const from = Math.min(low, high);
  const to = Math.max(high, from + 1e-9);
  let decade = Math.floor(Math.log10((to - from) / intervals));
  for (;;) {
    for (const multiple of [1, 2, 5]) {
      const step = tidy(multiple * 10 ** decade);
      const first = Math.floor(tidy(from / step));
      const last = Math.ceil(tidy(to / step));
      if (last - first <= intervals) {
        const ticks = Array.from({ length: last - first + 1 }, (_, i) =>
          tidy((first + i) * step),
        );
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
}

/**
 * The linear scale for a set of readings. Starts at zero unless every
 * reading is negative, so bars and areas keep their true proportions; a
 * chart with no readings gets zero to one.
 */
export function scaleFor(
  values: ReadonlyArray<number | null | undefined>,
  { zero = true, intervals = 5 }: { zero?: boolean; intervals?: number } = {},
): Scale {
  const finite = values.filter(
    (value): value is number =>
      typeof value === "number" && Number.isFinite(value),
  );
  if (!finite.length) {
    return roundScale(0, 1, intervals);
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
  return roundScale(low, high, intervals);
}

/**
 * Round values to mark a logarithmic scale with: 1, 2 and 5 of each
 * decade, or the decades alone where those crowd it.
 */
export function logTicks([low, high]: readonly [
  number,
  number,
]): Array<number> {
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
  const minimum = tidy(10 ** Math.floor(Math.log10(low) + 1e-9));
  const maximum = Math.max(
    tidy(10 ** Math.ceil(Math.log10(high) - 1e-9)),
    minimum * 10,
  );
  return { minimum, maximum, ticks: logTicks([minimum, maximum]), log: true };
}

/** Where a value sits along a scale, from 0 at its start to 1 at its end. */
export function position(scale: Scale, value: number): number {
  if (scale.log) {
    const from = Math.log10(scale.minimum);
    const to = Math.log10(scale.maximum);
    return (Math.log10(Math.max(value, scale.minimum)) - from) / (to - from);
  }
  return (value - scale.minimum) / (scale.maximum - scale.minimum || 1);
}
