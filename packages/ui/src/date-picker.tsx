"use client";

import { Field as BaseField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useId, useState } from "react";

import { CalendarPopover } from "./calendar-popover.tsx";
import type { PickerPresentation } from "./calendar-popover.tsx";
import { Calendar, RangeCalendar } from "./calendar.tsx";
import type { CalendarProps } from "./calendar.tsx";
import { control, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import { dateFormatting, parseDay } from "./dates.ts";
import type { DateRange, IsoDate, IsoMonth } from "./dates.ts";
import { focus } from "./focus.ts";
import { iconCalendar } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { color } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

// A date, or a range, chosen from a calendar in a popover, or in a sheet on a
// phone. The trigger is a control box like Select's, so it lines up with
// inputs in a form, and inside a Field it takes the field's label,
// description, disabled state and error.

type PickerCalendarProps = Pick<
  CalendarProps,
  | "min"
  | "max"
  | "isDateUnavailable"
  | "isDateMarked"
  | "markLabel"
  | "visibleMonths"
  | "firstDayOfWeek"
  | "locale"
>;

interface PickerSharedProps extends PickerCalendarProps {
  /**
   * The first month the calendar shows when it opens, as `"2026-06"`, in
   * place of the month of the value, or of today. Give it to a picker whose
   * dates lie in another month. The calendar opens in the browser, which
   * knows today, so it is drawn at once with or without it.
   */
  defaultMonth?: IsoMonth;
  /** Shown until a date is chosen. */
  placeholder?: string;
  /**
   * Matches Button's sizes, so controls in a row line up.
   * @default "md"
   */
  size?: ControlSize;
  disabled?: boolean;
  /** Shows the value but does not open. */
  readOnly?: boolean;
  /** Names the control when no `Field` label does. */
  "aria-label"?: string;
  /**
   * How the calendar opens: `popover` below the control, `sheet` from the
   * bottom of the screen, or `auto`, a sheet on phones and a popover
   * elsewhere. A sheet shows one month, at the sheet's full width.
   * @default "auto"
   */
  presentation?: PickerPresentation;
  xstyle?: stylex.StyleXStyles;
}

export interface DatePickerProps extends PickerSharedProps {
  /** The chosen date, as `"2026-12-10"`. Pass `null` for none. */
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onValueChange?: (value: IsoDate) => void;
  /** Submits the date with a form, as `2026-12-10`, under this name. */
  name?: string;
}

/**
 * One date, chosen from a calendar that opens below the control. Choosing a
 * date closes the calendar and returns focus to the control.
 */
export function DatePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  name,
  placeholder,
  size = "md",
  disabled = false,
  readOnly = false,
  "aria-label": ariaLabel,
  presentation = "auto",
  xstyle,
  ...calendar
}: DatePickerProps) {
  const [value, setValue] = useControlled(valueProp, defaultValue);
  const [open, setOpen] = useState(false);
  const day = parseDay(value);
  const format = dateFormatting(calendar.locale);
  return (
    <CalendarPopover
      open={open}
      onOpenChange={(next) => setOpen(next && !readOnly)}
      label="Choose a date"
      presentation={presentation}
      trigger={
        <Trigger
          text={day === null ? placeholder : format.date(day)}
          input={{ name, value: day === null ? "" : (value ?? "") }}
          size={size}
          open={open}
          disabled={disabled}
          readOnly={readOnly}
          ariaLabel={ariaLabel}
          xstyle={xstyle}
        />
      }
    >
      <Calendar
        {...calendar}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          setOpen(false);
          onValueChange?.(next);
        }}
      />
    </CalendarPopover>
  );
}

export interface DateRangePickerProps extends PickerSharedProps {
  /** The chosen range. Pass `null` for none. */
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  /** Called once both ends are chosen, with `start` on or before `end`. */
  onValueChange?: (value: DateRange) => void;
  /** Submits the start date with a form under this name. */
  startName?: string;
  /** Submits the end date with a form under this name. */
  endName?: string;
}

/**
 * A range of dates, chosen from a calendar that opens below the control: the
 * first date pressed starts the range and the second ends it and closes the
 * calendar. Set `visibleMonths={2}` to show two months on wide screens.
 */
export function DateRangePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  startName,
  endName,
  placeholder,
  size = "md",
  disabled = false,
  readOnly = false,
  "aria-label": ariaLabel,
  presentation = "auto",
  xstyle,
  ...calendar
}: DateRangePickerProps) {
  const [value, setValue] = useControlled(valueProp, defaultValue);
  const [open, setOpen] = useState(false);
  const start = parseDay(value?.start);
  const end = parseDay(value?.end);
  const format = dateFormatting(calendar.locale);
  const chosen = start !== null && end !== null;
  return (
    <CalendarPopover
      open={open}
      onOpenChange={(next) => setOpen(next && !readOnly)}
      label="Choose dates"
      presentation={presentation}
      trigger={
        <Trigger
          text={
            chosen
              ? format.range(Math.min(start, end), Math.max(start, end))
              : placeholder
          }
          input={{ name: startName, value: chosen ? (value?.start ?? "") : "" }}
          endInput={{ name: endName, value: chosen ? (value?.end ?? "") : "" }}
          size={size}
          open={open}
          disabled={disabled}
          readOnly={readOnly}
          ariaLabel={ariaLabel}
          xstyle={xstyle}
        />
      }
    >
      <RangeCalendar
        {...calendar}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          setOpen(false);
          onValueChange?.(next);
        }}
      />
    </CalendarPopover>
  );
}

interface DateInput {
  name: string | undefined;
  value: string;
}

// The control box that opens the calendar. It is the field's control, so a
// Field label (or aria-label) names it, followed by the date it shows: a
// screen reader hears the label, then the date, and voice control finds the
// control by either (WCAG 2.5.3).
function Trigger({
  input,
  endInput,
  text,
  size,
  open,
  disabled,
  readOnly,
  ariaLabel,
  xstyle,
  ...popoverProps
}: {
  input: DateInput;
  endInput?: DateInput;
  text: string | undefined;
  size: ControlSize;
  open: boolean;
  disabled: boolean;
  readOnly: boolean;
  ariaLabel: string | undefined;
  xstyle: stylex.StyleXStyles | undefined;
}) {
  const valueId = useId();
  const look = (state: BaseField.Control.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.trigger,
      open && s.open,
      readOnly && [control.readOnly, s.still],
      state.valid === false && control.invalid,
      state.disabled && [control.disabled, s.still],
      focus.ring,
      xstyle,
    );
  const shown = text !== undefined && text !== "";
  return (
    <BaseField.Control
      {...popoverProps}
      disabled={disabled}
      {...(ariaLabel === undefined
        ? {}
        : { "aria-label": shown ? `${ariaLabel}, ${text}` : ariaLabel })}
      render={(props, state) => (
        <>
          <button
            {...props}
            type="button"
            // A Field's label names the control; the date follows it.
            aria-labelledby={
              props["aria-labelledby"] === undefined || !shown
                ? props["aria-labelledby"]
                : `${props["aria-labelledby"]} ${valueId}`
            }
          />
          {input.name !== undefined && (
            <input type="hidden" {...input} disabled={state.disabled} />
          )}
          {endInput?.name !== undefined && (
            <input type="hidden" {...endInput} disabled={state.disabled} />
          )}
        </>
      )}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      <span
        id={valueId}
        {...stylex.props(s.value, !shown && control.placeholder)}
      >
        {text}
      </span>
      <span {...stylex.props(s.icon)}>
        <Icon icon={iconCalendar} />
      </span>
    </BaseField.Control>
  );
}

const s = stylex.create({
  trigger: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingInlineEnd: 8,
    backgroundColor: {
      default: color.surfaceCanvas,
      ":active": color.surfaceHover,
      [media.hover]: {
        default: color.surfaceCanvas,
        ":hover": color.surfaceHover,
      },
    },
    touchAction: "manipulation",
    textAlign: "start",
    cursor: "pointer",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
  },
  open: { backgroundColor: color.surfaceHover },
  still: {
    backgroundColor: {
      default: color.surfaceSunken,
      ":active": color.surfaceSunken,
      [media.hover]: {
        default: color.surfaceSunken,
        ":hover": color.surfaceSunken,
      },
    },
    cursor: "default",
  },
  value: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  icon: { display: "grid", flexShrink: 0, color: color.textMuted },
});
