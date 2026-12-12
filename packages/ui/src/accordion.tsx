"use client";

import { Accordion as BaseAccordion } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { focus } from "./focus.ts";
import { iconChevronDown } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius } from "./tokens.stylex.ts";

type RootProps = ComponentProps<typeof BaseAccordion.Root>;

export interface AccordionProps extends Pick<
  RootProps,
  "value" | "defaultValue" | "onValueChange" | "multiple" | "disabled"
> {
  /** The items, each an `AccordionItem`. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * Rows that each open to show more beneath them, such as a list of tasks
 * whose steps are a press away. One row opens at a time unless `multiple`
 * is set. The rows are divided by a hairline, and each row's heading is
 * the whole width, so a finger can open it anywhere.
 */
export function Accordion({ children, xstyle, ...props }: AccordionProps) {
  return (
    <BaseAccordion.Root {...props} {...stylex.props(s.root, xstyle)}>
      {children}
    </BaseAccordion.Root>
  );
}

export interface AccordionItemProps {
  /** Identifies the row in the accordion's value. */
  value: string | number;
  /**
   * What the row shows while closed, beside its chevron: a name, and any
   * reading or mark that says what opening it will tell.
   */
  title: ReactNode;
  /** What the row shows once open. */
  children: ReactNode;
  /**
   * Keeps the row from opening or closing, and draws its heading quieter,
   * with no hover or press.
   */
  disabled?: boolean;
  xstyle?: stylex.StyleXStyles;
}

/** A row of an `Accordion`: a heading that opens a panel beneath it. */
export function AccordionItem({
  value,
  title,
  children,
  disabled,
  xstyle,
}: AccordionItemProps) {
  return (
    <BaseAccordion.Item
      value={value}
      {...(disabled === undefined ? {} : { disabled })}
      {...stylex.props(s.item, xstyle)}
    >
      <BaseAccordion.Header {...stylex.props(s.header)}>
        <BaseAccordion.Trigger
          render={(props, state) => (
            <button
              {...props}
              type="button"
              {...stylex.props(
                s.trigger,
                focus.ring,
                state.disabled && s.disabled,
              )}
            >
              <span {...stylex.props(s.title)}>{title}</span>
              <Icon
                icon={iconChevronDown}
                size="sm"
                xstyle={[s.chevron, state.open && s.chevronOpen]}
              />
            </button>
          )}
        />
      </BaseAccordion.Header>
      <BaseAccordion.Panel {...stylex.props(s.panel)}>
        {children}
      </BaseAccordion.Panel>
    </BaseAccordion.Item>
  );
}

const s = stylex.create({
  root: { display: "flex", flexDirection: "column", minWidth: 0 },
  item: {
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    minWidth: 0,
  },
  header: { margin: 0, font: "inherit" },
  trigger: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    minWidth: 0,
    paddingBlock: 12,
    paddingInline: 8,
    marginInline: -8,
    boxSizing: "content-box",
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    color: color.textPrimary,
    font: "inherit",
    textAlign: "start",
    cursor: "pointer",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
  },
  // A row that cannot open: quieter, with no hover or press.
  disabled: {
    color: color.textMuted,
    backgroundColor: "transparent",
    cursor: "not-allowed",
  },
  title: { flexGrow: 1, minWidth: 0 },
  chevron: {
    flexShrink: 0,
    color: color.textMuted,
    transitionProperty: "rotate",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  chevronOpen: { rotate: "180deg" },
  panel: { paddingBottom: 16, minWidth: 0 },
});
