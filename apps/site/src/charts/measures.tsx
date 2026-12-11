import {
  BarList,
  CountStrip,
  formatNumber,
  Meter,
  numberFormat,
} from "@dxnter/charts";
import type { CountStripPart } from "@dxnter/charts";
import * as stylex from "@stylexjs/stylex";

import { Demo, Rules, Themes } from "../components/frame.tsx";
import { Section } from "../workbench.tsx";

// Meters, bar lists and count strips: a reading against its whole, parts
// ranked by size, and counts over time in a compact strip. Every name and
// number here is invented.

const tenths = numberFormat({ maximumFractionDigits: 1 });
const kilos = (value: number) => `${tenths(value)} kg`;
const dollars = numberFormat({ style: "currency", currency: "USD" });
const seconds = (value: number) => `${Math.round(value)}s`;

const pantry = [
  {
    name: "Flour",
    value: 184,
    detail: "Bread and pastry",
    change: { label: "+12 kg" },
  },
  { name: "Sugar", value: 96, detail: "Granulated and brown" },
  { name: "Oats", value: 41, change: { label: "−3 kg" } },
  { name: "Other", value: 22, other: true },
];

const bill = [
  { name: "Ovens", value: 41.2, detail: "Two deck ovens" },
  { name: "Refrigeration", value: 18.75, detail: "Walk-in cooler" },
  { name: "Lighting", value: 6.1 },
];

// Loaves out of the oven every quarter hour over a morning shift: mostly
// good, a few burnt, one batch set aside, and a quiet stretch at the start.
const quarterHour = 15 * 60_000;
const shiftStart = Date.UTC(2026, 9, 12, 5);
const batches = Array.from({ length: 24 }, (_, i) => ({
  at: shiftStart + i * quarterHour,
  good: i < 2 ? 0 : 6 + ((i * 7) % 9),
  aside: i === 9 ? 2 : 0,
  burnt: i === 14 || i === 15 ? 1 + (i % 2) : 0,
}));
const outcomes: ReadonlyArray<CountStripPart> = [
  { key: "good", label: "Good", sentiment: "positive" },
  { key: "aside", label: "Set aside", sentiment: "neutral" },
  { key: "burnt", label: "Burnt", sentiment: "negative" },
];
const clock = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});
const period = (at: string | number) =>
  `${clock.format(Number(at))} to ${clock.format(Number(at) + quarterHour)}`;
const loaves = batches.reduce(
  (sum, batch) => sum + batch.good + batch.aside + batch.burnt,
  0,
);

export function MeasureSections() {
  return (
    <>
      <Section
        title="Meter"
        note="A reading against the whole it is measured by. The reading is written at the end, a level to stay under is a hairline across the track, and the fill turns to warning or danger past its levels. A fainter run shows where the reading is heading; an unavailable reading draws an empty track with no marks."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Meter
              label="Cold room"
              value={0.46}
              warning={0.8}
              critical={0.9}
              description="54% free"
            />
            <Meter
              label="Flour bin"
              value={0.86}
              warning={0.8}
              critical={0.9}
              description="Refill within two days"
            />
            <Meter
              label="Proofing shelf"
              value={0.94}
              warning={0.8}
              critical={0.9}
            />
            <Meter
              label="Fuel this month"
              value={18}
              max={40}
              format={dollars}
              reading="$18.00 of $40.00"
              projected={{ value: 31, label: "On track for" }}
              color={4}
              description="On track for $31.00 by the month's end"
            />
            <Meter
              label="Sourdough bake"
              value={52}
              max={62}
              format={seconds}
              reading="52s"
              marker={{ value: 45, label: "Usual length" }}
              status="warning"
              description="7s over its usual 45s"
            />
            <div {...stylex.props(s.pair)}>
              <Meter
                label="Mixer"
                value={1.1}
                max={3.5}
                size="sm"
                format={kilos}
                reading="1.1 / 3.5 kg"
                warning={2.3}
                critical={3}
              />
              <Meter label="Scale" value={null} size="sm" warning={0.8} />
            </div>
          </div>
        </Themes>
        <Rules
          rules={[
            "Give a meter a level only when crossing it means something: a warning hairline on every track is noise.",
            "Use status when the reading's level is decided elsewhere, such as by a service's own thresholds, so the meter and the service never disagree.",
            "A projection is drawn only ahead of the reading. Name it in its label, which screen readers hear after the reading.",
          ]}
        />
      </Section>

      <Section
        title="Bar list"
        note="Parts ranked by size, read as text first: a name and a detail, the change and the value, over a bar against the largest row. The rest together is drawn in the reserved gray."
      >
        <Themes>
          <div {...stylex.props(s.pair)}>
            <Demo title="Pantry by ingredient">
              <BarList
                label="Pantry by ingredient"
                items={pantry}
                format={kilos}
              />
            </Demo>
            <Demo title="Power bill by use">
              <BarList
                label="Power bill by use"
                items={bill}
                format={dollars}
                color={4}
              />
            </Demo>
            <Demo title="Nothing measured">
              <BarList
                label="Pantry by ingredient"
                items={[]}
                format={kilos}
                emptyMessage="Nothing weighed yet."
              />
            </Demo>
          </div>
        </Themes>
      </Section>

      <Section
        title="Count strip"
        note="Counts over time as stacked columns with no axis but the two ends. Outcome parts take the status colors, so a failure reads as a failure, not as a series. Point, drag or use the arrow keys to read one period."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <CountStrip
              title="Loaves baked"
              data={batches}
              x="at"
              parts={outcomes}
              describe={period}
              format={formatNumber}
              idle={`${formatNumber(loaves)} loaves this shift`}
              ends={["5:00 AM", "Now"]}
            />
            <CountStrip
              title="Loaves baked, compact"
              data={batches.slice(12)}
              x="at"
              parts={outcomes}
              describe={period}
              height={40}
              ends={["8:00 AM", "Now"]}
            />
            <CountStrip
              title="Loaves baked, before the shift"
              data={[]}
              x="at"
              parts={outcomes}
              describe={period}
              emptyMessage="No batches yet."
            />
          </div>
        </Themes>
      </Section>
    </>
  );
}

const s = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: 20 },
  pair: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 20,
  },
});
