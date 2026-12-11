import * as stylex from "@stylexjs/stylex";
import { createContext, useContext } from "react";
import type { ComponentProps, ReactNode } from "react";

import { color, text } from "./tokens.stylex.ts";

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
  return (
    <LookContext value={{ horizontal, inline, size, divided }}>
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
  xstyle?: stylex.StyleXStyles;
}

/** One label and its value in a DescriptionList. */
export function DescriptionItem({
  label,
  children,
  xstyle,
  ...props
}: DescriptionItemProps) {
  const { horizontal, inline, size, divided } = useContext(LookContext);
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
      <dd {...stylex.props(s.value, values[size])}>{children}</dd>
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

const values = stylex.create({
  sm: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  md: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
});
