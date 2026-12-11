import {
  Button,
  Calendar,
  DatePicker,
  DateRangePicker,
  Dialog,
  Field,
  Icon,
  MonthCalendar,
  MonthPicker,
  RangeCalendar,
  Sheet,
  today,
} from "@dxnter/ui";
import { iconChevronDown } from "@dxnter/ui/icons";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Section } from "../workbench.tsx";
import { Demo, Fields, Rules, Themes } from "./frame.tsx";

// Calendar, MonthCalendar and the date pickers in every state. The dates are
// invented and placed around today, so the today mark always shows.

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
/** Today shifted by days, as an ISO date. */
const shift = (days: number) => {
  const date = new Date(`${today()}T00:00`);
  date.setDate(date.getDate() + days);
  return iso(date);
};
/** A month from now, as an ISO month. */
const monthAway = (months: number) => {
  const date = new Date(`${today()}T00:00`);
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  return iso(date).slice(0, 7);
};

// Days with something on them: an invented, uneven spread around today.
const marked = new Set(
  [-24, -20, -19, -13, -9, -6, -5, -2, 3, 8, 12].map(shift),
);
// Days already taken, for unavailable dates.
const taken = new Set([shift(4), shift(5), shift(11)]);
// Months with nothing in them, for MonthCalendar's unavailable months.
const empty = new Set([monthAway(-2), monthAway(-5), monthAway(-6)]);
// Entries in each of the last 18 months, newest first: invented counts.
const entries = [
  9, 23, 14, 0, 31, 18, 7, 26, 12, 4, 19, 28, 15, 6, 21, 11, 3, 17,
];
const busiest = Math.max(...entries);
const entryCounts = new Map(
  entries.map((count, index) => [monthAway(-index), count]),
);
const describeEntries = (value: string) => {
  const count = entryCounts.get(value);
  if (count === undefined) {
    return null;
  }
  return {
    label: count === 1 ? "1 entry" : `${count} entries`,
    meter: count / busiest,
  };
};
const weekend = (date: string) => {
  const weekday = new Date(`${date}T00:00`).getDay();
  return weekday === 0 || weekday === 6;
};

export function DateSections() {
  return (
    <>
      <Section
        title="Calendar"
        note="A month grid for one date or a range. Arrow keys move by day and week, Page Up and Page Down by month, with Shift by year, Home and End to the ends of the week; the grid is one tab stop. Weekday names and the first day of the week come from the locale. Swipe sideways on a touch screen to page."
      >
        <Themes>
          <div {...stylex.props(s.wrap)}>
            <Demo title="Selected, today and marked days">
              <Calendar
                defaultValue={shift(-6)}
                isDateMarked={(date) => marked.has(date)}
                markLabel="Has notes"
                aria-label="Notes"
              />
            </Demo>
            <Demo title="Min and max, weekends and taken days unavailable">
              <Calendar
                min={shift(-3)}
                max={shift(16)}
                isDateUnavailable={(date) => weekend(date) || taken.has(date)}
                aria-label="Delivery day"
              />
            </Demo>
            <Demo title="Range">
              <RangeCalendar
                defaultValue={{ start: shift(-2), end: shift(6) }}
                aria-label="Trip"
              />
            </Demo>
            <Demo title="Disabled">
              <Calendar defaultValue={shift(2)} disabled aria-label="Closed" />
            </Demo>
          </div>
        </Themes>
        <Demo title="Two months, choosing a range that cannot cross a taken day">
          <Themes>
            <RangeCalendar
              visibleMonths={2}
              isDateUnavailable={(date) => taken.has(date)}
              isDateMarked={(date) => marked.has(date)}
              markLabel="Has notes"
              aria-label="Booking"
            />
          </Themes>
        </Demo>
        <Rules
          rules={[
            "Show a calendar when the day of the week or the nearby dates matter; a known date like a birthday is quicker typed.",
            "Mark days that have something on them with isDateMarked, and say what a mark means with markLabel.",
            "Mark unavailable days rather than hiding them, so the month keeps its shape.",
            "Two months suit ranges on wide screens; phones get one month and swipe.",
          ]}
        />
      </Section>

      <Section
        title="Month calendar and month picker"
        note="A year of months for jumping through history. The year steps with the arrows, the grid moves by arrow keys across years, and Page Up and Page Down move a year. The year heading opens every year in reach, so a month ten years back is two presses away. Months outside the range are out of reach; months with nothing in them can be reached but not chosen. A month can carry a short line and a meter, such as its entry count. The picker opens it from a button and closes on a choice."
      >
        <Themes>
          <div {...stylex.props(s.wrap)}>
            <Demo title="Inline, with empty months">
              <MonthCalendar
                defaultValue={monthAway(-1)}
                min={monthAway(-20)}
                max={monthAway(0)}
                isMonthUnavailable={(value) => empty.has(value)}
                aria-label="Archive month"
              />
            </Demo>
            <Demo title="From a button">
              <div {...stylex.props(s.column)}>
                <MonthPicker
                  defaultValue={monthAway(0)}
                  max={monthAway(0)}
                  isMonthUnavailable={(value) => empty.has(value)}
                />
                <MonthPicker size="sm" placeholder="Any month" />
              </div>
            </Demo>
            <Demo title="As a heading">
              <HeadingPicker />
            </Demo>
            <Demo title="With entry counts">
              <MonthCalendar
                defaultValue={monthAway(-1)}
                min={monthAway(-17)}
                max={monthAway(0)}
                isMonthUnavailable={(value) => entryCounts.get(value) === 0}
                describeMonth={describeEntries}
                aria-label="Journal month"
              />
            </Demo>
            <Demo title="Ten years back: open the year heading">
              <MonthPicker
                defaultValue={monthAway(0)}
                min={monthAway(-126)}
                max={monthAway(0)}
              />
            </Demo>
            <Demo title="Filling a sheet or a dialog">
              <div {...stylex.props(s.column)}>
                <Sheet
                  side="bottom"
                  trigger={<Button>In a sheet</Button>}
                  title="Journal month"
                >
                  <MonthCalendar
                    fill
                    defaultValue={monthAway(-1)}
                    max={monthAway(0)}
                    describeMonth={describeEntries}
                  />
                </Sheet>
                <Dialog
                  trigger={<Button>In a dialog</Button>}
                  title="Journal month"
                >
                  <MonthCalendar
                    fill
                    defaultValue={monthAway(-1)}
                    max={monthAway(0)}
                  />
                </Dialog>
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Use a month picker to move a long, dated list to a month, not to fill in a form field.",
            "The trigger names the month on screen, so it doubles as the heading.",
            "Disable months with nothing in them instead of leaving them out.",
            "Say what a month holds in describeMonth's label; the meter only draws it.",
            "Pass fill to a calendar in an app's own sheet or dialog; a picker's sheet does it for you.",
          ]}
        />
      </Section>

      <Section
        title="Date pickers"
        note="A control box like Select's that opens the calendar below it, or in a sheet on phones. Inside a Field it takes the label, description, disabled state and error; choosing closes it and returns focus."
      >
        <Themes>
          <Fields>
            <Field label="Start date">
              <DatePicker placeholder="Choose a date" />
            </Field>
            <Field
              label="Due date"
              description="Reminders start a week before."
            >
              <DatePicker
                defaultValue={shift(9)}
                min={today()}
                isDateMarked={(date) => marked.has(date)}
                markLabel="Has notes"
              />
            </Field>
            <Field label="Review date" error="Choose a date after the start.">
              <DatePicker defaultValue={shift(-3)} />
            </Field>
            <Field label="Created" disabled>
              <DatePicker defaultValue={shift(-40)} />
            </Field>
            <Field label="Closed on" description="Set when the case closed.">
              <DatePicker defaultValue={shift(-12)} readOnly />
            </Field>
            <Field label="Stay">
              <DateRangePicker
                visibleMonths={2}
                defaultValue={{ start: shift(14), end: shift(18) }}
                isDateUnavailable={(date) => taken.has(date)}
              />
            </Field>
          </Fields>
        </Themes>
        <Rules
          rules={[
            "Label the field with what the date is for: Due date, not Date.",
            "Set min and max when dates outside them would be rejected anyway.",
            "Say why a date is wrong in the field's error, in a sentence.",
          ]}
        />
      </Section>
    </>
  );
}

// A month heading that opens the picker: the trigger is the heading's text.
function HeadingPicker() {
  const [value, setValue] = useState(monthAway(0));
  const label = new Date(`${value}-01T00:00`).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  return (
    <h3 {...stylex.props(s.heading)}>
      <MonthPicker
        value={value}
        onValueChange={setValue}
        max={monthAway(0)}
        trigger={
          <Button variant="ghost" xstyle={s.headingButton}>
            {label}
            <Icon icon={iconChevronDown} size="sm" />
          </Button>
        }
      />
    </h3>
  );
}

const s = stylex.create({
  wrap: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 32,
  },
  column: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 12,
  },
  heading: {
    margin: 0,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
    color: color.textPrimary,
  },
  headingButton: {
    marginInlineStart: -12,
    fontSize: "inherit",
    lineHeight: "inherit",
    fontWeight: "inherit",
    color: color.textPrimary,
  },
});
