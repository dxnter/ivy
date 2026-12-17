"use client";

import { Radio, RadioGroup } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import type { ControlSize } from "./control.ts";
import { focus } from "./focus.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { segmented, segmentedSize } from "./segmented.ts";
import { motion, color } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

// One value from a few, every option in view, in the segmented look. It is a
// radio group: Tab reaches the chosen option, the arrow keys move the choice.
// To switch between views of a page, each with its panel, use Tabs
// (decision 0012).

interface Look {
  size: ControlSize;
  stretch: boolean;
  /** No thumb has been placed yet, so the chosen option draws its own. */
  unplaced: boolean;
}

const LookContext = createContext<Look>({
  size: "md",
  stretch: false,
  unplaced: true,
});

export interface SegmentedControlProps {
  /** Names the group for assistive technology, such as "Period". */
  label: string;
  /** The chosen option's value. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Matches Button's sizes, so it lines up in a toolbar or filter bar.
   * @default "md"
   */
  size?: ControlSize;
  /**
   * Fill the available width, options sharing it equally, such as the days
   * of a week across a phone. In a container that sizes to its content, each
   * option is as wide as the widest label. Labels that do not fit end in an
   * ellipsis.
   */
  stretch?: boolean;
  disabled?: boolean;
  /** Submits the chosen value with a form under this name. */
  name?: string;
  /** `Segment` options. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A compact choice of one value from two to seven short options, such as a
 * period or a kind of item to show. Every option is visible and one is always
 * chosen once picked.
 */
export function SegmentedControl({
  label,
  value: valueProp,
  defaultValue,
  onValueChange,
  size = "md",
  stretch = false,
  disabled = false,
  name,
  children,
  xstyle,
}: SegmentedControlProps) {
  const [value, setValue] = useControlled<string | undefined>(
    valueProp,
    defaultValue,
  );
  const root = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState(false);

  // The thumb slides to the chosen option: measured after every render, as
  // the choice or the options may have changed, and whenever the control
  // resizes, such as when stretched or as fonts load.
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- measures after every render on purpose; setPlaced only turns true, so it settles
  useLayoutEffect(() => {
    if (placeThumb(root.current)) {
      setPlaced(true);
    }
  });
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => placeThumb(element));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const look = useMemo(
    () => ({ size, stretch, unplaced: !placed }),
    [size, stretch, placed],
  );
  return (
    <LookContext value={look}>
      <RadioGroup
        ref={root}
        aria-label={label}
        value={value ?? null}
        onValueChange={(next) => {
          if (typeof next !== "string") {
            return;
          }
          setValue(next);
          onValueChange?.(next);
        }}
        disabled={disabled}
        {...(name === undefined ? {} : { name })}
        {...stylex.props(
          segmented.track,
          s.root,
          stretch && s.stretch,
          disabled && s.disabled,
          xstyle,
        )}
      >
        {children}
        <span
          aria-hidden="true"
          {...stylex.props(
            segmented.thumb,
            s.thumb,
            placed && s.thumbPlaced,
            disabled && s.thumbDisabled,
          )}
        />
      </RadioGroup>
    </LookContext>
  );
}

/** Moves the thumb under the chosen option; false when none is chosen. */
function placeThumb(element: HTMLElement | null): boolean {
  if (!element) {
    return false;
  }
  const chosen = element.querySelector<HTMLElement>(
    '[role="radio"][aria-checked="true"]',
  );
  const style = element.style;
  if (!chosen) {
    style.setProperty("--segment-width", "0px");
    return false;
  }
  // Every read before any write: a read after a write makes the browser
  // lay the page out again, once per property.
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = chosen;
  style.setProperty("--segment-left", `${offsetLeft}px`);
  style.setProperty("--segment-top", `${offsetTop}px`);
  style.setProperty("--segment-width", `${offsetWidth}px`);
  style.setProperty("--segment-height", `${offsetHeight}px`);
  return true;
}

interface SegmentBase {
  value: string;
  /** A 16px icon before the label, or 14px on a small control. */
  icon?: IconSlot | undefined;
  disabled?: boolean;
}

interface LabelledSegment extends SegmentBase {
  /** The visible label. Keep it to a word or two. */
  children: ReactNode;
  "aria-label"?: string;
}

interface IconSegment extends SegmentBase {
  icon: IconSlot;
  children?: undefined;
  /** Names an option that shows only its icon. */
  "aria-label": string;
}

export type SegmentProps = LabelledSegment | IconSegment;

/** One option in a `SegmentedControl`. */
export function Segment({
  value,
  icon,
  disabled,
  children,
  "aria-label": ariaLabel,
}: SegmentProps) {
  const { size, stretch, unplaced } = useContext(LookContext);
  const iconOnly = children == null;
  const look = (state: Radio.Root.State) =>
    stylex.props(
      s.segment,
      segmentedSize[size],
      iconOnly && s.iconOnly,
      stretch && s.segmentStretch,
      state.checked && s.checked,
      state.checked && unplaced && s.checkedUnplaced,
      state.disabled && s.segmentDisabled,
      focus.ring,
    );
  return (
    <Radio.Root
      value={value}
      {...(disabled === undefined ? {} : { disabled })}
      {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      {icon != null && (
        <span aria-hidden="true" {...stylex.props(s.icon)}>
          {renderIcon(icon, size === "sm" ? "sm" : "md")}
        </span>
      )}
      {!iconOnly && <span {...stylex.props(s.label)}>{children}</span>}
    </Radio.Root>
  );
}

const s = stylex.create({
  root: {
    position: "relative",
    display: "inline-flex",
    alignItems: "stretch",
    width: "fit-content",
    maxWidth: "100%",
    minWidth: 0,
    verticalAlign: "middle",
  },
  // Equal columns that fill the width given, and inside a container that
  // sizes to its content ask for the widest label in each, so no label is
  // cut short while there is room. Narrower, they share what there is and
  // labels end in an ellipsis.
  stretch: {
    display: "grid",
    gridAutoFlow: "column",
    gridAutoColumns: "1fr",
    width: "100%",
  },
  disabled: { cursor: "not-allowed" },
  thumb: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 0,
    width: "var(--segment-width, 0px)",
    height: "var(--segment-height, 0px)",
    translate: "var(--segment-left, 0px) var(--segment-top, 0px)",
    pointerEvents: "none",
    opacity: 0,
  },
  // Slides only once placed, so the first placement does not sweep in.
  thumbPlaced: {
    opacity: 1,
    transitionProperty: "translate, width, height",
    transitionDuration: {
      default: "200ms",
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: motion.ease,
  },
  thumbDisabled: { opacity: 0.6 },
  segment: {
    position: "relative",
    zIndex: 1,
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    flexShrink: 0,
    minWidth: 0,
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    // A press shows at once on any pointer, as iOS dims a held segment.
    backgroundColor: { default: "transparent", ":active": color.surfaceHover },
    fontWeight: 500,
    whiteSpace: "nowrap",
    cursor: "pointer",
    userSelect: "none",
    WebkitUserSelect: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "color, background-color",
    // On a touch screen the target covers the track's 2px padding too, so
    // the whole 44px control answers.
    "::before": {
      content: '""',
      position: "absolute",
      insetInline: 0,
      insetBlock: { default: 0, [media.coarse]: -2 },
    },
    // The press shows at once and fades on release.
    transitionDuration: {
      default: motion.fast,
      ":active": "0s",
      [media.reducedMotion]: "0s",
    },
  },
  segmentStretch: { paddingInline: 4 },
  iconOnly: { aspectRatio: "1", paddingInline: 0 },
  // The thumb is the chosen option's surface; a press on it shows through
  // the label dimming instead.
  checked: {
    color: { default: color.textPrimary, ":active": color.textSecondary },
    backgroundColor: "transparent",
  },
  // Before the thumb is measured (as in server-rendered HTML), the chosen
  // option draws the thumb's surface itself.
  checkedUnplaced: { backgroundColor: color.surfaceRaised },
  segmentDisabled: {
    color: color.textDisabled,
    backgroundColor: "transparent",
    cursor: "not-allowed",
  },
  icon: { display: "grid", placeItems: "center", flexShrink: 0 },
  label: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
});
