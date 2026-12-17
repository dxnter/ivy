"use client";

import * as stylex from "@stylexjs/stylex";
import { createContext, useContext, useMemo, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { CopyButton } from "./copy-button.tsx";
import { iconEye, iconEyeOff } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { Masked, usePrivacy } from "./privacy.tsx";
import { color, size as sizes, text } from "./tokens.stylex.ts";

// Labels and their values, as a real description list: `dt` and `dd` pairs,
// each pair in a `div` so it can be drawn as a row. The list sits in a
// container of its own, so it responds to the space it is given rather than
// to the window: a list in a narrow side panel stacks as it would on a phone.

export type DescriptionListLayout = "horizontal" | "inline" | "stacked";
type Size = "sm" | "md";

interface Look {
  horizontal: boolean;
  /** Labels stay beside their values however narrow the list. */
  inline: boolean;
  size: Size;
  divided: boolean;
}

const LookContext = createContext<Look>({
  horizontal: true,
  inline: false,
  size: "md",
  divided: false,
});

export interface DescriptionListProps extends Omit<
  ComponentProps<"dl">,
  "className" | "style"
> {
  /**
   * `horizontal` puts the labels in a column beside their values, and stacks
   * each label over its value once the list is narrower than 400px, as on a
   * phone. `inline` keeps the labels beside their values at every width, for
   * short labels in a details sheet on a phone; a long value wraps within its
   * own column. `stacked` puts each label above its value, in `columns`.
   * @default "horizontal"
   */
  layout?: DescriptionListLayout;
  /**
   * Horizontal and inline only: the label column's width, as a length. By default it
   * fits the longest label, up to 40% of the list.
   */
  labelWidth?: number | string;
  /**
   * Stacked only: how many columns the items flow into on a wide list. A list
   * narrower than 640px takes two at most, and one below 400px.
   * @default 1
   */
  columns?: number;
  /** A rule between items, for a long list of facts. */
  divided?: boolean;
  /**
   * `sm` for a side panel or a card's footer.
   * @default "md"
   */
  size?: Size;
  xstyle?: stylex.StyleXStyles;
  /** DescriptionItems. */
  children: ReactNode;
}

/**
 * Facts about one thing, each a label and a value: a record's details, a
 * file's properties, the settings in effect. Data compared across rows is
 * a Table instead.
 */
export function DescriptionList({
  layout = "horizontal",
  labelWidth,
  columns = 1,
  divided = false,
  size = "md",
  xstyle,
  children,
  ...props
}: DescriptionListProps) {
  const inline = layout === "inline";
  const horizontal = layout === "horizontal" || inline;
  const width =
    labelWidth === undefined
      ? "fit-content(40%)"
      : typeof labelWidth === "number"
        ? `${labelWidth}px`
        : labelWidth;
  const wideColumns = Math.max(1, Math.floor(columns));
  const look = useMemo(
    () => ({ horizontal, inline, size, divided }),
    [horizontal, inline, size, divided],
  );
  return (
    <LookContext value={look}>
      <div {...stylex.props(s.container, xstyle)}>
        <dl
          {...props}
          {...stylex.props(
            s.list,
            horizontal
              ? s.horizontal(width)
              : s.stacked(
                  `repeat(${Math.min(wideColumns, 2)}, minmax(0, 1fr))`,
                  `repeat(${wideColumns}, minmax(0, 1fr))`,
                ),
            !divided && gaps[size],
          )}
        >
          {children}
        </dl>
      </div>
    </LookContext>
  );
}

export interface DescriptionItemProps extends Omit<
  ComponentProps<"div">,
  "className" | "style"
> {
  /** What the value is: "Size", "Created", "Owner". */
  label: ReactNode;
  /** The value: text, a number, a badge or a link. */
  children: ReactNode;
  /**
   * Adds a copy button beside the value. It copies `copyValue`, or the
   * value itself when that is text. Needs a `ToastProvider`, which says when
   * the browser refuses a copy.
   */
  copyable?: boolean;
  /**
   * What the copy button copies, when the value is not plain text or reads
   * differently from what is copied, such as a shortened key. A masked
   * value that is not text needs it.
   */
  copyValue?: string;
  /**
   * Hides the value behind six dots, with a button beside it that shows it.
   * The hidden value is not in the page; a copy button still copies it. A
   * `PrivacyProvider` that hides values keeps it hidden, and disables both
   * buttons.
   */
  masked?: boolean;
  xstyle?: stylex.StyleXStyles;
}

/** One label and its value in a DescriptionList. */
export function DescriptionItem({
  label,
  children,
  copyable = false,
  copyValue,
  masked = false,
  xstyle,
  ...props
}: DescriptionItemProps) {
  const { horizontal, inline, size, divided } = useContext(LookContext);
  const { hidden: privacy } = usePrivacy();
  const [shown, setShown] = useState(false);
  const valueRef = useRef<HTMLSpanElement>(null);
  const hidden = privacy || !shown;
  const named = typeof label === "string" ? label : "value";
  const text =
    copyValue ??
    (typeof children === "string" || typeof children === "number"
      ? String(children)
      : undefined);
  const actions = copyable || masked;
  return (
    <div
      {...props}
      {...stylex.props(
        s.item,
        horizontal && s.itemHorizontal,
        inline && s.itemInline,
        divided && s.rule,
        divided && padding[size],
        xstyle,
      )}
    >
      <dt {...stylex.props(s.label, labels[size])}>{label}</dt>
      <dd
        {...stylex.props(s.value, values[size], actions && s.valueWithActions)}
      >
        {actions ? (
          <>
            <span ref={valueRef} {...stylex.props(s.valueText)}>
              {masked ? <Masked hidden={hidden}>{children}</Masked> : children}
            </span>
            <span {...stylex.props(s.actions, actionMargins[size])}>
              {masked && (
                <IconButton
                  label={`Show ${named}`}
                  icon={hidden ? iconEyeOff : iconEye}
                  size="sm"
                  aria-pressed={!hidden}
                  disabled={privacy}
                  onClick={() => setShown(!shown)}
                />
              )}
              {copyable && (
                <CopyButton
                  label={`Copy ${named}`}
                  size="sm"
                  // Text that is not given is read from the value as shown.
                  value={text ?? (() => valueRef.current?.textContent ?? "")}
                />
              )}
            </span>
          </>
        ) : (
          children
        )}
      </dd>
    </div>
  );
}

const narrow = "@container ivy-description-list (max-width: 399px)";
const medium = "@container ivy-description-list (min-width: 400px)";
const wide = "@container ivy-description-list (min-width: 640px)";

const s = stylex.create({
  container: {
    containerType: "inline-size",
    containerName: "ivy-description-list",
    minWidth: 0,
  },
  list: { display: "grid", margin: 0, minWidth: 0 },
  horizontal: (labelColumn: string) => ({
    columnGap: 16,
    gridTemplateColumns: `${labelColumn} minmax(0, 1fr)`,
  }),
  stacked: (mediumColumns: string, wideColumns: string) => ({
    columnGap: 24,
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [medium]: mediumColumns,
      [wide]: wideColumns,
    },
  }),
  item: {
    display: "flex",
    flexDirection: "column",
    rowGap: 2,
    minWidth: 0,
  },
  // Each item spans both columns and shares them through a subgrid, so
  // every label lines up however long its value runs. Narrow, the pair
  // stacks: label over value.
  itemHorizontal: {
    display: { default: "grid", [narrow]: "flex" },
    gridTemplateColumns: "subgrid",
    gridColumn: "1 / -1",
    alignItems: { default: "baseline", [narrow]: "stretch" },
    columnGap: 16,
  },
  itemInline: { display: "grid", alignItems: "baseline" },
  rule: {
    borderBlockEndWidth: { default: 1, ":last-child": 0 },
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.strokeSubtle,
  },
  label: {
    minWidth: 0,
    color: color.textMuted,
    overflowWrap: "anywhere",
  },
  value: {
    margin: 0,
    minWidth: 0,
    color: color.textPrimary,
    overflowWrap: "anywhere",
  },
  // The buttons sit at the value's end, centered beside it; the value's
  // text keeps the baseline the label lines up with.
  valueWithActions: {
    display: "flex",
    alignItems: "center",
    columnGap: 8,
  },
  valueText: { flexGrow: 1, minWidth: 0 },
  actions: { display: "flex", flexShrink: 0, gap: 2 },
});

const gaps = stylex.create({
  sm: { rowGap: 8 },
  md: { rowGap: 12 },
});

const padding = stylex.create({
  sm: { paddingBlock: 8 },
  md: { paddingBlock: 10 },
});

const labels = stylex.create({
  sm: { fontSize: text.captionSize, lineHeight: text.captionLeading },
  md: { fontSize: text.smallSize, lineHeight: text.smallLeading },
});

// With a mouse, the buttons keep their full target but take only a line of
// the value's height, so an item with buttons is as tall as one without.
// Under a finger their larger targets would reach into the next item, so
// the item grows to hold them instead.
const actionMargins = stylex.create({
  sm: {
    marginBlock: {
      default: `calc((${text.smallLeading} - ${sizes.controlSm}) / 2)`,
      [media.coarse]: 0,
    },
  },
  md: {
    marginBlock: {
      default: `calc((${text.bodyLeading} - ${sizes.controlSm}) / 2)`,
      [media.coarse]: 0,
    },
  },
});

const values = stylex.create({
  sm: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  md: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
});
