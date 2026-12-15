"use client";

import * as stylex from "@stylexjs/stylex";

import { useToday } from "./calendar.tsx";
import { dateFormatting, isoOfDay, parseDay, partsOf } from "./dates.ts";
import type { DateFormatting, Day, IsoDate } from "./dates.ts";
import { color } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

export interface RelativeDateProps {
  /** The date, as `"2026-12-10"`. An empty or invalid one renders nothing. */
  date: IsoDate;
  /**
   * `due` is a date something has to be done by: past it, the date reads
   * "2 days late" in the danger tone, and on the day it reads "Today" in the
   * warning tone. `plain` is any other date, in the surrounding text color.
   * @default "plain"
   */
  kind?: "due" | "plain";
  /**
   * Today, as `"2026-12-10"`, for a page that must render the same
   * everywhere, such as a fixture or a test. Defaults to the person's own
   * today, which a server cannot know: a page rendered there shows the date
   * until it runs in the browser.
   */
  now?: IsoDate;
  /**
   * How many days either side of today read as words, such as "In 3 days".
   * Further off, the date shows: "Dec 30", with the year when it is not
   * this year's. A late due date always reads as days late.
   * @default 7
   */
  threshold?: number;
  /** Formats the date and its words; defaults to the runtime's locale. */
  locale?: string;
  xstyle?: stylex.StyleXStyles;
}

/** How a date reads against today, and the tone it takes. */
interface Reading {
  words: string;
  /** Whether the words name the date only by its distance from today. */
  relative: boolean;
  tone: "danger" | "warning" | null;
}

const daysLate = (days: number) =>
  days === 1 ? "1 day late" : `${days} days late`;

function read(
  day: Day,
  today: Day | null,
  kind: "due" | "plain",
  threshold: number,
  format: DateFormatting,
): Reading {
  if (today === null) {
    return { words: format.date(day), relative: false, tone: null };
  }
  const distance = day - today;
  if (kind === "due" && distance < 0) {
    return { words: daysLate(-distance), relative: true, tone: "danger" };
  }
  if (Math.abs(distance) <= threshold) {
    const tone = kind === "due" && distance === 0 ? "warning" : null;
    return { words: format.relativeDays(distance), relative: true, tone };
  }
  const sameYear = partsOf(day).year === partsOf(today).year;
  return {
    words: sameYear ? format.monthDay(day) : format.date(day),
    relative: false,
    tone: null,
  };
}

/**
 * A date that says where it stands against today: "Today", "Tomorrow" or
 * "In 3 days" while it is close, the date itself while it is far off, and,
 * for a due date that has passed, "2 days late" in the danger tone. It is a
 * `<time>` element, and a screen reader hears the full date after the words.
 */
export function RelativeDate({
  date,
  kind = "plain",
  now,
  threshold = 7,
  locale,
  xstyle,
}: RelativeDateProps) {
  const browserToday = useToday();
  const day = parseDay(date);
  if (day === null) {
    return null;
  }
  const today = now === undefined ? browserToday : parseDay(now);
  const format = dateFormatting(locale);
  const reading = read(day, today, kind, Math.max(0, threshold), format);
  return (
    <time
      dateTime={isoOfDay(day)}
      {...stylex.props(
        s.date,
        reading.tone !== null && tones[reading.tone],
        xstyle,
      )}
    >
      {reading.words}
      {reading.relative && (
        <span {...stylex.props(visuallyHidden.text)}>
          , {format.fullDate(day)}
        </span>
      )}
    </time>
  );
}

const s = stylex.create({
  date: {
    position: "relative",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
});

const tones = stylex.create({
  danger: { color: color.dangerText },
  warning: { color: color.warningText },
});
