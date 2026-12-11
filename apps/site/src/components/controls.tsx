import {
  Button,
  Field,
  IconButton,
  NumberField,
  SearchField,
  Segment,
  SegmentedControl,
  Slider,
} from "@dxnter/ui";
import type { ControlSize } from "@dxnter/ui";
import {
  iconArrowRight,
  iconExternalLink,
  iconLayoutGrid,
  iconList,
  iconPause,
  iconPlay,
  iconRows3,
  iconVolume2,
} from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";
import type { SubmitEvent } from "react";

import { Section } from "../workbench.tsx";
import { titles } from "./fixtures.tsx";
import { Demo, Fields, Rules, Themes } from "./frame.tsx";

// SegmentedControl, Slider, NumberField, SearchField and Button as a link,
// in every state that applies. Every name and number here is invented.

const sizes: ReadonlyArray<ControlSize> = ["sm", "md", "lg"];
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Seconds as m:ss or h:mm:ss. */
function clock(seconds: number) {
  const whole = Math.max(0, Math.round(seconds));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

// An invented 48-minute episode: its parts, and a recap to pick out.
const runtime = 48 * 60;
const parts = [
  { start: 0, name: "Cold open" },
  { start: 4 * 60, name: "The harbor" },
  { start: 19 * 60, name: "Night crossing" },
  { start: 33 * 60, name: "Landfall" },
  { start: 45 * 60, name: "Credits" },
];
const partAt = (seconds: number) =>
  [...parts].reverse().find((part) => part.start <= seconds)?.name;

// An invented history of five years, one value per month, newest at the top.
const months = Array.from({ length: 60 }, (_, i) => {
  const date = new Date(Date.UTC(2022, i, 1));
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
});

export function ControlSections() {
  return (
    <>
      <SegmentedSection />
      <SliderSection />
      <NumberFieldSection />
      <SearchFieldSection />
      <LinkButtonSection />
    </>
  );
}

function SegmentedSection() {
  const [period, setPeriod] = useState("this");
  return (
    <Section
      title="Segmented control"
      note="One value from two to seven short options, every option in view: a period, a kind of item, a day. It is a radio group, so Tab reaches the chosen option and the arrow keys move the choice. To switch between views that each have a panel, use segmented Tabs."
    >
      <Themes>
        <div {...stylex.props(s.stack)}>
          <Demo title="In a sticky filter bar">
            <div {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.filterBar)}>
                <SegmentedControl
                  label="Period"
                  size="sm"
                  value={period}
                  onValueChange={setPeriod}
                >
                  <Segment value="this">This year</Segment>
                  <Segment value="last">Last year</Segment>
                  <Segment value="all">All time</Segment>
                </SegmentedControl>
                <SegmentedControl label="Show" size="sm" defaultValue="all">
                  <Segment value="all">Everything</Segment>
                  <Segment value="films">Films</Segment>
                  <Segment value="series">Series</Segment>
                </SegmentedControl>
                <Button size="sm" variant="ghost">
                  Reset
                </Button>
              </div>
              {titles.map((title) => (
                <div key={title.id} {...stylex.props(s.listRow)}>
                  <span>{title.title}</span>
                  <span {...stylex.props(s.muted)}>{title.year}</span>
                </div>
              ))}
            </div>
          </Demo>
          <Demo title="Seven days, stretched across a phone">
            <SegmentedControl label="Day" stretch defaultValue="Wed">
              {days.map((day) => (
                <Segment key={day} value={day}>
                  {day}
                </Segment>
              ))}
            </SegmentedControl>
          </Demo>
          <Demo title="Stretched, in a slot that sizes to its content">
            <div {...stylex.props(s.end)}>
              <span>Lessons</span>
              <div>
                <SegmentedControl label="Term" stretch defaultValue="1">
                  <Segment value="1">Spring term</Segment>
                  <Segment value="2">Summer term</Segment>
                </SegmentedControl>
              </div>
            </div>
          </Demo>
          <Fields>
            <Demo title="Icons only">
              <SegmentedControl label="Layout" defaultValue="grid">
                <Segment value="grid" icon={iconLayoutGrid} aria-label="Grid" />
                <Segment value="list" icon={iconList} aria-label="List" />
                <Segment value="rows" icon={iconRows3} aria-label="Rows" />
              </SegmentedControl>
            </Demo>
            <Demo title="Icons and labels">
              <SegmentedControl label="Layout" defaultValue="list">
                <Segment value="grid" icon={iconLayoutGrid}>
                  Grid
                </Segment>
                <Segment value="list" icon={iconList}>
                  List
                </Segment>
              </SegmentedControl>
            </Demo>
            <Demo title="Nothing chosen yet">
              <SegmentedControl label="Rating">
                <Segment value="up">Liked</Segment>
                <Segment value="down">Disliked</Segment>
              </SegmentedControl>
            </Demo>
            <Demo title="A disabled option">
              <SegmentedControl label="Plan" defaultValue="month">
                <Segment value="month">Monthly</Segment>
                <Segment value="year">Yearly</Segment>
                <Segment value="life" disabled>
                  Lifetime
                </Segment>
              </SegmentedControl>
            </Demo>
            <Demo title="Disabled">
              <SegmentedControl label="Plan" defaultValue="year" disabled>
                <Segment value="month">Monthly</Segment>
                <Segment value="year">Yearly</Segment>
              </SegmentedControl>
            </Demo>
          </Fields>
          <Demo title="Sizes, beside a button of the same size">
            <div {...stylex.props(s.column)}>
              {sizes.map((size) => (
                <div key={size} {...stylex.props(s.row)}>
                  <SegmentedControl
                    label={`Period, ${size}`}
                    size={size}
                    defaultValue="week"
                  >
                    <Segment value="day">Day</Segment>
                    <Segment value="week">Week</Segment>
                    <Segment value="month">Month</Segment>
                  </SegmentedControl>
                  <Button size={size}>Export</Button>
                </div>
              ))}
            </div>
          </Demo>
        </div>
      </Themes>
      <Rules
        rules={[
          "Use a segmented control to choose a value: a filter, a period, a unit. Use segmented Tabs only when each option shows its own panel.",
          "Two to seven options, a word or two each. More than that, or longer labels, wants a Select.",
          "Stretch it when it is the only control in its row, such as a day picker on a phone.",
          "Name an option that shows only its icon with aria-label.",
        ]}
      />
    </Section>
  );
}

function SliderSection() {
  const [volume, setVolume] = useState(60);
  const [position, setPosition] = useState(14 * 60 + 5);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) {
      return;
    }
    const timer = setInterval(
      () => setPosition((at) => (at >= runtime ? 0 : at + 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [playing]);
  const [month, setMonth] = useState(months.length - 1);
  return (
    <Section
      title="Slider"
      note="A value, or a range between two thumbs, along a track. Arrow keys step, Page keys and Shift take large steps, Home and End go to the ends. On a touch screen a horizontal slider leaves vertical swipes to the page; a vertical one takes every touch, as a scrubber down a list does."
    >
      <Themes>
        <div {...stylex.props(s.stack)}>
          <Demo title="Media scrubber: loaded ahead, parts, the time under the pointer">
            <div {...stylex.props(s.player)}>
              <Slider
                aria-label="Position"
                max={runtime}
                value={position}
                onValueChange={setPosition}
                secondaryValue={Math.min(runtime, position + 150)}
                spans={[{ start: 0, end: 4 * 60 }]}
                marks={parts.slice(1).map((part) => part.start)}
                formatValue={clock}
                readout="none"
                largeStep={60}
                pointerReadout={(at) => (
                  <span {...stylex.props(s.preview)}>
                    <span>{clock(at)}</span>
                    <span {...stylex.props(s.muted)}>{partAt(at)}</span>
                  </span>
                )}
              />
              <div {...stylex.props(s.times)}>
                <span>{clock(position)}</span>
                <span {...stylex.props(s.muted)}>{partAt(position)}</span>
                <span {...stylex.props(s.grow)} />
                <span>−{clock(runtime - position)}</span>
              </div>
              <div {...stylex.props(s.row)}>
                <IconButton
                  label={playing ? "Pause" : "Play"}
                  icon={playing ? iconPause : iconPlay}
                  variant="primary"
                  round
                  onClick={() => setPlaying((on) => !on)}
                />
                <span {...stylex.props(s.volume)}>
                  <IconButton label="Mute" icon={iconVolume2} size="sm" />
                  {/* A setting beside the picture takes the neutral fill:
                      white on dark, as a phone's own volume. */}
                  <Slider
                    aria-label="Volume"
                    size="sm"
                    tone="neutral"
                    value={volume}
                    onValueChange={setVolume}
                    format={{ style: "unit", unit: "percent" }}
                  />
                </span>
              </div>
            </div>
          </Demo>
          <Fields>
            <Field
              label="Volume"
              description="The readout shows while dragging, hovered or focused."
            >
              <Slider
                defaultValue={40}
                format={{ style: "unit", unit: "percent" }}
              />
            </Field>
            <Field label="Price range">
              <Slider
                defaultValue={[20, 80]}
                min={0}
                max={200}
                step={5}
                minStepsBetweenValues={2}
                format={{
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 0,
                }}
              />
            </Field>
            <Field label="Text size">
              <Slider
                defaultValue={2}
                min={0}
                max={4}
                marks={[
                  { value: 0, label: "XS" },
                  { value: 1, label: "S" },
                  { value: 2, label: "M" },
                  { value: 3, label: "L" },
                  { value: 4, label: "XL" },
                ]}
                formatValue={(v) =>
                  ["Extra small", "Small", "Medium", "Large", "Extra large"][
                    v
                  ] ?? ""
                }
              />
            </Field>
            <Field
              label="Brightness"
              description="Fixed while the display is off."
              disabled
            >
              <Slider defaultValue={70} />
            </Field>
          </Fields>
          <div {...stylex.props(s.row, s.top)}>
            <Demo title="Vertical scrubber down a long list">
              <div {...stylex.props(s.timelineBox)}>
                <div {...stylex.props(s.timelineList)}>
                  <span {...stylex.props(s.timelineNow)}>{months[month]}</span>
                  <span {...stylex.props(s.muted)}>
                    Drag the track, or focus it and use the arrow keys.
                  </span>
                </div>
                <Slider
                  aria-label="Month"
                  orientation="vertical"
                  size="sm"
                  min={0}
                  max={months.length - 1}
                  value={month}
                  onValueChange={setMonth}
                  largeStep={12}
                  readout="none"
                  formatValue={(i) => months[i] ?? ""}
                  marks={[0, 12, 24, 36, 48].map((i) => ({
                    value: i,
                    label: String(2022 + i / 12),
                  }))}
                  pointerReadout={(i) => months[i]}
                />
              </div>
            </Demo>
            <Demo title="Sizes">
              <div {...stylex.props(s.sizes)}>
                {(["sm", "md", "lg"] as const).map((size) => (
                  <Slider
                    key={size}
                    aria-label={`Level, ${size}`}
                    size={size}
                    defaultValue={50}
                  />
                ))}
              </div>
            </Demo>
          </div>
        </div>
      </Themes>
      <Rules
        rules={[
          "Use a slider where the exact number matters less than the position, such as volume or a place in a video. Where it matters, use a number field.",
          "Give it a name, and write the value the way people read it (1:02:15, 40%) with formatValue or format.",
          "Label only the marks people steer by: the ends, or each year.",
        ]}
      />
    </Section>
  );
}

function NumberFieldSection() {
  return (
    <Section
      title="Number field"
      note="A number with buttons to step it. Arrow keys step, Shift and the Page keys take large steps, Home and End go to the limits, and the buttons repeat while held. Intl options write units and signs and stay editable; formatValue writes any text and is changed only by the buttons and keys."
    >
      <Themes>
        <div {...stylex.props(s.stack)}>
          <Fields>
            <Field label="Guests" description="Up to 12.">
              <NumberField defaultValue={4} min={1} max={12} />
            </Field>
            <Field label="Subtitle delay">
              <NumberField
                defaultValue={0.5}
                step={0.1}
                min={-5}
                max={5}
                locale="en-US"
                format={{
                  signDisplay: "exceptZero",
                  style: "unit",
                  unit: "second",
                  unitDisplay: "narrow",
                  minimumFractionDigits: 1,
                }}
              />
            </Field>
            <Field label="Speed">
              <NumberField
                defaultValue={1.25}
                min={0.5}
                max={2}
                step={0.25}
                formatValue={(speed) => `${speed}×`}
              />
            </Field>
            <Field label="Text size">
              <NumberField
                defaultValue={1}
                min={0}
                max={3}
                formatValue={(i) =>
                  ["Small", "Medium", "Large", "Largest"][i] ?? ""
                }
              />
            </Field>
            <Field label="Seats" error="Book at most 8 seats at a time.">
              <NumberField defaultValue={10} min={1} />
            </Field>
            <Field label="Copies" description="Set by the plan." disabled>
              <NumberField defaultValue={3} />
            </Field>
            <Field label="Retries">
              <NumberField defaultValue={2} readOnly />
            </Field>
            <Field label="Budget">
              <NumberField
                placeholder="No limit"
                step={50}
                min={0}
                locale="en-US"
                format={{
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 0,
                }}
              />
            </Field>
          </Fields>
          <Demo title="Sizes">
            <div {...stylex.props(s.row)}>
              {sizes.map((size) => (
                <div key={size} {...stylex.props(s.narrow)}>
                  <NumberField
                    size={size}
                    aria-label={`Quantity, ${size}`}
                    defaultValue={2}
                    min={0}
                  />
                </div>
              ))}
            </div>
          </Demo>
        </div>
      </Themes>
      <Rules
        rules={[
          "Use a number field when the exact number matters and is small; use a slider when the position matters more.",
          "Set min and max whenever the value has limits, so the buttons stop there.",
          "Write units with format, not in the label: “+0.5s”, not “Delay (seconds)”.",
        ]}
      />
    </Section>
  );
}

function SearchFieldSection() {
  const [searched, setSearched] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (query === "") {
      return;
    }
    const timer = setTimeout(() => setLoading(false), 900);
    return () => clearTimeout(timer);
  }, [query]);
  const search = (value: string) => {
    setQuery(value);
    setLoading(value !== "");
  };
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("q");
    setSearched(typeof value === "string" ? value : null);
  };
  return (
    <Section
      title="Search field"
      note="A search icon, the text and, once there is text, a clear button. Escape clears it. Inside a form, Enter or a phone keyboard's Search key submits, and on a touch screen the keyboard then goes away, as it does when the page is dragged."
    >
      <Themes>
        <div {...stylex.props(s.stack)}>
          <Fields>
            <form onSubmit={submit} {...stylex.props(s.form)}>
              <Field
                label="Search projects"
                description={
                  searched === null
                    ? "Press Enter to search."
                    : `Searched for “${searched}”.`
                }
              >
                <SearchField name="q" placeholder="Name, owner or tag" />
              </Field>
            </form>
            <Field label="Search people" description="Searches as you type.">
              <SearchField
                value={query}
                onValueChange={search}
                loading={loading}
                placeholder="Type a name"
              />
            </Field>
            <Field
              label="Search archive"
              error="The archive is offline. Try again shortly."
            >
              <SearchField defaultValue="spring review" />
            </Field>
            <Field label="Search billing" disabled>
              <SearchField defaultValue="March" />
            </Field>
          </Fields>
          <Demo title="Sizes">
            <div {...stylex.props(s.row)}>
              {sizes.map((size) => (
                <div key={size} {...stylex.props(s.sized)}>
                  <SearchField
                    size={size}
                    aria-label={`Search, ${size}`}
                    placeholder={`Search, ${size}`}
                  />
                </div>
              ))}
            </div>
          </Demo>
        </div>
      </Themes>
      <Rules
        rules={[
          "Name it for what it searches: Search projects, not Search.",
          "Show loading in the field while results are on their way, and keep the old results in place until the new ones arrive.",
        ]}
      />
    </Section>
  );
}

function LinkButtonSection() {
  const [title] = titles;
  return (
    <Section
      title="Button as a link"
      note="With href, Button and IconButton are links drawn as buttons, through renderLink for a router's link. A disabled link has no address and reports itself disabled; a loading one keeps focus and ignores clicks. Extra large and round sizes are for media controls."
    >
      <Themes>
        <div {...stylex.props(s.stack)}>
          <Demo title="Links">
            <div {...stylex.props(s.row)}>
              <Button href="#play" variant="primary" icon={iconPlay}>
                Play
              </Button>
              <Button href="#details" icon={iconArrowRight}>
                Details
              </Button>
              <Button
                href="#tickets"
                variant="ghost"
                target="_blank"
                rel="noreferrer"
                icon={iconExternalLink}
              >
                Tickets
              </Button>
              <Button href="#play" variant="primary" disabled>
                Unavailable
              </Button>
              <Button href="#play" loading>
                Preparing
              </Button>
              <IconButton
                href="#play"
                label="Play"
                icon={iconPlay}
                variant="secondary"
                round
              />
            </div>
          </Demo>
          <Demo title="Extra large, over artwork">
            <div {...stylex.props(s.row)}>
              <div
                {...stylex.props(s.art)}
                style={{
                  // oxlint-disable-next-line ivy/color-literal -- fixture artwork, not interface color
                  backgroundImage: `linear-gradient(160deg, oklch(0.62 0.12 ${title?.hue ?? 28}), oklch(0.28 0.08 ${(title?.hue ?? 28) + 40}))`,
                }}
              >
                <IconButton
                  href="#play"
                  label={`Play ${title?.title ?? ""}`}
                  icon={iconPlay}
                  size="xl"
                  round
                  variant="secondary"
                />
              </div>
              <Button size="xl" variant="primary" icon={iconPlay} round>
                Resume
              </Button>
              <Button size="xl" icon={iconPlay}>
                Play from start
              </Button>
              <IconButton label="Pause" icon={iconPause} size="xl" round />
              <Button size="xl" variant="primary" disabled>
                Play
              </Button>
            </div>
          </Demo>
        </div>
      </Themes>
      <Rules
        rules={[
          "If it goes somewhere, give it href: it is a link, opens in a new tab with a modifier, and shows its address.",
          "Pass the router's link through renderLink, the same function AppShell takes.",
          "Use extra large only for media controls, such as play over artwork; everywhere else stay at sm, md or lg.",
        ]}
      />
    </Section>
  );
}

const s = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: 20, minWidth: 0 },
  column: { display: "flex", flexDirection: "column", gap: 12 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 },
  top: { alignItems: "flex-start", gap: 32 },
  sized: { width: 200 },
  narrow: { width: 140 },
  muted: { color: color.textMuted },
  grow: { flexGrow: 1 },
  end: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  form: { display: "contents" },
  scroller: {
    height: 220,
    overflowY: "auto",
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  filterBar: {
    position: "sticky",
    top: 0,
    zIndex: 1,
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    padding: 8,
    backgroundColor: color.surfaceCanvas,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  listRow: {
    display: "flex",
    justifyContent: "space-between",
    paddingBlock: 10,
    paddingInline: 12,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  player: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    paddingTop: 40,
    paddingInline: 4,
  },
  times: {
    display: "flex",
    gap: 8,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontVariantNumeric: "tabular-nums",
  },
  preview: { display: "flex", flexDirection: "column", alignItems: "center" },
  volume: { display: "flex", alignItems: "center", gap: 4, width: 160 },
  timelineBox: {
    display: "flex",
    gap: 12,
    height: 260,
    paddingBlock: 8,
  },
  timelineList: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    width: 180,
  },
  timelineNow: { fontWeight: 600 },
  sizes: { display: "flex", flexDirection: "column", gap: 16, width: 220 },
  art: {
    display: "grid",
    placeItems: "center",
    width: 200,
    aspectRatio: "16 / 9",
    borderRadius: radius.card,
  },
});
