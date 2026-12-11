import type {
  CalendarDatum,
  Sentiment,
  SmallMultiple,
  TrendAnnotation,
  TrendBand,
  TrendPoint,
} from "@dxnter/charts";

// Invented data for the charts page: an orchard, a bakery, three weather
// stations and a town's bike share. Nothing here is measured. A seeded
// generator keeps every reload, and every screenshot, the same.

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

const random = seeded(7);
const round = (value: number, places = 0) =>
  Math.round(value * 10 ** places) / 10 ** places;

export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Rainfall in millimeters at three stations, by month. One gap. */
export const rainfall = months.map((month, i) => ({
  month,
  harbor: round(70 + 45 * Math.cos((i / 12) * 2 * Math.PI) + random() * 18),
  ridge: round(
    95 + 60 * Math.cos(((i - 1) / 12) * 2 * Math.PI) + random() * 22,
  ),
  meadow:
    i === 7
      ? null
      : round(50 + 30 * Math.cos(((i + 1) / 12) * 2 * Math.PI) + random() * 12),
}));
export const stations = [
  { key: "harbor", label: "Harbor" },
  { key: "ridge", label: "Ridge" },
  { key: "meadow", label: "Meadow" },
];

/** Loaves sold by kind, by month: parts of one whole. */
export const loaves = months.slice(0, 6).map((month, i) => ({
  month,
  sourdough: round(420 + i * 22 + random() * 60),
  rye: round(180 + random() * 50),
  seeded: round(140 + i * 12 + random() * 30),
}));
export const breads = [
  { key: "sourdough", label: "Sourdough" },
  { key: "rye", label: "Rye" },
  { key: "seeded", label: "Seeded" },
];

/** Bike rides by weekday at two docks. */
export const rides = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
  (day, i) => ({
    day,
    river: round(320 + (i < 5 ? 80 : -60) + random() * 70),
    square: round(240 + (i < 5 ? 40 : 90) + random() * 60),
  }),
);
export const docks = [
  { key: "river", label: "River dock" },
  { key: "square", label: "Square dock" },
];

/** Bushels picked by fruit, longest names included. */
export const harvest = [
  { fruit: "Apples", bushels: 1240 },
  { fruit: "Pears", bushels: 860 },
  { fruit: "Plums", bushels: 610 },
  { fruit: "Cherries", bushels: 430 },
  { fruit: "Quince and medlar", bushels: 120 },
];

/** The change in bushels from last year, by fruit. */
export const harvestChange = [
  { label: "Apples", value: 180, detail: "1,240 this year" },
  { label: "Cherries", value: 95, detail: "430 this year" },
  { label: "Pears", value: 40, detail: "860 this year" },
  { label: "Quince", value: -15, detail: "120 this year" },
  { label: "Plums", value: -130, detail: "610 this year" },
];

/** The change in bushels from two years before, by fruit. */
export const harvestChangeSince = [
  { label: "Apples", value: 60, detail: "1,180 two years before" },
  { label: "Cherries", value: 140, detail: "290 two years before" },
  { label: "Pears", value: -30, detail: "890 two years before" },
  { label: "Quince", value: 10, detail: "110 two years before" },
  { label: "Plums", value: -45, detail: "655 two years before" },
];

/** Orchard rows by fruit: seven parts, so the seventh is "other". */
export const orchardRows = [
  { label: "Apples", value: 42 },
  { label: "Pears", value: 24 },
  { label: "Plums", value: 16 },
  { label: "Cherries", value: 11 },
  { label: "Peaches", value: 7 },
  { label: "Apricots", value: 5 },
  { label: "Other fruit", value: 4 },
];

/** Trees by orchard: one large part and slivers far under a tile's padding. */
export const orchardTrees = [
  { label: "Home orchard", value: 1000 },
  { label: "Hillside", value: 240 },
  { label: "Creek bank", value: 60 },
  { label: "Old wall", value: 3 },
  { label: "Nursery beds", value: 2 },
  { label: "Kitchen garden", value: 1 },
];

/** A garden plot by use: four parts. */
export const plot = [
  { label: "Vegetables", value: 48 },
  { label: "Herbs", value: 14 },
  { label: "Flowers", value: 22 },
  { label: "Paths", value: 16 },
];

/** Pastries ordered by weekday and hour. */
export const hours = ["7a", "8a", "9a", "10a", "11a", "12p", "1p", "2p", "3p"];
export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const pastries = weekdays.map((_, day) =>
  hours.map((_, hour) => {
    if (day === 0 && hour > 6) {
      return null;
    }
    const morning = Math.exp(-((hour - 1.5) ** 2) / 3);
    const lunch = Math.exp(-((hour - 5) ** 2) / 1.5) * 0.7;
    const weekend = day >= 5 ? 1.6 : 1;
    return round((morning + lunch) * 30 * weekend + random() * 6);
  }),
);

/** Pastries ordered in each hour, the whole week together. */
export const pastriesByHour = hours.map((hour, column) => ({
  hour,
  orders: pastries.reduce((sum, day) => sum + (day[column] ?? 0), 0),
}));

/** Rides logged per day over most of a year. */
export const ridesByDay: Array<CalendarDatum> = Array.from(
  { length: 330 },
  (_, i) => {
    const date = new Date(Date.UTC(2026, 0, 5 + i));
    const weekday = date.getUTCDay();
    const season = 0.5 + 0.5 * Math.sin(((i - 60) / 365) * 2 * Math.PI);
    const value =
      random() < 0.12
        ? 0
        : round(
            (weekday === 0 || weekday === 6 ? 1.5 : 1) * season * 9 +
              random() * 4,
          );
    return { date: date.toISOString().slice(0, 10), value };
  },
).filter((day) => day.value > 0);

/** Where the harvest went. */
export const harvestNodes = [
  { name: "North orchard" },
  { name: "South orchard" },
  { name: "Market stall" },
  { name: "Bakery" },
  { name: "Cider press" },
  { name: "Compost" },
];
export const harvestFlows = [
  { source: 0, target: 2, value: 820 },
  { source: 0, target: 3, value: 310 },
  { source: 0, target: 4, value: 260 },
  { source: 1, target: 2, value: 540 },
  { source: 1, target: 4, value: 520 },
  { source: 1, target: 5, value: 110 },
];

// The trend window: a week of hourly river levels.
export const weekStart = Date.UTC(2026, 9, 5);
const hour = 3_600_000;
const level = (i: number) =>
  1.4 +
  0.35 * Math.sin((i / 24) * 2 * Math.PI) +
  (i > 70 && i < 110 ? 0.9 * Math.sin(((i - 70) / 40) * Math.PI) : 0) +
  random() * 0.12;

/** River level in meters, hourly, with an outage on the fourth day. */
export const riverLevel: Array<TrendPoint> = Array.from(
  { length: 168 },
  (_, i) => [
    weekStart + i * hour,
    i >= 120 && i < 128 ? null : round(level(i), 2),
  ],
);
/** The spread of the gauges along the river at each hour. */
export const riverBand: Array<TrendBand> = riverLevel.map(([at, value]) => [
  at,
  value === null ? null : round(value - 0.12 - random() * 0.08, 2),
  value === null ? null : round(value + 0.12 + random() * 0.08, 2),
]);
/** The week before, moved onto this one. */
export const riverBefore: Array<TrendPoint> = Array.from(
  { length: 168 },
  (_, i) => [
    weekStart + i * hour,
    round(1.3 + 0.3 * Math.sin((i / 24) * 2 * Math.PI) + random() * 0.1, 2),
  ],
);
export const riverMarks: Array<TrendAnnotation> = [
  {
    start: weekStart + 66 * hour,
    end: weekStart + 84 * hour,
    label: "Heavy rain",
  },
  {
    start: weekStart + 140 * hour,
    end: weekStart + 140 * hour,
    label: "Weir opened",
  },
];

/**
 * Cold store use in bytes, hourly over the same week, with the sensor quiet
 * for a stretch on the second day, so the axis is round in GiB.
 */
export const coldStore: Array<TrendPoint> = Array.from(
  { length: 168 },
  (_, i) => [
    weekStart + i * hour,
    i >= 30 && i < 41
      ? null
      : Math.round(
          (2.2 + 0.6 * Math.sin((i / 36) * Math.PI) + random() * 0.1) *
            1024 ** 3,
        ),
  ],
);
/** The same readings, stopped six hours before the window ends. */
export const coldStoreStale: Array<TrendPoint> = coldStore.map(
  ([at, value], i) => [at, i >= 162 ? null : value],
);

/** Bikes docked at three docks, hourly over the same week. */
export const docked = ["River dock", "Square dock", "Hill dock"].map(
  (name, n) => ({
    name,
    points: Array.from({ length: 168 }, (_, i): TrendPoint => [
      weekStart + i * hour,
      round(
        14 +
          n * 4 +
          8 * Math.sin(((i + n * 5) / 24) * 2 * Math.PI) +
          random() * 3,
      ),
    ]),
  }),
);

/** Daily highs at five stations over two weeks, for small multiples. */
export const dayStamps = Array.from({ length: 14 }, (_, i) =>
  Date.UTC(2026, 9, 1 + i),
);
const highStations: Array<
  [name: string, base: number, drift: number, sentiment: Sentiment]
> = [
  ["Harbor", 16, 2.1, "positive"],
  ["Ridge", 11, -1.4, "negative"],
  ["Meadow", 19, 0.4, "neutral"],
  ["Lakeside", 17, 3.2, "positive"],
  ["Summit", 6, -2.6, "negative"],
];
export const highs: Array<SmallMultiple> = highStations.map(
  ([name, base, drift, sentiment]) => {
    const values = dayStamps.map((_, i) =>
      name === "Meadow" && i === 9
        ? null
        : round(
            base + (drift * i) / 13 + Math.sin(i * 1.3) * 1.5 + random(),
            1,
          ),
    );
    const last = values.at(-1) ?? 0;
    const change = drift;
    return {
      name,
      statistic: `Mean ${round(values.reduce<number>((sum, v) => sum + (v ?? 0), 0) / values.length, 1)} °C`,
      values,
      timestamps: dayStamps,
      current: `${last} °C`,
      change: {
        label: `${change > 0 ? "+" : "−"}${Math.abs(change)} °C`,
        sentiment,
        score: Math.abs(change),
      },
    };
  },
);

/** Seed weights by plant: orders of magnitude apart, so a log scale. */
export const seedWeights = [
  { name: "Poppy", low: 0.3, high: 0.6, previous: 0.5 },
  { name: "Carrot", low: 0.8, high: 1.6, previous: 1.4 },
  { name: "Tomato", low: 2.5, high: 4, previous: 4.2 },
  { name: "Sunflower", low: 40, high: 110, previous: 95 },
  { name: "Runner bean", low: 900, high: 1600, previous: 1300 },
].map((row) => ({
  ...row,
  detail: "From 40 packets",
  change: {
    label: `${row.high >= row.previous ? "+" : "−"}${round(Math.abs(((row.high - row.previous) / row.previous) * 100))}%`,
    sentiment: "neutral" as const,
  },
}));

/** Daily temperature lows and highs: one size, so a linear scale. */
export const temperatureRanges = [
  { name: "Harbor", low: 9, high: 17, previous: 16 },
  { name: "Ridge", low: 3, high: 12, previous: 13 },
  { name: "Meadow", low: 7, high: 21, previous: 19 },
  { name: "Summit", low: -2, high: 7, previous: 8 },
];

/** Cups of coffee sold each hour of a day, for sparklines. */
export const cups = Array.from({ length: 24 }, (_, i) =>
  i < 6 ? 0 : round(40 * Math.exp(-((i - 9) ** 2) / 6) + 18 + random() * 10),
);
export const cupStamps = cups.map((_, i) => Date.UTC(2026, 9, 12, i));
