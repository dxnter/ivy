import { describe, expect, it } from "vitest";

import {
  dateFormat,
  formatClock,
  formatCompact,
  formatDay,
  formatMoment,
  formatNumber,
  formatPercent,
  numberFormat,
  signed,
  timesIn,
} from "./format.ts";
import { logScale, position, roundScale, scaleFor } from "./scale.ts";

it("positions finite extremes even when a unit rescale overflows", () => {
  const limit = Number.MAX_VALUE;
  for (const unit of [1, 10, 0.1]) {
    const scale = roundScale(-limit, limit, 5, unit);
    expect(scale.ticks.every(Number.isFinite)).toBe(true);
    expect(position(scale, 0)).toBe(0.5);
    expect(position(scale, limit)).toBe(1);
  }
});

describe("numberFormat", () => {
  const us = numberFormat({}, "en-US");

  it("groups thousands in the given locale", () => {
    expect(us(12_480)).toBe("12,480");
    expect(numberFormat({}, "de-DE")(12_480)).toBe("12.480");
  });

  it("writes negatives with a true minus sign", () => {
    expect(us(-4.5)).toBe("−4.5");
    expect(us(-4.5)).not.toContain("-");
  });

  it("reads negative zero as zero and a non-finite value as a dash", () => {
    expect(us(-0)).toBe("0");
    expect(us(Number.NaN)).toBe("–");
    expect(us(Number.POSITIVE_INFINITY)).toBe("–");
  });

  it("returns the same formatter's output for the same options", () => {
    expect(numberFormat({ style: "percent" }, "en-US")(0.25)).toBe("25%");
    expect(numberFormat({ style: "percent" }, "en-US")(0.5)).toBe("50%");
  });
});

describe("the shared formatters", () => {
  it("default to grouped numbers, compact forms and whole percentages", () => {
    expect(formatNumber(1234.567)).toMatch(/^1.234.57$/);
    expect(formatCompact(1_400_000)).toMatch(/^1\.4\s?M$/);
    expect(formatPercent(0.423)).toMatch(/^42\s?%$/);
  });

  it("signed writes the sign of a change, and none for no change", () => {
    const change = signed(numberFormat({}, "en-US"));
    expect(change(12)).toBe("+12");
    expect(change(-4)).toBe("−4");
    expect(change(0)).toBe("0");
  });
});

describe("dateFormat", () => {
  const day = dateFormat(
    { month: "short", day: "numeric", timeZone: "UTC" },
    "en-US",
  );

  it("takes epoch milliseconds, ISO strings and dates alike", () => {
    expect(day(Date.UTC(2026, 2, 4))).toBe("Mar 4");
    expect(day("2026-03-04T12:00:00Z")).toBe("Mar 4");
    expect(day(new Date(Date.UTC(2026, 2, 4)))).toBe("Mar 4");
  });

  it("reads an invalid instant as a dash", () => {
    expect(day("not a date")).toBe("–");
  });

  it("writes in the time zone among its options", () => {
    const clock = (timeZone: string) =>
      dateFormat({ hour: "numeric", minute: "2-digit", timeZone }, "en-US");
    const at = Date.UTC(2026, 2, 1, 6);
    expect(clock("UTC")(at)).toMatch(/^6:00\sAM$/);
    expect(clock("Asia/Tokyo")(at)).toMatch(/^3:00\sPM$/);
  });

  it("returns the same function for the same options and locale", () => {
    expect(dateFormat({ month: "short" }, "en-US")).toBe(
      dateFormat({ month: "short" }, "en-US"),
    );
    expect(numberFormat({}, "en-US")).toBe(numberFormat({}, "en-US"));
    expect(numberFormat({}, "en-US")).not.toBe(numberFormat({}, "de-DE"));
  });
});

describe("timesIn", () => {
  it("writes a chart's days, clocks and moments in a locale and a zone", () => {
    const at = Date.UTC(2026, 2, 1, 22, 5);
    const utc = timesIn("en-US", "UTC");
    expect(utc.day(at)).toBe("Mar 1");
    expect(utc.clock(at)).toMatch(/^10:05\sPM$/);
    expect(utc.moment(at)).toMatch(/^Mar 1, 10:05\sPM$/);
    // Tokyo is nine hours ahead: the next morning.
    const tokyo = timesIn("en-US", "Asia/Tokyo");
    expect(tokyo.day(at)).toBe("Mar 2");
    expect(tokyo.moment(at)).toMatch(/^Mar 2, 7:05\sAM$/);
  });

  it("writes the shared formatters' forms", () => {
    const at = Date.UTC(2026, 2, 1, 22, 5);
    const local = timesIn();
    expect(local.day(at)).toBe(formatDay(at));
    expect(local.clock(at)).toBe(formatClock(at));
    expect(local.moment(at)).toBe(formatMoment(at));
  });
});

describe("roundScale", () => {
  it("steps by 1, 2 or 5 of a power of ten in at most five intervals", () => {
    expect(roundScale(0, 87).ticks).toEqual([0, 20, 40, 60, 80, 100]);
    expect(roundScale(0, 0.7).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
    expect(roundScale(0, 2400, 4).ticks).toEqual([0, 1000, 2000, 3000]);
    expect(roundScale(-30, 45).ticks).toEqual([-40, -20, 0, 20, 40, 60]);
  });

  it("rounds in a unit other than the one readings are stored in", () => {
    const gib = 1024 ** 3;
    expect(roundScale(0, 3.4 * gib, 5, gib).ticks).toEqual([
      0,
      gib,
      2 * gib,
      3 * gib,
      4 * gib,
    ]);
    // Shares stored as fractions, ticked in whole percents.
    expect(roundScale(0, 0.034, 5, 0.01).ticks).toEqual([
      0, 0.01, 0.02, 0.03, 0.04,
    ]);
    expect(roundScale(0.03, 0.07, 5, 0.01).ticks).toEqual([
      0.03, 0.04, 0.05, 0.06, 0.07,
    ]);
  });

  it("covers the readings at both ends", () => {
    const scale = roundScale(3, 1234);
    expect(scale.minimum).toBeLessThanOrEqual(3);
    expect(scale.maximum).toBeGreaterThanOrEqual(1234);
  });

  it("keeps round ticks distinct across a narrow range of large values", () => {
    const start = 1e12;
    for (const unit of [1, 1024]) {
      const scale = roundScale(start * unit, (start + 22) * unit, 5, unit);
      expect(scale.ticks.map((tick) => tick / unit - start)).toEqual([
        0, 5, 10, 15, 20, 25,
      ]);
    }
  });

  it("covers values just beyond a round mark in either direction", () => {
    const end = 1.000000000001;
    expect(roundScale(0, end).ticks).toEqual([0, 0.5, 1, 1.5]);
    expect(roundScale(0, -end).ticks).toEqual([-1.5, -1, -0.5, 0]);
  });
});

describe("scaleFor", () => {
  it("covers a series with 200,000 readings", () => {
    const readings = Array.from({ length: 200_000 }, (_, i) => i);
    expect(scaleFor(readings).ticks).toEqual([
      0, 50_000, 100_000, 150_000, 200_000,
    ]);
  });

  it("starts at zero, so bars keep their proportions", () => {
    expect(scaleFor([40, 52, 47]).minimum).toBe(0);
    expect(scaleFor([40, 52, 47], { zero: false }).minimum).toBe(40);
  });

  it("ignores gaps, and draws zero to one with nothing to draw", () => {
    expect(scaleFor([null, 8, undefined]).maximum).toBe(8);
    expect(scaleFor([])).toMatchObject({ minimum: 0, maximum: 1 });
  });
});

describe("logScale", () => {
  it("runs from decade to decade and places values along it", () => {
    const scale = logScale(4, 1800);
    expect(scale).toMatchObject({ minimum: 1, maximum: 10_000, log: true });
    expect(scale.ticks).toEqual([1, 10, 100, 1000, 10_000]);
    expect(position(scale, 100)).toBeCloseTo(0.5);
  });
});

it("avoids a sign on missing changes and changes rounded to zero", () => {
  const change = signed(formatPercent);
  expect(change(Infinity)).toBe("–");
  expect(change(-0.001)).toBe(change(0));
  expect(change(0.001)).toBe(change(0));
});

it("bounds tick generation for collapsed, reversed and invalid domains", () => {
  for (const scale of [
    roundScale(1e9, 1e9),
    roundScale(4, -2),
    roundScale(-2, 3, 1),
    roundScale(3, 4, 0),
    logScale(Infinity, 0),
    logScale(0, 0),
    logScale(Number.MIN_VALUE, Number.MAX_VALUE),
  ]) {
    expect(scale.maximum).toBeGreaterThan(scale.minimum);
    expect(
      [scale.minimum, scale.maximum, ...scale.ticks].every(Number.isFinite),
    ).toBe(true);
  }
});

it("keeps discrete scales integral without rounding fractional charts", () => {
  expect(scaleFor([0, 1], { minTickStep: 1 }).ticks).toEqual([0, 1]);
  expect(scaleFor([-1, 2], { minTickStep: 1 }).ticks).toEqual([-1, 0, 1, 2]);
  expect(scaleFor([], { minTickStep: 1 }).ticks).toEqual([0, 1]);
  expect(scaleFor([1]).ticks).toContain(0.2);
  expect(roundScale(0, 1024, 5, 1024, 1024).ticks).toEqual([0, 1024]);
  expect(roundScale(0, 1, 5, 1, Number.NaN)).toEqual(roundScale(0, 1));
});
