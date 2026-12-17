import {
  BarChart,
  FlameGraph,
  LanePreview,
  Legend,
  CountStrip,
  BarList,
  LaneChart,
  useChartCursor,
  CalendarHeatmap,
  DivergingBarChart,
  DonutChart,
  DotMatrix,
  dateFormat,
  formatCompact,
  formatNumber,
  numberFormat,
  RangeRows,
  Sankey,
  SeriesChart,
  SmallMultiples,
  Sparkline,
  signed,
  Treemap,
  TrendChart,
  TrendComparison,
} from "@dxnter/charts";
import type { ChartState } from "@dxnter/charts";
import {
  chosen,
  divergingPairs,
  hex,
  neutrals,
  otherMark,
  semanticTokens,
  solveLightness,
} from "@dxnter/foundations";
import type { DivergingName, Theme } from "@dxnter/foundations";
import {
  Badge,
  Button,
  Delta,
  EventTimeline,
  List,
  ListRow,
  IconButton,
  MetricCard,
  ThemeScope,
} from "@dxnter/ui";
import { iconArrowUpRight } from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ReactNode } from "react";

import { Demo, Rules, Themes } from "../components/frame.tsx";
import { asVars, tokenValue } from "../vars.ts";
import { keysOf, Pair, Section } from "../workbench.tsx";
import {
  breads,
  coldStore,
  coldStoreStale,
  cupStamps,
  cups,
  docked,
  docks,
  harvest,
  harvestChange,
  harvestChangeSince,
  harvestFlows,
  harvestNodes,
  highs,
  hours,
  loaves,
  orchardRows,
  orchardTrees,
  pastries,
  pastriesByHour,
  plot,
  rainfall,
  rides,
  ridesByDay,
  riverBand,
  riverBefore,
  riverLevel,
  riverMarks,
  seedWeights,
  stations,
  temperatureRanges,
  weekdays,
  weekStart,
} from "./fixtures.ts";
import { MeasureSections } from "./measures.tsx";

// Ivy's charts from @dxnter/charts, with invented data: every chart, then
// every chart in every state, then four across at a quarter of a desktop.
// Point, tap, drag and tab through them; the readout under each follows.

const millimeters = (value: number) => `${formatNumber(value)} mm`;
const meters = (value: number) =>
  `${numberFormat({ maximumFractionDigits: 2 })(value)} m`;
const degrees = (value: number) => `${formatNumber(value)} °C`;
const grams = (value: number) =>
  value >= 1000
    ? `${formatNumber(value / 1000)} g`
    : `${formatNumber(value)} mg`;
const weekday = dateFormat({
  weekday: "short",
  hour: "numeric",
  timeZone: "UTC",
});
const shortDay = dateFormat({
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const clock = dateFormat({ hour: "numeric", timeZone: "UTC" });
const bushels = (value: number) => `${formatNumber(value)} bu`;
// Both diverging charts read on one scale, wide enough for either.
const hour = 3_600_000;
const gibibyte = 1024 ** 3;
const tenths = numberFormat({ maximumFractionDigits: 1 });
const gib = (value: number) => `${tenths(value / gibibyte)} GiB`;
const gibAxis = (value: number) => `${formatNumber(value / gibibyte)} GiB`;

const harvestDomain = [-200, 200] as const;

const states: ReadonlyArray<ChartState> = ["loading", "empty", "error"];

export function ChartsPage() {
  return (
    <div {...stylex.props(s.page)}>
      <header {...stylex.props(s.header)}>
        <h1 {...stylex.props(s.h1)}>Charts</h1>
        <p {...stylex.props(s.lede)}>
          Ivy’s charts from <code>@dxnter/charts</code>, in light and dark, with
          invented data. Each has one scale and a readout line under it for the
          mark you point at, tap, drag across or reach with the keyboard. Every
          name and number on this page is made up.
        </p>
      </header>

      <Section
        title="Diverging pair and other"
        note="Rise and fall must stay apart for every common color-vision deficiency and keep the warm side off the brand orange; other must read as quieter than every series without dropping under 3:1."
      >
        <Pair>
          <Candidates theme="light" />
          <Candidates theme="dark" />
        </Pair>
        <Rules
          rules={[
            "Recommended: blue and gold. Its gold keeps the most distance from the brand orange of the three (about 23 ΔE in light, 22 in dark), and rise and fall stay more than 50 ΔE apart under deuteranopia and protanopia.",
            "Blue and gold reuses the first series' blue for rise. A chart that shows both a series and a change should read the change from the zero line, not the color.",
            "Indigo and ochre is as safe for color vision but its indigo drifts toward the third series' violet. Blue and amber's amber sits about 15 ΔE from the brand orange and close to the warning color.",
            "Other is the neutral's hue at 0.02 chroma, solved to 3.2:1 against every chart surface. Pure gray at 3:1 reads as disabled; 4:1 competes with the sixth series.",
          ]}
        />
      </Section>

      <Section
        title="Series"
        note="Lines for readings along one axis, areas when the series are parts of a whole. The readout reads every series at the inspected point, and the latest point while idle."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <SeriesChart
              title="Rainfall by month"
              description="Millimeters, three stations. Meadow's August gauge failed."
              data={rainfall}
              x="month"
              series={stations}
              format={millimeters}
            />
            <SeriesChart
              title="Loaves sold"
              description="By kind, January to June"
              kind="area"
              stacked
              data={loaves}
              x="month"
              series={breads}
              format={formatNumber}
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Bars"
        note="Vertical bars for categories in order, horizontal for long names. Grouped compares series in a category; stacked shows a whole and its parts. The axis can stay terse while the readout names the bar in full, and the last value tick keeps room for its unit."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <BarChart
              title="Pastry orders by hour"
              description="The whole week together. The axis says 9a; the readout says every day at 9a."
              data={pastriesByHour}
              x="hour"
              series={[{ key: "orders", label: "Orders" }]}
              describe={(hour) => `Every day at ${hour}`}
            />
            <BarChart
              title="Rides by weekday"
              description="Two docks, one week"
              data={rides}
              x="day"
              series={docks}
            />
            <BarChart
              title="Loaves by month"
              description="Stacked by kind"
              stacked
              data={loaves}
              x="month"
              series={breads}
            />
            <BarChart
              title="Harvest by fruit"
              description="Bushels"
              orientation="horizontal"
              data={harvest}
              x="fruit"
              series={[{ key: "bushels", label: "Bushels" }]}
              format={bushels}
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Diverging bars"
        note="Change from a baseline in two colors from zero, with the value at the end of each bar. Two charts given one domain share a scale, and the readout can be written in full."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <DivergingBarChart
              title="Harvest against last year"
              description="Bushels"
              data={harvestChange}
              domain={harvestDomain}
              describe={(row) => (
                <>
                  {row.label}: {row.detail}, against last year
                </>
              )}
            />
            <DivergingBarChart
              title="Harvest against two years before"
              description="Bushels, on the same scale"
              data={harvestChangeSince}
              domain={harvestDomain}
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Donut and treemap"
        note="Parts of one whole. The donut for a few parts with a total in the middle; the treemap for more parts, where the seventh and after share the reserved gray."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <DonutChart
              title="The garden plot"
              description="Square meters by use"
              data={plot}
              format={(value) => `${value} m²`}
              totalLabel="Plot"
            />
            <Treemap
              title="Orchard rows"
              description="By fruit"
              data={orchardRows}
              format={(value) => `${value} rows`}
            />
            <Treemap
              title="Trees by orchard"
              description="Three slivers at the right edge, each its true size and still reached with the arrow keys"
              data={orchardTrees}
              format={(value) => `${value} trees`}
              height={160}
            />
            <Treemap
              title="Trees by orchard, small parts grouped"
              description="Parts under 2% share one other tile"
              data={orchardTrees}
              format={(value) => `${value} trees`}
              minShare={0.02}
              height={160}
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Sparklines"
        note="A line without axes, beside a number. Inside a metric card the reading follows the line as it is inspected."
      >
        <Themes>
          <div {...stylex.props(s.cards)}>
            <CupsCard />
            <MetricCard
              label="Rides today"
              value="1,204"
              change={{ label: "+8%", direction: "up" }}
              chart={
                <Sparkline
                  label="Rides by hour"
                  values={cups.map((value) => value * 2.4)}
                  color={2}
                  area
                />
              }
            />
            <MetricCard label="Pastries" value="—" loading />
          </div>
        </Themes>
      </Section>

      <Section
        title="Small multiples"
        note="Many series, one line each, compared down the list. Each line is inspectable."
      >
        <Themes>
          <SmallMultiples
            label="Daily high by station"
            rows={highs}
            format={degrees}
            formatTime={shortDay}
            order="change"
          />
        </Themes>
      </Section>

      <Section
        title="Range rows"
        note="Each row's spread on one shared scale, with the high end a period before as a gray tick. A log scale when the rows are orders of magnitude apart."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <RangeRows
              label="Seed weight by plant"
              rows={seedWeights}
              format={grams}
              names={{
                low: "Lightest",
                high: "Heaviest",
                previous: "Heaviest last year",
              }}
            />
            <RangeRows
              label="Daily temperature by station"
              scale="linear"
              rows={temperatureRanges}
              format={degrees}
              names={{ low: "Low", high: "High", previous: "High last year" }}
              color={3}
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Linked readings"
        note="Inspect either chart or an event to compare readings. Drag across the trend to zoom, or hold Shift while moving with the arrow keys and press Enter."
      >
        <Themes>
          <LinkedReadings />
        </Themes>
      </Section>
      <Section
        title="Print production"
        note="Choose an outcome, inspect the same period on both charts and fold the finishing steps. In the flame graph, select a frame to zoom in or an ancestor to return."
      >
        <Themes>
          <PrintReview />
        </Themes>
      </Section>
      <Section
        title="Selecting a category"
        note="Choose a month, then choose a bread to see its time in the oven."
      >
        <Themes>
          <BreadOrders />
        </Themes>
      </Section>

      <Section
        title="Trends"
        note="A reading over time with what explains it: a spread, the period before, a level to stay under, and marked spans and instants. A gap in the readings breaks the line."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <TrendChart
              timeZone="UTC"
              title="River level"
              description="Meters at the town gauge, hourly"
              points={riverLevel}
              band={riverBand}
              previous={riverBefore}
              previousLabel="Week before"
              threshold={{ value: 2.4, label: "Flood watch" }}
              annotations={riverMarks}
              annotationKey="Weir"
              format={meters}
              formatTime={weekday}
            />
            <TrendComparison
              timeZone="UTC"
              title="Bikes docked"
              description="Three docks, hourly"
              series={docked}
              format={formatNumber}
              formatTime={weekday}
            />
            <TrendComparison
              timeZone="UTC"
              title="Bikes docked, all docks"
              description="Stacked, so the top line is the total"
              stacked
              series={docked}
              format={formatNumber}
              formatTime={weekday}
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Gaps and stale readings"
        note="markGaps hatches each stretch with no readings and names it in the key. stale fades the lines, leaves the latest marker hollow and calls the resting reading Last reading. annotationsSince shades the part of a long window the marks cover. unit rounds the axis in GiB while the readings stay in bytes."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <TrendChart
              timeZone="UTC"
              title="Cold store"
              description="Bytes in use, hourly. The sensor was quiet on Tuesday."
              points={coldStore}
              format={gib}
              formatAxis={gibAxis}
              unit={gibibyte}
              markGaps
              annotations={[
                {
                  start: weekStart + 150 * hour,
                  end: weekStart + 150 * hour,
                  label: "Defrosted",
                },
              ]}
              annotationKey="Defrosts, last day"
              annotationsSince={weekStart + 144 * hour}
              formatTime={weekday}
            />
            <TrendChart
              timeZone="UTC"
              title="Cold store, sensor unreachable"
              description="The last six hours are missing; the line is the last kept."
              points={coldStoreStale}
              format={gib}
              formatAxis={gibAxis}
              unit={gibibyte}
              markGaps
              stale
              formatTime={weekday}
            />
            <TrendChart
              timeZone="UTC"
              title="River level"
              hideTitle
              points={riverLevel}
              format={meters}
              formatTime={weekday}
              height={140}
            />
          </div>
          <div {...stylex.props(s.cards)}>
            <MetricCard
              label="Cups"
              value="412"
              note="Today · 38 an hour at the peak"
              headingLevel={3}
              action={
                <IconButton
                  label="Inspect cups"
                  icon={iconArrowUpRight}
                  size="sm"
                />
              }
              chart={
                <Sparkline label="Cups by hour" values={cups} color={1} area />
              }
            />
            <MetricCard
              label="Grinder load"
              value="92%"
              note="Past the 85% it is rated for"
              tone="warning"
              chart={
                <Sparkline
                  label="Grinder load by hour"
                  values={cups}
                  color={3}
                  area
                  rule={50}
                />
              }
            />
            <MetricCard
              label="Cups, till offline"
              value="412"
              note="Waiting for fresh readings"
              stale
              chart={
                <Sparkline
                  label="Cups by hour, last readings"
                  values={cups}
                  color={1}
                  area
                  stale
                />
              }
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Dot matrix and calendar"
        note="Grids of cells read with the arrow keys. The dot matrix sizes dots by value; the calendar shades days on the sequential ramp, and empty days take the selected surface. The columns start at 7a and showTick labels the even hours."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <DotMatrix
              title="Pastry orders"
              description="By weekday and hour. Monday closes at 2."
              rows={weekdays}
              columns={hours}
              values={pastries}
              showTick={(column) => column % 2 === 1}
            />
            <CalendarHeatmap
              title="Rides logged"
              description="Per day, 2026"
              data={ridesByDay}
              range={["2026-01-05", "2026-11-30"]}
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Sankey"
        note="Where a quantity goes. Nodes and flows are both marks; inspecting one dims the flows it does not touch."
      >
        <Themes>
          <Sankey
            title="Where the harvest went"
            description="Bushels"
            nodes={harvestNodes}
            links={harvestFlows}
          />
        </Themes>
      </Section>

      <MeasureSections />

      <Section
        title="Every state"
        note="Loading holds the plot's height with a skeleton, empty says so in place, and error is an alert. The readout and the table wait until there is data."
      >
        <div {...stylex.props(s.panel)}>
          <div {...stylex.props(s.thirds)}>
            {byChart(states.map((state) => everyChart(state)))}
          </div>
        </div>
        <div {...stylex.props(s.panel)}>
          <div {...stylex.props(s.quarters)}>
            <Demo title="Small multiples, empty">
              <SmallMultiples
                label="Daily high"
                rows={[]}
                format={degrees}
                timeZone="UTC"
              />
            </Demo>
            <Demo title="Range rows, empty">
              <RangeRows
                label="Seed weight"
                rows={[]}
                format={grams}
                names={{ low: "Low", high: "High", previous: "Before" }}
              />
            </Demo>
            <Demo title="Sparkline, no readings">
              <Sparkline label="Cups by hour" values={[null, null]} />
            </Demo>
          </div>
        </div>
      </Section>

      <Section
        title="A quarter of a desktop"
        note="Four across at 1280 pixels, about 290 pixels each. Labels shorten, ticks thin out and the calendar shows its latest weeks, but every chart still reads."
      >
        <div {...stylex.props(s.panel)}>
          <div {...stylex.props(s.quarters)}>
            <SeriesChart
              title="Rainfall"
              data={rainfall}
              x="month"
              series={stations}
              format={millimeters}
              height={160}
            />
            <BarChart
              title="Harvest"
              orientation="horizontal"
              data={harvest}
              x="fruit"
              series={[{ key: "bushels", label: "Bushels" }]}
            />
            <DivergingBarChart title="Against last year" data={harvestChange} />
            <DonutChart title="Plot" data={plot} size={120} />
            <TrendChart
              timeZone="UTC"
              title="River level"
              points={riverLevel}
              format={meters}
              formatTime={weekday}
              threshold={{ value: 2.4, label: "Flood watch" }}
              height={140}
            />
            <DotMatrix
              title="Pastry orders"
              rows={weekdays}
              columns={hours}
              values={pastries}
              every={3}
            />
            <CalendarHeatmap title="Rides" data={ridesByDay} />
            <Treemap title="Orchard rows" data={orchardRows} height={180} />
          </div>
        </div>
      </Section>
    </div>
  );
}

/** Each chart's states side by side: the lists of tiles, interleaved. */
function byChart(lists: ReadonlyArray<Array<ReactNode>>): Array<ReactNode> {
  const first = lists[0] ?? [];
  return first.flatMap((_, i) => lists.map((list) => list[i]));
}

/** Every framed chart in one state, as tiles. */
function everyChart(state: ChartState): Array<ReactNode> {
  const label = (name: string) => `${name}, ${state}`;
  return [
    <SeriesChart
      key={`series-${state}`}
      title={label("Series")}
      state={state}
      data={rainfall}
      x="month"
      series={stations}
      height={120}
    />,
    <BarChart
      key={`bar-${state}`}
      title={label("Bars")}
      state={state}
      data={rides}
      x="day"
      series={docks}
      height={120}
    />,
    <DivergingBarChart
      key={`diverging-${state}`}
      title={label("Diverging bars")}
      state={state}
      data={harvestChange}
      height={120}
    />,
    <DonutChart
      key={`donut-${state}`}
      title={label("Donut")}
      state={state}
      data={plot}
      size={96}
    />,
    <FlameGraph
      key={"flame-" + state}
      state={state}
      title={label("Time spent by stage")}
      data={printWeights}
    />,
    <Treemap
      key={`treemap-${state}`}
      title={label("Treemap")}
      state={state}
      data={orchardRows}
      height={120}
    />,
    <TrendChart
      timeZone="UTC"
      key={`trend-${state}`}
      title={label("Trend")}
      state={state}
      points={riverLevel}
      format={meters}
      height={120}
    />,
    <TrendComparison
      timeZone="UTC"
      key={`comparison-${state}`}
      title={label("Trend comparison")}
      state={state}
      series={docked}
      format={formatNumber}
      height={120}
    />,
    <DotMatrix
      key={`dots-${state}`}
      title={label("Dot matrix")}
      state={state}
      rows={weekdays.slice(0, 3)}
      columns={hours.slice(0, 5)}
      values={pastries.slice(0, 3).map((row) => row.slice(0, 5))}
    />,
    <CalendarHeatmap
      key={`calendar-${state}`}
      title={label("Calendar")}
      state={state}
      data={ridesByDay.slice(-60)}
    />,
    <Sankey
      key={`sankey-${state}`}
      title={label("Sankey")}
      state={state}
      nodes={harvestNodes}
      links={harvestFlows}
      height={160}
    />,
  ];
}

/** A metric card whose number follows its sparkline as it is inspected. */
function CupsCard() {
  const [index, setIndex] = useState<number | null>(null);
  const latest = cups.length - 1;
  const at = index ?? latest;
  return (
    <MetricCard
      label="Cups of coffee"
      value={formatNumber(cups[at] ?? 0)}
      note={index === null ? "Last hour" : clock(cupStamps[at] ?? 0)}
      change={{ label: "+12%", direction: "up" }}
      chart={
        <Sparkline
          label="Cups by hour, today"
          values={cups}
          timestamps={cupStamps}
          onInspect={(next) => setIndex(next)}
        />
      }
    />
  );
}

/** Each diverging candidate, and each candidate for other, in one theme. */
function Candidates({ theme }: { theme: Theme }) {
  const tokens = (diverging: DivergingName) =>
    semanticTokens({ ...chosen, diverging }, theme);
  const base = semanticTokens(chosen, theme);
  const surfaces = ["surface-canvas", "surface-raised", "surface-sunken"].map(
    (name) => tokenValue(base, name),
  );
  const hue = neutrals[chosen.neutral].spec.hue;
  const other = (contrast: number, chroma: number) => {
    const solved = surfaces.map((surface) =>
      solveLightness(contrast, surface, chroma, hue, theme),
    );
    return hex(
      theme === "light" ? Math.min(...solved) : Math.max(...solved),
      chroma,
      hue,
    );
  };
  const otherCandidates = [
    {
      name: "Neutral at 3.2:1",
      value: other(otherMark.contrast, otherMark.chroma),
      recommended: true,
    },
    { name: "Pure gray at 3:1", value: other(3, 0), recommended: false },
    {
      name: "Neutral at 4:1",
      value: other(4, otherMark.chroma),
      recommended: false,
    },
  ];
  return (
    <ThemeScope theme={theme} xstyle={s.themePanel}>
      <span {...stylex.props(s.themeName)}>{theme}</span>
      <div {...stylex.props(s.candidates)}>
        {keysOf(divergingPairs).map((name) => {
          const set = tokens(name);
          return (
            <div
              key={name}
              {...stylex.props(s.candidate)}
              style={asVars({
                "data-rise": tokenValue(set, "data-rise"),
                "data-fall": tokenValue(set, "data-fall"),
              })}
            >
              <div {...stylex.props(s.candidateKey)}>
                <div {...stylex.props(s.candidateHead)}>
                  <span {...stylex.props(s.candidateName)}>
                    {divergingPairs[name].label}
                  </span>
                  {name === chosen.diverging && (
                    <Badge tone="accent" size="sm">
                      Recommended
                    </Badge>
                  )}
                </div>
                <Swatches
                  values={[
                    ["Rise", tokenValue(set, "data-rise")],
                    ["Fall", tokenValue(set, "data-fall")],
                    ["Accent", tokenValue(set, "accent-solid")],
                  ]}
                />
              </div>
              <DivergingBarChart
                title="Harvest against last year"
                data={harvestChange}
                format={signed(formatCompact)}
                height={150}
              />
            </div>
          );
        })}
      </div>
      <div {...stylex.props(s.candidates)}>
        {otherCandidates.map((candidate) => (
          <div
            key={candidate.name}
            {...stylex.props(s.candidate)}
            style={asVars({ "data-other": candidate.value })}
          >
            <div {...stylex.props(s.candidateKey)}>
              <div {...stylex.props(s.candidateHead)}>
                <span {...stylex.props(s.candidateName)}>{candidate.name}</span>
                {candidate.recommended && (
                  <Badge tone="accent" size="sm">
                    Recommended
                  </Badge>
                )}
              </div>
              <Swatches
                values={[
                  ["Other", candidate.value],
                  ["Series 6", tokenValue(base, "data-6")],
                ]}
              />
            </div>
            <Treemap title="Orchard rows" data={orchardRows} height={140} />
          </div>
        ))}
      </div>
    </ThemeScope>
  );
}

function Swatches({
  values,
}: {
  values: ReadonlyArray<readonly [string, string]>;
}) {
  return (
    <div {...stylex.props(s.swatches)}>
      {values.map(([name, value]) => (
        <div key={name} {...stylex.props(s.swatch)}>
          <span {...stylex.props(s.chip)} style={{ backgroundColor: value }} />
          <span>{name}</span>
          <code {...stylex.props(s.hexValue)}>{value}</code>
        </div>
      ))}
    </div>
  );
}

const week = [weekStart, weekStart + 167 * hour] as const;

function LinkedReadings() {
  const cursor = useChartCursor();
  const [range, setRange] = useState<readonly [number, number]>(week);
  const [selected, select] = useState<number | null>(null);
  const points = riverLevel.filter(([at]) => at >= range[0] && at <= range[1]);
  const reading =
    cursor.cursorTime === null
      ? points.at(-1)
      : points.find(([at]) => at === cursor.cursorTime);
  const annotations = riverMarks.map((mark) => ({
    ...mark,
    onPress: () => select(mark.start === selected ? null : mark.start),
  }));
  const reset = () => {
    setRange(week);
    select(null);
  };
  return (
    <div {...stylex.props(s.stack)}>
      <MetricCard
        headingLevel={3}
        label="Water level"
        value={reading?.[1] == null ? "—" : meters(reading[1])}
        reserveNote
        note={
          cursor.cursorTime === null ? (
            <Delta label="Latest reading" />
          ) : (
            weekday(cursor.cursorTime)
          )
        }
        chart={
          <Sparkline
            label="Hourly water level"
            {...cursor}
            timestamps={points.map(([at]) => at)}
            values={points.map(([, value]) => value)}
            timeRange={range}
            markers={annotations.map(({ start, label }) => ({
              time: start,
              label,
            }))}
            area
          />
        }
      />
      <TrendComparison
        timeZone="UTC"
        title="Gauge comparison"
        format={meters}
        formatTime={weekday}
        {...cursor}
        window={range}
        onWindowChange={setRange}
        annotations={annotations}
        series={[
          { name: "This week", points: riverLevel },
          { name: "Last week", points: riverBefore, dashed: true },
        ]}
      />
      <Button size="sm" disabled={range === week} onClick={reset}>
        Show full week
      </Button>
      <EventTimeline
        label="Gauge events"
        groups={[
          {
            label: "This week",
            events: annotations.toReversed().map((mark) => ({
              key: mark.label,
              title: mark.label,
              time: weekday(mark.start),
              onPress: mark.onPress,
              selected: selected === mark.start,
              description:
                selected === mark.start
                  ? mark.start === mark.end
                    ? "Gate raised at the town gauge"
                    : "Rain continued for 18 hours"
                  : null,
              onInspect: (active) =>
                cursor.onCursorChange(active ? mark.start : null),
            })),
          },
        ]}
      />
      <List aria-label="Intervals">
        {annotations.map((mark) => (
          <ListRow
            key={mark.start}
            title={mark.label}
            description="View six hours around the start"
            onPress={() =>
              setRange([mark.start - 3 * hour, mark.start + 3 * hour])
            }
            visual={
              <span {...stylex.props(s.mini)}>
                <Sparkline
                  label={mark.label}
                  values={riverLevel
                    .filter(([at]) => Math.abs(at - mark.start) <= 3 * hour)
                    .map(([, value]) => value)}
                  height={24}
                />
              </span>
            }
          />
        ))}
      </List>
    </div>
  );
}

const printSteps = [
  { id: "press", label: "Press" },
  { id: "finish", label: "Finishing" },
  { id: "fold", label: "Fold", parentId: "finish" },
  { id: "bind", label: "Bind", parentId: "finish" },
  { id: "pack", label: "Pack" },
];
const printTimes = printSteps.map(({ id }, i) => ({
  id,
  lane: id,
  start: [0, 36, 36, 53, 81][i] ?? 0,
  end: [36, 81, 52, 81, 92][i] ?? 0,
  tone: i === 3 ? ("warning" as const) : ("info" as const),
}));
const printWeights = [
  { frames: ["Press", "Setup"], value: 14 },
  { frames: ["Finishing", "Fold"], value: 18 },
  { frames: ["Press", "Run"], value: 40 },
  { frames: ["Finishing", "Bind", "Stitch"], value: 15 },
  { frames: ["Finishing", "Bind", "Trim"], value: 10 },
  { frames: ["Pack"], value: 12 },
  { frames: ["Finishing", "Bind"], value: 4, truncated: true },
  { frames: ["Press", "Run"], value: 6 },
];
function PrintReview() {
  const [period, choose] = useState<string | number | null>(null);
  const [key, select] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>("bind");
  const outcomes = [
    { key: "sent", label: "Sent", color: "success" },
    { key: "held", label: "Held", color: "warning" },
    { key: "reprint", label: "Reprint", color: "danger" },
  ] as const;
  const batches = Array.from({ length: 12 }, (_, index) => ({
    batch: index + 1,
    sent: index % 3,
    held: index % 4 === 1 ? 1 : 0,
    reprint: index === 8 ? 1 : 0,
  }));
  const shown = outcomes.filter((part) => !key || key === part.key);
  return (
    <div {...stylex.props(s.stack)}>
      <Legend
        label="Outcomes"
        selectedKey={key}
        onSelectionChange={select}
        items={[
          ...outcomes.map((item) => ({
            ...item,
            value: batches.reduce((sum, row) => sum + row[item.key], 0),
          })),
          {
            key: "void",
            label: "Void",
            value: 0,
            disabled: true,
            color: "muted",
          },
        ]}
      />
      <BarChart
        title="Copies by batch"
        stacked
        minTickStep={1}
        data={batches}
        x="batch"
        series={shown}
        legend={false}
        selectedX={period}
        onSelectionChange={choose}
      />
      <CountStrip
        title="Batch summary"
        data={batches}
        x="batch"
        parts={shown}
        describe={(v) => "Batch " + v}
        selectedX={period}
        onSelectionChange={choose}
      />
      <Demo title="Finishing preview">
        <LanePreview
          label="Print run with finishing detail"
          items={printTimes}
          maxRows={3}
          highlightedId={step ?? "bind"}
        />
      </Demo>
      <LaneChart
        title="Print run"
        lanes={printSteps}
        items={printTimes}
        collapsible
        selectedId={step}
        onSelectionChange={setStep}
      />
      <FlameGraph
        title="Time spent by stage"
        data={printWeights}
        format={(v) => v + " min"}
      />
    </div>
  );
}
function BreadOrders() {
  const [month, choose] = useState<string | number | null>(null);
  const [bread, select] = useState<string | null>(null);
  const row = loaves.find((item) => item.month === month) ?? loaves[0];
  if (!row) {
    return null;
  }
  const kinds = [
    { name: "Sourdough", value: row.sourdough },
    { name: "Rye", value: row.rye },
    { name: "Seeded", value: row.seeded },
  ];
  return (
    <div {...stylex.props(s.stack)}>
      <BarChart
        title="Monthly baking"
        stacked
        data={loaves}
        x="month"
        series={breads}
        selectedX={month}
        onSelectionChange={choose}
      />
      <Demo title={`Loaves in ${row.month}`}>
        <BarList
          label="Loaves by kind"
          format={formatNumber}
          items={kinds.map((item) => ({
            ...item,
            onPress: () => select(item.name),
          }))}
        />
      </Demo>
      <LaneChart
        title={bread ? `${bread} baking time` : "Baking time"}
        selectedId={bread}
        onSelectionChange={select}
        lanes={kinds.map((item) => ({
          id: item.name,
          label: item.name,
          detail: `${item.value}`,
        }))}
        items={kinds.map(({ name }, i) => ({
          id: name,
          lane: name,
          start: "2026-03-04T08:00",
          end:
            ["2026-03-04T08:45", "2026-03-04T08:35", "2026-03-04T08:30"][i] ??
            "2026-03-04T08:30",
        }))}
      />
    </div>
  );
}

const s = stylex.create({
  mini: { display: "block", width: 70 },
  page: {
    maxWidth: 1440,
    marginInline: "auto",
    paddingBlock: 40,
    paddingInline: { default: 32, "@media (max-width: 700px)": 16 },
    display: "flex",
    flexDirection: "column",
    gap: 48,
  },
  header: { display: "flex", flexDirection: "column", gap: 12 },
  h1: { fontSize: 28, lineHeight: "36px", fontWeight: 600 },
  lede: { maxWidth: 720, color: color.textSecondary },
  stack: { display: "flex", flexDirection: "column", gap: 32 },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
    gap: 12,
  },
  panel: {
    padding: { default: 20, "@media (max-width: 700px)": 12 },
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    minWidth: 0,
  },
  quarters: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(4, minmax(0, 1fr))",
      "@media (max-width: 1100px)": "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 640px)": "minmax(0, 1fr)",
    },
    gap: 24,
    alignItems: "start",
  },
  thirds: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 900px)": "minmax(0, 1fr)",
    },
    gap: 24,
    alignItems: "start",
  },
  themePanel: {
    padding: { default: 20, "@media (max-width: 700px)": 12 },
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: 20,
  },
  themeName: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  candidates: { display: "flex", flexDirection: "column", gap: 24 },
  // The candidate's name and swatches beside a chart drawn in its colors.
  candidate: {
    display: "grid",
    gridTemplateColumns: {
      default: "150px minmax(0, 1fr)",
      "@media (max-width: 640px)": "minmax(0, 1fr)",
    },
    gap: 16,
    alignItems: "start",
  },
  candidateKey: { display: "flex", flexDirection: "column", gap: 8 },
  candidateHead: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 4,
  },
  candidateName: { fontWeight: 500 },
  swatches: { display: "flex", flexDirection: "column", gap: 4 },
  swatch: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textSecondary,
  },
  chip: { width: 16, height: 16, borderRadius: 4, flexShrink: 0 },
  hexValue: { marginInlineStart: "auto", color: color.textMuted },
});
