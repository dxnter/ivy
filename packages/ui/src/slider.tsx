"use client";

import { Slider as BaseSlider } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  FocusEvent,
  KeyboardEvent,
  ReactNode,
  PointerEvent as ReactPointerEvent,
} from "react";

import { media } from "./media.stylex.ts";
import { tip } from "./popup.ts";
import { color, radius, text } from "./tokens.stylex.ts";
import type { Tone } from "./tone.ts";
import { useControlled } from "./use-controlled.ts";

type SliderValue = number | ReadonlyArray<number>;
type Size = "sm" | "md" | "lg";

/** The width of the gap a cut leaves in the track. */
const cutGap = 4;

/** The tones a slider's fill takes: the brand's, or the text's. */
export type SliderTone = Extract<Tone, "accent" | "neutral">;

/** A point on the track, drawn as a dot and optionally labeled. */
export interface SliderMark {
  value: number;
  label?: ReactNode;
}

/** A stretch of the track to pick out, such as a chapter or an intro. */
export interface SliderSpan {
  start: number;
  end: number;
}

interface SliderCommonProps {
  /** @default 0 */
  min?: number;
  /** @default 100 */
  max?: number;
  /**
   * How far an arrow key moves the value; values snap to it. `"marks"`
   * makes the marks the only values, for named stops: a drag or a tap lands
   * on the nearest mark, and every arrow and Page key moves to the next
   * one. A mark's text label is then the value's text, unless `formatValue`
   * writes it.
   * @default 1
   */
  step?: number | "marks";
  /**
   * How far Page Up, Page Down and Shift with an arrow move the value.
   * @default 10
   */
  largeStep?: number;
  /**
   * In range mode, the fewest steps the two thumbs may sit apart: marks,
   * with `step="marks"`.
   */
  minStepsBetweenValues?: number;
  /**
   * A vertical slider fills its container's height, with `min` at the
   * bottom. Its labels and readouts sit on the inline-start side.
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical";
  /**
   * A 12, 16 or 20px thumb on a 4 or 6px track.
   * @default "md"
   */
  size?: Size;
  /**
   * The fill's color. `accent` is the brand orange, for a value that is the
   * point of the screen, such as where a video plays. `neutral` fills with the
   * text color and draws a solid thumb, white on dark: a setting beside the
   * content rather than the content, such as a player's volume, as a phone's
   * own media controls draw it.
   * @default "accent"
   */
  tone?: SliderTone;
  disabled?: boolean;
  /** Submits the value with a form under this name. */
  name?: string;
  form?: string;
  locale?: Intl.LocalesArgument;
  /** How readouts and assistive technology write the value, as Intl options. */
  format?: Intl.NumberFormatOptions;
  /**
   * Writes the value as any text, such as a time "1:02:15". Wins over
   * `format`, for readouts and for assistive technology.
   */
  formatValue?: (value: number) => string;
  /** Dots on the track, such as each step of a scale; labeled ones are named under it. */
  marks?: ReadonlyArray<number | SliderMark>;
  /** Stretches of the track drawn brighter, such as chapters or an intro. */
  spans?: ReadonlyArray<SliderSpan>;
  /**
   * Values where the track breaks with a small gap, such as the boundaries
   * between a video's chapters. The gaps are cut from the track and its
   * fills, so they show whatever lies behind the slider.
   */
  cuts?: ReadonlyArray<number>;
  /**
   * A second, quieter fill from `min` to this value, such as how much of a
   * video has loaded ahead of where it plays.
   */
  secondaryValue?: number;
  /**
   * The value above the thumb: `auto` while it is dragged, hovered or
   * focused, `always`, or `none`.
   * @default "auto"
   */
  readout?: "auto" | "always" | "none";
  /**
   * A readout that follows the pointer along the track and shows what
   * pressing there would choose, such as the time and a still under a media
   * scrubber. It also follows the thumb while it is dragged, on any pointer.
   */
  pointerReadout?: (value: number) => ReactNode;
  /** Names the slider when no `Field` label does. */
  "aria-label"?: string;
  /** Names each thumb of a range: `["Lowest price", "Highest price"]`. */
  thumbLabels?: ReadonlyArray<string>;
  xstyle?: stylex.StyleXStyles;
}

export interface SliderProps<
  V extends SliderValue = number,
> extends SliderCommonProps {
  /** One number, or an array of two for a range with two thumbs. */
  value?: V;
  defaultValue?: V;
  /** Called on every change while dragging or stepping. */
  onValueChange?: (value: V) => void;
  /** Called once a change is finished: on release, or on each key step. */
  onValueCommitted?: (value: V) => void;
}

/**
 * A value, or a range between two thumbs, chosen along a track. Arrow keys
 * step, Page keys and Shift take large steps, Home and End go to the ends.
 *
 * On touch screens a horizontal slider leaves vertical swipes to the page: a
 * swipe across it, or a tap, moves the value, and a thumb drags at once.
 * A vertical slider takes every touch on it, as a scrubber down the edge of
 * a list does.
 */
export function Slider<V extends SliderValue = number>({
  value: valueProp,
  defaultValue,
  onValueChange,
  onValueCommitted,
  min = 0,
  max = 100,
  step = 1,
  largeStep = 10,
  minStepsBetweenValues,
  orientation = "horizontal",
  size = "md",
  tone = "accent",
  disabled = false,
  name,
  form,
  locale,
  format,
  formatValue,
  marks,
  spans,
  cuts,
  secondaryValue,
  readout = "auto",
  pointerReadout,
  "aria-label": ariaLabel,
  thumbLabels,
  xstyle,
}: SliderProps<V>) {
  const vertical = orientation === "vertical";
  const normalizedMarks: ReadonlyArray<SliderMark> = (marks ?? []).map((mark) =>
    typeof mark === "number" ? { value: mark } : mark,
  );
  // With step="marks", the values a thumb may take: each mark on the track,
  // in order. Without any, the slider steps by 1.
  const stops =
    step === "marks"
      ? [
          ...new Set(
            normalizedMarks.flatMap((mark) =>
              mark.value >= min && mark.value <= max ? [mark.value] : [],
            ),
          ),
        ].sort((a, b) => a - b)
      : [];
  const snapping = stops.length > 0;
  const gridStep =
    typeof step === "number" ? step : snapping ? markGrid(stops, min) : 1;
  // Base UI and the touch scrub place a pointer this finely; the value then
  // goes to the nearest mark. A tenth of the marks' grid keeps every mark on
  // the hidden input's steps, and keeps a point between two marks from
  // rounding onto the middle of them.
  const trackStep = snapping ? gridStep / 10 : gridStep;
  const [value, setValue] = useControlled<SliderValue>(
    valueProp,
    defaultValue ?? (snapping ? (stops[0] ?? min) : min),
  );
  const values: ReadonlyArray<number> =
    typeof value === "number" ? [value] : value;
  const range = values.length > 1;

  const numberFormat = useMemo(
    () => new Intl.NumberFormat(locale, format),
    [locale, format],
  );
  // A named stop's own label is its value's text.
  const markText = (v: number): string | undefined => {
    if (!snapping) {
      return undefined;
    }
    const label = normalizedMarks.find((mark) => mark.value === v)?.label;
    return typeof label === "string" || typeof label === "number"
      ? String(label)
      : undefined;
  };
  const write = (v: number) =>
    formatValue?.(v) ?? markText(v) ?? numberFormat.format(v);
  const percent = (v: number) =>
    Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));

  const root = useRef<HTMLDivElement>(null);
  const control = useRef<HTMLDivElement>(null);
  // Which way a horizontal track runs, for the gaps its cuts mask out.
  const [rtl, setRtl] = useState(false);
  // The gaps, inside the track: a cut at either end breaks nothing.
  const gaps = (cuts ?? [])
    .map(percent)
    .filter((at) => at > 0 && at < 100)
    .sort((a, b) => a - b);
  const cutCount = gaps.length;
  useLayoutEffect(() => {
    const element = control.current;
    if (cutCount === 0 || !element) {
      return;
    }
    setRtl(getComputedStyle(element).direction === "rtl");
  }, [cutCount]);
  const half = `${cutGap / 2}px`;
  const cutMask = cutCount
    ? `linear-gradient(to ${vertical ? "top" : rtl ? "left" : "right"}, black, ${gaps
        .map(
          (at) =>
            `black calc(${at}% - ${half}), transparent calc(${at}% - ${half}), transparent calc(${at}% + ${half}), black calc(${at}% + ${half})`,
        )
        .join(", ")}, black)`
    : undefined;
  const [hoveredThumb, setHoveredThumb] = useState<number | null>(null);
  const [focusedThumb, setFocusedThumb] = useState<number | null>(null);
  // Where a mouse or pen points along the track, as a value.
  const [pointed, setPointed] = useState<number | null>(null);
  // A touch scrub of the track that the slider handles itself (below), or a
  // touch drag of a thumb: readouts move clear of the finger.
  const [touchScrub, setTouchScrub] = useState<number | null>(null);
  const [touching, setTouching] = useState(false);

  // The mark nearest a value, and the next mark from it either way.
  const nearest = (v: number) =>
    stops.reduce(
      (best, stop) => (Math.abs(stop - v) < Math.abs(best - v) ? stop : best),
      stops[0] ?? v,
    );
  const toward = (from: number, direction: number) => {
    const at = stops.indexOf(nearest(from));
    return (
      stops[Math.min(stops.length - 1, Math.max(0, at + direction))] ?? from
    );
  };
  // Lands each thumb on a mark: the nearest for a pointer, the next one in
  // the direction moved for assistive technology, which nudges the hidden
  // input by a fraction of a step. Null when two thumbs would pass, or come
  // closer than minStepsBetweenValues marks.
  const snap = (next: SliderValue, reason?: string): SliderValue | null => {
    if (!snapping) {
      return next;
    }
    const raw = typeof next === "number" ? [next] : next;
    const landed = raw.map((v, i) => {
      const before = values[i] ?? v;
      return reason === "input-change" && v !== before
        ? toward(before, Math.sign(v - before))
        : nearest(v);
    });
    const gap = minStepsBetweenValues ?? 0;
    for (let i = 1; i < landed.length; i += 1) {
      const apart =
        stops.indexOf(landed[i] ?? 0) - stops.indexOf(landed[i - 1] ?? 0);
      if (apart < gap) {
        return null;
      }
    }
    return typeof next === "number" ? (landed[0] ?? next) : landed;
  };
  // The value a snapped change last set, for the commit that follows it.
  const settled = useRef<SliderValue | null>(null);

  const apply = (next: SliderValue) => {
    setValue(next);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Base UI hands back the shape it was given: one number or a range, as V says
    onValueChange?.(next as V);
  };
  // The root also reflects a surrounding Field's disabled state.
  const isDisabled = () =>
    disabled || root.current?.hasAttribute("data-disabled");
  const change = (raw: SliderValue, reason?: string) => {
    if (isDisabled()) {
      return;
    }
    const next = snap(raw, reason);
    if (next === null) {
      return;
    }
    if (snapping) {
      settled.current = next;
      const list = typeof next === "number" ? [next] : next;
      if (list.every((v, i) => v === values[i])) {
        return;
      }
    }
    apply(next);
  };
  const commit = (raw: SliderValue) => {
    const next = snapping ? settled.current : raw;
    settled.current = null;
    if (next === null || isDisabled()) {
      return;
    }
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- as above, the value keeps the shape V gave it
    onValueCommitted?.(next as V);
  };

  // With step="marks", every arrow and Page key moves a thumb to the next
  // mark, and Home and End to the first and last it may take. Base UI's own
  // keys step by the fine track step, so they are held off.
  const stepToMark = (
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    if (!snapping || isDisabled()) {
      return;
    }
    const rtl =
      !vertical && getComputedStyle(event.currentTarget).direction === "rtl";
    const gap = minStepsBetweenValues ?? 0;
    const at = stops.indexOf(nearest(values[index] ?? min));
    const below = values[index - 1];
    const above = values[index + 1];
    const lowest =
      below === undefined ? 0 : stops.indexOf(nearest(below)) + gap;
    const highest =
      above === undefined
        ? stops.length - 1
        : stops.indexOf(nearest(above)) - gap;
    let target: number;
    switch (event.key) {
      case "ArrowUp":
      case "PageUp":
        target = at + 1;
        break;
      case "ArrowDown":
      case "PageDown":
        target = at - 1;
        break;
      case "ArrowRight":
        target = at + (rtl ? -1 : 1);
        break;
      case "ArrowLeft":
        target = at + (rtl ? 1 : -1);
        break;
      case "Home":
        target = lowest;
        break;
      case "End":
        target = highest;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    const landed = stops[Math.min(highest, Math.max(lowest, target))];
    if (landed === undefined || landed === values[index]) {
      return;
    }
    const next = [...values];
    next[index] = landed;
    const shaped: SliderValue = range ? next : landed;
    apply(shaped);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- as above, the value keeps the shape V gave it
    onValueCommitted?.(shaped as V);
  };

  // The value under a point on the control, snapped to a step.
  const valueAt = (clientX: number, clientY: number) => {
    const element = control.current;
    if (!element) {
      return min;
    }
    const box = element.getBoundingClientRect();
    let fraction: number;
    if (vertical) {
      fraction = (box.bottom - clientY) / box.height;
    } else {
      fraction = (clientX - box.left) / box.width;
      if (getComputedStyle(element).direction === "rtl") {
        fraction = 1 - fraction;
      }
    }
    const raw = min + Math.min(1, Math.max(0, fraction)) * (max - min);
    const snapped = min + Math.round((raw - min) / trackStep) * trackStep;
    return Math.min(max, Math.max(min, Number(snapped.toFixed(10))));
  };

  // Page keys can leave the adjacent thumb between steps. Round the
  // allowed interval inward on the same grid as valueAt. For uneven
  // marks, snap checks the distance in stops instead.
  const limitTouch = (at: number, index: number) => {
    if (!range) {
      return at;
    }
    const lower = values[index - 1] ?? -Infinity;
    const upper = values[index + 1] ?? Infinity;
    if (snapping) {
      return Math.min(upper, Math.max(lower, at));
    }
    const gap = minStepsBetweenValues ?? 0;
    const units = (value: number) =>
      Number(((value - min) / trackStep).toFixed(10));
    const low = min + (Math.ceil(units(lower)) + gap) * trackStep;
    const high = min + (Math.floor(units(upper)) - gap) * trackStep;
    // End can reach a maximum between steps. If no step fits, keep it.
    if (Math.max(min, low) > Math.min(max, high)) {
      return values[index] ?? at;
    }
    return Number(Math.min(high, Math.max(low, at)).toFixed(10));
  };

  // A horizontal slider shares a phone's screen with vertical scrolling.
  // Base UI moves the value the moment a finger lands on the track, so a
  // scroll that starts on the slider would change it. Here a touch on the
  // track waits: if it moves along the track it scrubs, if it is a tap it
  // lands on release, and if the page scrolls (the browser cancels the
  // pointer) nothing changes. A touch on a thumb goes to Base UI at once.
  const latest = useRef({
    values,
    change,
    commit,
    valueAt,
    isDisabled,
    limitTouch,
  });
  useLayoutEffect(() => {
    latest.current = {
      values,
      change,
      commit,
      valueAt,
      isDisabled,
      limitTouch,
    };
  });
  useEffect(() => {
    const element = root.current;
    if (!element || vertical) {
      return;
    }
    let gesture: {
      id: number;
      x: number;
      y: number;
      thumb: number;
      scrubbing: boolean;
      moved: SliderValue | null;
    } | null = null;

    const onTrack = (target: EventTarget | null) =>
      target instanceof Element &&
      control.current?.contains(target) === true &&
      target.closest("[data-slider-thumb]") === null;

    const place = (event: PointerEvent) => {
      if (!gesture) {
        return;
      }
      const now = latest.current;
      const at = now.valueAt(event.clientX, event.clientY);
      const next = [...now.values];
      next[gesture.thumb] = now.limitTouch(at, gesture.thumb);
      const shaped: SliderValue = next.length > 1 ? next : (next[0] ?? at);
      gesture.moved = shaped;
      setTouchScrub(gesture.thumb);
      now.change(shaped);
    };

    const down = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || latest.current.isDisabled()) {
        return;
      }
      if (!onTrack(event.target)) {
        return;
      }
      event.stopPropagation();
      const at = latest.current.valueAt(event.clientX, event.clientY);
      const current = latest.current.values;
      // In a range, the thumb nearest the finger follows it.
      let thumb = 0;
      current.forEach((v, i) => {
        if (Math.abs(v - at) < Math.abs((current[thumb] ?? v) - at)) {
          thumb = i;
        }
      });
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        thumb,
        scrubbing: false,
        moved: null,
      };
    };
    // Base UI listens for the same touch on its own; it waits too.
    const touchStart = (event: TouchEvent) => {
      if (gesture && onTrack(event.target)) {
        event.stopPropagation();
      }
    };
    const move = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.id) {
        return;
      }
      if (!gesture.scrubbing) {
        const dx = Math.abs(event.clientX - gesture.x);
        const dy = Math.abs(event.clientY - gesture.y);
        if (dx < 6 || dx < dy) {
          return;
        }
        gesture.scrubbing = true;
        setTouching(true);
      }
      place(event);
    };
    const up = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.id) {
        return;
      }
      if (!gesture.scrubbing) {
        place(event);
      }
      if (gesture.moved !== null) {
        latest.current.commit(gesture.moved);
      }
      gesture = null;
      setTouchScrub(null);
      setTouching(false);
    };
    const cancel = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.id) {
        return;
      }
      if (gesture.moved !== null) {
        latest.current.commit(gesture.moved);
      }
      gesture = null;
      setTouchScrub(null);
      setTouching(false);
    };

    element.addEventListener("pointerdown", down, { capture: true });
    element.addEventListener("touchstart", touchStart, {
      capture: true,
      passive: true,
    });
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      element.removeEventListener("pointerdown", down, { capture: true });
      element.removeEventListener("touchstart", touchStart, { capture: true });
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [vertical]);

  const thumbCount = values.length;
  const labelOf = (index: number): string | undefined => {
    const own = thumbLabels?.[index];
    if (own !== undefined || !range) {
      return own ?? ariaLabel;
    }
    const end = index === 0 ? "minimum" : "maximum";
    return ariaLabel === undefined
      ? `${end[0]?.toUpperCase()}${end.slice(1)}`
      : `${ariaLabel}, ${end}`;
  };

  const labeled = normalizedMarks.filter((mark) => mark.label != null);
  const low = range ? (values[0] ?? min) : min;
  const high = values.at(-1) ?? min;
  const filled = (v: number) => v >= low && v <= high;

  const railLayers = (off: boolean) => (
    <>
      {secondaryValue !== undefined && (
        <div
          {...stylex.props(
            s.secondary,
            vertical ? s.fillVertical : s.fillHorizontal,
          )}
          style={
            vertical
              ? { height: `${percent(secondaryValue)}%` }
              : { width: `${percent(secondaryValue)}%` }
          }
        />
      )}
      <BaseSlider.Indicator
        {...stylex.props(
          s.indicator,
          tone === "neutral" && s.indicatorNeutral,
          off && s.indicatorDisabled,
        )}
      />
      {spans?.map((span) => {
        const start = percent(Math.min(span.start, span.end));
        const length = percent(Math.max(span.start, span.end)) - start;
        return (
          <div
            key={`${span.start}-${span.end}`}
            {...stylex.props(s.span)}
            style={
              vertical
                ? {
                    bottom: `${start}%`,
                    height: `${length}%`,
                    left: 0,
                    right: 0,
                  }
                : {
                    insetInlineStart: `${start}%`,
                    width: `${length}%`,
                    top: 0,
                    bottom: 0,
                  }
            }
          />
        );
      })}
    </>
  );
  const contents = (off: boolean) => (
    <>
      {vertical && labeled.length > 0 && (
        <MarkLabels
          marks={labeled}
          percent={percent}
          vertical
          chosen={snapping ? values : undefined}
        />
      )}
      <BaseSlider.Control
        ref={control}
        onPointerMove={(event: ReactPointerEvent<HTMLDivElement>) => {
          if (event.pointerType === "touch") {
            return;
          }
          setPointed(valueAt(event.clientX, event.clientY));
        }}
        onPointerLeave={() => setPointed(null)}
        onPointerDown={(event: ReactPointerEvent<HTMLDivElement>) => {
          if (event.pointerType === "touch") {
            setTouching(true);
          }
        }}
        onPointerUp={() => setTouching(false)}
        onPointerCancel={() => setTouching(false)}
        render={(props, state) => {
          const dragging = state.dragging || touchScrub !== null;
          const active = touchScrub ?? state.activeThumbIndex;
          const followed =
            pointerReadout === undefined
              ? null
              : dragging
                ? (values[active] ?? null)
                : pointed;
          return (
            <div {...props}>
              {props.children}
              {followed !== null && pointerReadout && (
                <PointerReadout
                  fraction={percent(followed) / 100}
                  vertical={vertical}
                  size={size}
                  clear={touching}
                >
                  {pointerReadout(followed)}
                </PointerReadout>
              )}
            </div>
          );
        }}
        {...stylex.props(
          s.control,
          off && s.controlDisabled,
          vertical ? s.controlVertical : s.controlHorizontal,
          controlSizes[size],
        )}
      >
        <BaseSlider.Track
          {...stylex.props(
            s.track,
            vertical ? trackVertical[size] : trackHorizontal[size],
            cutMask !== undefined && s.trackCut,
          )}
        >
          {cutMask === undefined ? (
            railLayers(off)
          ) : (
            // The rail, its fills and spans, cut; the marks and thumbs whole.
            <div
              data-slider-cuts={cutCount}
              {...stylex.props(s.cutRail)}
              style={{ maskImage: cutMask, WebkitMaskImage: cutMask }}
            >
              {railLayers(off)}
            </div>
          )}
          {normalizedMarks.map((mark) => (
            <span
              key={mark.value}
              aria-hidden="true"
              {...stylex.props(
                s.mark,
                vertical ? s.markVertical : s.markHorizontal,
                markSizes[size],
                filled(mark.value) && s.markFilled,
                filled(mark.value) && tone === "neutral" && s.markNeutral,
                off && s.markDisabled,
              )}
              style={
                vertical
                  ? { bottom: `${percent(mark.value)}%`, left: "50%" }
                  : {
                      insetInlineStart: `${percent(mark.value)}%`,
                      top: "50%",
                    }
              }
            />
          ))}
          {Array.from({ length: thumbCount }, (_, index) => {
            const label = labelOf(index);
            return (
              <BaseSlider.Thumb
                key={index}
                index={index}
                data-slider-thumb=""
                {...(label === undefined ? {} : { getAriaLabel: () => label })}
                getAriaValueText={(formatted, v) =>
                  formatValue ? formatValue(v) : (markText(v) ?? formatted)
                }
                onKeyDown={(event: KeyboardEvent<HTMLInputElement>) =>
                  stepToMark(event, index)
                }
                onFocus={(event: FocusEvent<HTMLInputElement>) => {
                  let visible = true;
                  try {
                    visible = event.currentTarget.matches(":focus-visible");
                  } catch {
                    // No :focus-visible here: show the focus every time.
                  }
                  if (visible) {
                    setFocusedThumb(index);
                  }
                }}
                onBlur={() => setFocusedThumb(null)}
                onPointerEnter={(event: ReactPointerEvent<HTMLDivElement>) => {
                  if (event.pointerType !== "touch") {
                    setHoveredThumb(index);
                  }
                }}
                onPointerLeave={() => setHoveredThumb(null)}
                render={(props, state) => {
                  const dragged =
                    (state.dragging && state.activeThumbIndex === index) ||
                    touchScrub === index;
                  const pointerShown =
                    pointerReadout !== undefined &&
                    (pointed !== null || dragged);
                  const shown =
                    !pointerShown &&
                    (readout === "always" ||
                      (readout === "auto" &&
                        (dragged ||
                          hoveredThumb === index ||
                          focusedThumb === index)));
                  return (
                    <div {...props}>
                      {props.children}
                      {readout !== "none" && (
                        <span
                          aria-hidden="true"
                          {...stylex.props(
                            tip.surface,
                            s.readout,
                            vertical ? s.readoutVertical : s.readoutHorizontal,
                            touching &&
                              (vertical
                                ? s.readoutClearVertical
                                : s.readoutClearHorizontal),
                            !shown && s.readoutHidden,
                          )}
                        >
                          {write(values[index] ?? min)}
                        </span>
                      )}
                    </div>
                  );
                }}
                {...stylex.props(
                  s.thumb,
                  thumbSizes[size],
                  tone === "neutral" && s.thumbNeutral,
                  off && s.thumbDisabled,
                  // Focus sits on the range input inside the thumb, so the
                  // thumb draws the ring while that focus is from a keyboard.
                  focusedThumb === index && s.thumbFocused,
                )}
              />
            );
          })}
        </BaseSlider.Track>
      </BaseSlider.Control>
      {!vertical && labeled.length > 0 && (
        <MarkLabels
          marks={labeled}
          percent={percent}
          vertical={false}
          chosen={snapping ? values : undefined}
        />
      )}
    </>
  );
  return (
    <BaseSlider.Root
      ref={root}
      value={value}
      onValueChange={(next, details) => change(next, details.reason)}
      onValueCommitted={(next) => {
        commit(next);
        setTouching(false);
      }}
      min={min}
      max={max}
      step={trackStep}
      largeStep={largeStep}
      orientation={orientation}
      disabled={disabled}
      {...(minStepsBetweenValues === undefined || snapping
        ? {}
        : { minStepsBetweenValues })}
      {...(name === undefined ? {} : { name })}
      {...(form === undefined ? {} : { form })}
      {...(locale === undefined ? {} : { locale })}
      {...(format === undefined ? {} : { format })}
      {...stylex.props(
        s.root,
        vertical && s.rootVertical,
        labeled.length > 0 && !vertical && s.rootLabeled,
        xstyle,
      )}
      render={(props, state) => (
        <div {...props}>{contents(state.disabled)}</div>
      )}
    />
  );
}

// The finest step from `min` that every mark lands on, so the hidden range
// input can hold each one. Marks are compared in millionths.
function markGrid(stops: ReadonlyArray<number>, min: number): number {
  const scale = 1e6;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const grid = stops.reduce(
    (found, stop) => gcd(found, Math.round(Math.abs(stop - min) * scale)),
    0,
  );
  return grid === 0 ? 1 : grid / scale;
}

/** The room kept between two mark labels, in pixels. */
const labelGap = 8;

// Mark labels along the track: under it, or beside a vertical one. The end
// labels align to the track's ends rather than hanging past them. With
// `chosen`, the marks are a slider's only stops: the chosen ones are drawn in
// the text color, and where labels would collide, as on a phone, the ones
// between are hidden, keeping the chosen marks and the ends.
function MarkLabels({
  marks,
  percent,
  vertical,
  chosen,
}: {
  marks: ReadonlyArray<SliderMark>;
  percent: (value: number) => number;
  vertical: boolean;
  chosen?: ReadonlyArray<number> | undefined;
}) {
  const own = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<ReadonlySet<number>>(() => new Set());
  const thinning = chosen !== undefined;
  const chosenKey = chosen?.join(" ") ?? "";
  const marksKey = marks.map((mark) => mark.value).join(" ");
  useLayoutEffect(() => {
    const element = own.current;
    if (!element || !thinning) {
      return;
    }
    const fit = () => {
      const spans = [
        ...element.querySelectorAll<HTMLElement>("[data-slider-label]"),
      ];
      const placed = spans.map((span) => {
        const box = span.getBoundingClientRect();
        return {
          value: Number(span.dataset.sliderLabel),
          start: vertical ? box.top : box.left,
          end: vertical ? box.bottom : box.right,
          size: vertical ? box.height : box.width,
        };
      });
      // Not laid out yet, as on the server or in a test: show them all.
      if (placed.some((label) => label.size === 0)) {
        return;
      }
      const picked = new Set(chosenKey.split(" ").map(Number));
      const first = placed[0]?.value;
      const last = placed.at(-1)?.value;
      const rank = (v: number) =>
        picked.has(v) ? 0 : v === first || v === last ? 1 : 2;
      const order = [...placed].sort((a, b) => rank(a.value) - rank(b.value));
      const kept: typeof placed = [];
      for (const label of order) {
        const clear = kept.every(
          (other) =>
            label.end + labelGap <= other.start ||
            other.end + labelGap <= label.start,
        );
        if (clear) {
          kept.push(label);
        }
      }
      const next = new Set(
        placed.flatMap((label) => (kept.includes(label) ? [] : [label.value])),
      );
      setHidden((current) =>
        current.size === next.size && [...next].every((v) => current.has(v))
          ? current
          : next,
      );
    };
    // A hidden label keeps its box, so each pass measures every label.
    fit();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [thinning, chosenKey, vertical, marksKey]);
  return (
    <div
      ref={own}
      aria-hidden="true"
      {...stylex.props(
        s.labels,
        vertical ? s.labelsVertical : s.labelsHorizontal,
      )}
    >
      {/* Stacked out of sight, these give a vertical column its width. */}
      {vertical && (
        <div {...stylex.props(s.labelsSizer)}>
          {marks.map((mark) => (
            <span key={mark.value}>{mark.label}</span>
          ))}
        </div>
      )}
      {marks.map((mark) => {
        const at = percent(mark.value);
        const edge = at <= 0 ? "start" : at >= 100 ? "end" : "middle";
        return (
          <span
            key={mark.value}
            data-slider-label={mark.value}
            {...stylex.props(
              s.label,
              vertical ? labelVertical[edge] : labelHorizontal[edge],
              chosen?.includes(mark.value) === true && s.labelChosen,
            )}
            style={{
              ...(vertical
                ? { bottom: `${at}%` }
                : { insetInlineStart: `${at}%` }),
              // Hidden, it keeps its box, so the next fit can measure it.
              ...(hidden.has(mark.value) ? { visibility: "hidden" } : {}),
            }}
          >
            {mark.label}
          </span>
        );
      })}
    </div>
  );
}

// A readout that follows a value along the control, held inside the
// control's length so it never hangs past either end.
function PointerReadout({
  fraction,
  vertical,
  size,
  clear,
  children,
}: {
  fraction: number;
  vertical: boolean;
  size: Size;
  /** A finger is down: sit farther from the track. */
  clear: boolean;
  children: ReactNode;
}) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = own.current;
    const parent = element?.parentElement;
    if (!element || !parent) {
      return;
    }
    if (vertical) {
      const length = parent.clientHeight;
      const extent = element.offsetHeight;
      const center = (1 - fraction) * length;
      const top = Math.min(length - extent, Math.max(0, center - extent / 2));
      element.style.transform = `translateY(${top}px)`;
      return;
    }
    const length = parent.clientWidth;
    const extent = element.offsetWidth;
    const rtl = getComputedStyle(parent).direction === "rtl";
    const center = (rtl ? 1 - fraction : fraction) * length;
    const left = Math.min(
      Math.max(0, length - extent),
      Math.max(0, center - extent / 2),
    );
    element.style.transform = `translateX(${left}px)`;
  });
  return (
    <div
      ref={own}
      aria-hidden="true"
      {...stylex.props(
        tip.surface,
        s.pointerReadout,
        vertical ? s.pointerVertical : s.pointerHorizontal,
        vertical ? pointerGapVertical[size] : pointerGapHorizontal[size],
        clear && (vertical ? s.pointerClearVertical : s.pointerClearHorizontal),
      )}
    >
      {children}
    </div>
  );
}

const s = stylex.create({
  root: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    width: "100%",
    minWidth: 0,
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTapHighlightColor: "transparent",
  },
  rootVertical: {
    flexDirection: "row",
    width: "auto",
    height: "100%",
    minHeight: 120,
  },
  rootLabeled: { paddingBottom: 4 },
  controlDisabled: { cursor: "not-allowed" },
  control: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  // Vertical swipes stay the page's: the slider handles a touch on its
  // track itself and moves only for a swipe along it (see Slider).
  controlHorizontal: { width: "100%", touchAction: "pan-y" },
  // A scrubber down a list takes every touch on it.
  controlVertical: {
    flexDirection: "column",
    height: "100%",
    touchAction: "none",
  },
  track: {
    position: "relative",
    flexShrink: 0,
    borderRadius: radius.pill,
    backgroundColor: color.strokeDefault,
  },
  // A cut track leaves its color to the rail inside it, which the cuts mask.
  trackCut: { backgroundColor: "transparent" },
  cutRail: {
    position: "absolute",
    inset: 0,
    borderRadius: radius.pill,
    backgroundColor: color.strokeDefault,
  },
  fillHorizontal: { top: 0, bottom: 0, insetInlineStart: 0 },
  fillVertical: { left: 0, right: 0, bottom: 0 },
  secondary: {
    position: "absolute",
    borderRadius: radius.pill,
    backgroundColor: color.strokeStrong,
  },
  indicator: {
    borderRadius: radius.pill,
    backgroundColor: color.accentSolid,
  },
  indicatorNeutral: { backgroundColor: color.textPrimary },
  indicatorDisabled: { backgroundColor: color.textDisabled },
  // A span brightens whatever it lies over, filled or not.
  span: {
    position: "absolute",
    borderRadius: radius.pill,
    backgroundColor: `color-mix(in oklab, ${color.textPrimary} 30%, transparent)`,
    pointerEvents: "none",
  },
  mark: {
    position: "absolute",
    boxSizing: "border-box",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceCanvas,
    pointerEvents: "none",
  },
  markHorizontal: {
    transform: "translate(calc(-50% * var(--ivy-dir, 1)), -50%)",
  },
  markVertical: { transform: "translate(-50%, 50%)" },
  markFilled: { borderColor: color.accentSolid },
  markNeutral: { borderColor: color.textPrimary },
  markDisabled: { borderColor: color.textDisabled },
  thumb: {
    boxSizing: "border-box",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: color.accentSolid,
    backgroundColor: color.surfaceRaised,
    boxShadow: `0 1px 3px color-mix(in oklab, ${color.textPrimary} 25%, transparent)`,
    cursor: "grab",
    touchAction: "none",
    // A 44px target for a finger around the drawn thumb.
    "::before": {
      content: '""',
      position: "absolute",
      top: "50%",
      left: "50%",
      width: { default: 28, [media.coarse]: 44 },
      height: { default: 28, [media.coarse]: 44 },
      transform: "translate(-50%, -50%)",
      borderRadius: radius.pill,
    },
  },
  // Solid in the text color: a white dot on dark, as on a phone's own
  // volume control.
  thumbNeutral: {
    borderColor: color.textPrimary,
    backgroundColor: color.textPrimary,
  },
  thumbFocused: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  thumbDisabled: {
    borderColor: color.textDisabled,
    backgroundColor: color.surfaceSunken,
    boxShadow: "none",
    cursor: "not-allowed",
  },
  readout: {
    position: "absolute",
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
    pointerEvents: "none",
    transitionProperty: "opacity",
  },
  readoutHorizontal: {
    bottom: "calc(100% + 8px)",
    left: "50%",
    transform: "translateX(-50%)",
  },
  readoutVertical: {
    insetInlineEnd: "calc(100% + 8px)",
    top: "50%",
    transform: "translateY(-50%)",
  },
  // Above a fingertip, not under it.
  readoutClearHorizontal: { bottom: "calc(100% + 28px)" },
  readoutClearVertical: { insetInlineEnd: "calc(100% + 28px)" },
  readoutHidden: { opacity: 0 },
  pointerReadout: {
    position: "absolute",
    zIndex: 2,
    pointerEvents: "none",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontVariantNumeric: "tabular-nums",
  },
  pointerHorizontal: { left: 0 },
  pointerVertical: { top: 0, insetInlineEnd: 0 },
  pointerClearHorizontal: { bottom: "calc(50% + 36px)" },
  pointerClearVertical: { insetInlineEnd: "calc(50% + 36px)" },
  labels: {
    position: "relative",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    pointerEvents: "none",
  },
  labelsHorizontal: { height: 16, marginTop: 2 },
  labelsVertical: { flexShrink: 0, marginInlineEnd: 6 },
  labelsSizer: {
    display: "flex",
    flexDirection: "column",
    height: 0,
    overflow: "hidden",
    visibility: "hidden",
    whiteSpace: "nowrap",
  },
  label: { position: "absolute", whiteSpace: "nowrap" },
  labelChosen: { color: color.textPrimary },
});

const labelHorizontal = stylex.create({
  start: { transform: "none" },
  middle: { transform: "translateX(calc(-50% * var(--ivy-dir, 1)))" },
  end: { transform: "translateX(calc(-100% * var(--ivy-dir, 1)))" },
});

const labelVertical = stylex.create({
  start: { insetInlineEnd: 0, transform: "none" },
  middle: { insetInlineEnd: 0, transform: "translateY(50%)" },
  end: { insetInlineEnd: 0, transform: "translateY(100%)" },
});

// The control is the hit area: taller than the track, and 44px on touch.
const controlSizes = stylex.create({
  sm: {
    minHeight: { default: 20, [media.coarse]: 44 },
    minWidth: { default: 20, [media.coarse]: 44 },
  },
  md: {
    minHeight: { default: 24, [media.coarse]: 44 },
    minWidth: { default: 24, [media.coarse]: 44 },
  },
  lg: {
    minHeight: { default: 28, [media.coarse]: 44 },
    minWidth: { default: 28, [media.coarse]: 44 },
  },
});

const trackHorizontal = stylex.create({
  sm: { width: "100%", height: 4 },
  md: { width: "100%", height: 4 },
  lg: { width: "100%", height: 6 },
});

const trackVertical = stylex.create({
  sm: { height: "100%", width: 4 },
  md: { height: "100%", width: 4 },
  lg: { height: "100%", width: 6 },
});

const thumbSizes = stylex.create({
  sm: { width: 12, height: 12 },
  md: { width: 16, height: 16 },
  lg: { width: 20, height: 20 },
});

const markSizes = stylex.create({
  sm: { width: 6, height: 6 },
  md: { width: 8, height: 8 },
  lg: { width: 10, height: 10 },
});

// Clear of the thumb: half its size and 8px.
const pointerGapHorizontal = stylex.create({
  sm: { bottom: "calc(50% + 14px)" },
  md: { bottom: "calc(50% + 16px)" },
  lg: { bottom: "calc(50% + 18px)" },
});

const pointerGapVertical = stylex.create({
  sm: { insetInlineEnd: "calc(50% + 14px)" },
  md: { insetInlineEnd: "calc(50% + 16px)" },
  lg: { insetInlineEnd: "calc(50% + 18px)" },
});
