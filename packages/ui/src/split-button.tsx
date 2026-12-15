"use client";

import { Menu as BaseMenu } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useRef } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";

import { Button, IconButton } from "./button.tsx";
import type { ButtonAsButtonProps } from "./button.tsx";
import { iconChevronDown } from "./icon-set.ts";
import type { IconSlot } from "./icon.tsx";
import { MenuPopup } from "./menu.tsx";
import { color } from "./tokens.stylex.ts";

type Variant = NonNullable<ButtonAsButtonProps["variant"]>;

export interface SplitButtonProps {
  /** The main action's words, such as "Send". */
  label: ReactNode;
  /** An icon before the main action's words. */
  icon?: IconSlot | undefined;
  /** Runs the main action. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Button's variants, drawn across both halves.
   * @default "secondary"
   */
  variant?: Variant;
  /**
   * Button's sizes: 28, 32 and 36px, 44px on touch screens.
   * @default "md"
   */
  size?: "sm" | "md" | "lg";
  /** Blocks both halves and takes them out of the tab order. */
  disabled?: boolean;
  /**
   * Shows a spinner on the main half and keeps the menu closed, with focus
   * and width unchanged.
   */
  loading?: boolean;
  /**
   * The accessible name of the half that opens the menu, such as "More send
   * options". It has no visible words.
   */
  menuLabel: string;
  /** The menu's items: MenuItem, MenuLinkItem, MenuSeparator and the rest. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A main action joined to a menu of related ones, such as Send beside
 * Schedule send. The two halves share one outline with a divider between
 * them; the chevron half opens the menu under the whole button.
 */
export function SplitButton({
  label,
  icon,
  onClick,
  variant = "secondary",
  size = "md",
  disabled = false,
  loading = false,
  menuLabel,
  children,
  xstyle,
}: SplitButtonProps) {
  const group = useRef<HTMLSpanElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const chevron = useRef<HTMLButtonElement>(null);
  // Whether Alt + Down Arrow on the main half opened the menu, so focus
  // goes back there on close rather than to the chevron.
  const fromMain = useRef(false);
  const openingFromMain = useRef(false);

  const onMainKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey && event.key === "ArrowDown" && !disabled && !loading) {
      event.preventDefault();
      // A click with no pointer detail is how Enter opens a menu: it lands
      // focus on the first item.
      openingFromMain.current = true;
      chevron.current?.click();
      openingFromMain.current = false;
    }
  };

  const bordered = variant === "secondary" || variant === "danger-subtle";

  return (
    <span ref={group} {...stylex.props(s.group, xstyle)}>
      <Button
        ref={main}
        variant={variant}
        size={size}
        disabled={disabled}
        loading={loading}
        icon={icon}
        onKeyDown={onMainKeyDown}
        {...(onClick === undefined ? {} : { onClick })}
        xstyle={[s.half, s.main]}
      >
        {label}
      </Button>
      <BaseMenu.Root
        disabled={disabled}
        onOpenChange={(open, details) => {
          if (!open) {
            return;
          }
          // The main action is running; its related actions wait for it.
          if (loading) {
            details.cancel();
            return;
          }
          fromMain.current = openingFromMain.current;
        }}
      >
        <BaseMenu.Trigger
          render={
            <IconButton
              ref={chevron}
              label={menuLabel}
              icon={iconChevronDown}
              variant={variant}
              size={size}
              disabled={disabled}
              xstyle={[
                s.half,
                s.chevron,
                bordered ? s.shareBorder : dividers[variant],
              ]}
            />
          }
        />
        <MenuPopup
          side="bottom"
          align="end"
          sideOffset={4}
          anchor={group}
          finalFocus={() => (fromMain.current ? main.current : true)}
        >
          {children}
        </MenuPopup>
      </BaseMenu.Root>
    </span>
  );
}

const s = stylex.create({
  group: {
    display: "inline-flex",
    alignItems: "stretch",
    flexShrink: 0,
    verticalAlign: "middle",
  },
  // A press tints each half but does not move it, so the join stays
  // straight; a focused half's ring sits above its neighbor.
  half: {
    position: "relative",
    zIndex: { default: "auto", ":focus-visible": 1 },
    transform: "none",
  },
  main: { borderStartEndRadius: 0, borderEndEndRadius: 0 },
  chevron: { borderStartStartRadius: 0, borderEndStartRadius: 0 },
  // An outlined variant overlaps its two borders into one divider.
  shareBorder: { marginInlineStart: -1 },
});

// A filled or ghost variant has no outline to share, so the chevron's
// leading border draws the divider.
const dividers = stylex.create({
  primary: {
    borderInlineStartColor:
      "color-mix(in oklab, currentColor 30%, transparent)",
  },
  danger: {
    borderInlineStartColor:
      "color-mix(in oklab, currentColor 30%, transparent)",
  },
  ghost: { borderInlineStartColor: color.strokeDefault },
  secondary: {},
  "danger-subtle": {},
});
