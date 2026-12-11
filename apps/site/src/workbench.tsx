import { media } from "@dxnter/ui/media.stylex";
import { color, font, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

// The pieces every workbench page shares: a page frame with pickers, sections,
// and selectable options. A page's choice lives in the URL so a combination can
// be shared or bookmarked.

/** A page's choice, read from and written back to the query string. */
export function useUrlState<T extends { [K in keyof T]: string }>(
  read: (params: URLSearchParams) => T,
) {
  const [state, setState] = useState(() =>
    read(new URLSearchParams(window.location.search)),
  );
  useEffect(() => {
    const params = new URLSearchParams(
      keysOf(state).map((key) => [key, state[key]]),
    );
    window.history.replaceState(null, "", `?${params}`);
  }, [state]);
  const update = (patch: Partial<T>) => setState((s) => ({ ...s, ...patch }));
  return [state, update] as const;
}

/** The string keys of an option table. */
type KeyOf<T extends object> = Extract<keyof T, string>;

/** Whether `value` names one of the table's own options. */
export function isKeyOf<T extends object>(
  options: T,
  value: string | null,
): value is KeyOf<T> {
  return value !== null && Object.hasOwn(options, value);
}

/**
 * The keys of an option table, typed as its keys. `Object.keys` returns
 * `string[]` because an object may carry keys its type does not list; the
 * site's option tables are object literals, so their keys are exactly these.
 */
export function keysOf<T extends object>(options: T): Array<KeyOf<T>> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the option tables are object literals, so their own keys are exactly the keys of their type.
  return Object.keys(options) as Array<KeyOf<T>>;
}

/** A query parameter that must name one of `options`, else `fallback`. */
export function param<T extends object>(
  params: URLSearchParams,
  key: string,
  options: T,
  fallback: KeyOf<T>,
): KeyOf<T> {
  const value = params.get(key);
  return isKeyOf(options, value) ? value : fallback;
}

export function Page({
  title,
  lede,
  pickers,
  children,
}: {
  title: string;
  lede: string;
  pickers: ReactNode;
  children: ReactNode;
}) {
  return (
    <div {...stylex.props(s.page)}>
      <header {...stylex.props(s.header)}>
        <h1 {...stylex.props(s.h1)}>{title}</h1>
        <p {...stylex.props(s.lede)}>{lede}</p>
        <div {...stylex.props(s.pickers)}>{pickers}</div>
      </header>
      {children}
    </div>
  );
}

export function Section({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <h2 {...stylex.props(s.h2)}>{title}</h2>
        <p {...stylex.props(s.note)}>{note}</p>
      </div>
      {children}
    </section>
  );
}

/** Two children side by side, stacking on narrow screens. */
export function Pair({ children }: { children: ReactNode }) {
  return <div {...stylex.props(s.pair)}>{children}</div>;
}

export function Picker<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<K, { label: string }>;
  value: K;
  onChange: (value: K) => void;
}) {
  return (
    <div {...stylex.props(s.picker)}>
      <span {...stylex.props(s.pickerLabel)}>{label}</span>
      <div {...stylex.props(s.segments)} role="radiogroup" aria-label={label}>
        {keysOf(options).map((key) => (
          <button
            key={key}
            type="button"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a segmented control, styled as one
            role="radio"
            aria-checked={key === value}
            onClick={() => onChange(key)}
            {...stylex.props(s.segment, key === value && s.segmentOn)}
          >
            {options[key].label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Option({
  label,
  selected,
  onSelect,
  children,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <div {...stylex.props(s.option, selected && s.optionOn)}>
      <button type="button" onClick={onSelect} {...stylex.props(s.optionLabel)}>
        <span {...stylex.props(s.radio, selected && s.radioOn)} />
        {label}
      </button>
      <div {...stylex.props(s.optionBody)}>{children}</div>
    </div>
  );
}

const s = stylex.create({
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
  h1: {
    fontSize: 28,
    lineHeight: "36px",
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
  },
  lede: { maxWidth: 720, color: color.textSecondary },
  pickers: { display: "flex", flexWrap: "wrap", gap: 16, marginTop: 8 },
  picker: { display: "flex", flexDirection: "column", gap: 6 },
  pickerLabel: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  segments: {
    display: "inline-flex",
    padding: 2,
    gap: 2,
    borderRadius: 8,
    backgroundColor: color.surfaceSunken,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  segment: {
    height: 28,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
    },
    color: color.textSecondary,
    cursor: "pointer",
    outline: { ":focus-visible": `2px solid ${color.focus}` },
  },
  segmentOn: {
    backgroundColor: {
      default: color.surfaceRaised,
      ":hover": color.surfaceRaised,
    },
    color: color.textPrimary,
    fontWeight: 500,
    boxShadow: `0 0 0 1px ${color.strokeDefault}`,
  },
  section: { display: "flex", flexDirection: "column", gap: 16 },
  sectionHead: { display: "flex", flexDirection: "column", gap: 4 },
  h2: { fontSize: 18, lineHeight: "24px", fontWeight: 600 },
  note: { color: color.textMuted, maxWidth: 760 },
  pair: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr) minmax(0, 1fr)",
      "@media (max-width: 1100px)": "minmax(0, 1fr)",
    },
    gap: 16,
  },
  option: {
    display: "grid",
    gridTemplateColumns: {
      default: "140px 1fr",
      "@media (max-width: 700px)": "1fr",
    },
    gap: 12,
    padding: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  optionOn: {
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceSunken,
  },
  optionLabel: {
    display: "flex",
    alignItems: "start",
    gap: 8,
    alignSelf: "start",
    minHeight: 28,
    paddingBlock: 4,
    textAlign: "start",
    lineHeight: "20px",
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: color.textPrimary,
    fontWeight: 500,
    cursor: "pointer",
    outline: { ":focus-visible": `2px solid ${color.focus}` },
    outlineOffset: 2,
  },
  radio: {
    width: 14,
    height: 14,
    flexShrink: 0,
    marginTop: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
  },
  radioOn: { borderWidth: 4, borderColor: color.accentSolid },
  optionBody: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 },
});
