"use client";

import * as stylex from "@stylexjs/stylex";
import { useId, useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "./button.tsx";
import type { IconSlot } from "./icon.tsx";
import { onDemand, useStandIn } from "./on-demand.ts";
import { color, font, text } from "./tokens.stylex.ts";

export interface PageHeaderProps extends Omit<
  ComponentProps<"header">,
  "className" | "style" | "title"
> {
  /** The page's name. */
  title: ReactNode;
  /**
   * The title's heading level: 1 for a page, lower inside one.
   * @default 1
   */
  level?: 1 | 2 | 3;
  /** A line under the title: what the page is, or when it last changed. */
  description?: ReactNode;
  /** Above the title: breadcrumbs or a link back. */
  eyebrow?: ReactNode;
  /** Buttons for the page. The primary action goes last. */
  actions?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * The top of a page: its title, a line of context and its actions. Actions
 * wrap under the title when there is no room beside it.
 */
export function PageHeader({
  title,
  level = 1,
  description,
  eyebrow,
  actions,
  xstyle,
  ...props
}: PageHeaderProps) {
  const Heading = `h${level}` as const;
  return (
    <header {...props} {...stylex.props(s.header, xstyle)}>
      <div {...stylex.props(s.heading)}>
        {eyebrow != null && <div {...stylex.props(s.eyebrow)}>{eyebrow}</div>}
        <Heading {...stylex.props(s.title)}>{title}</Heading>
        {description != null && (
          <p {...stylex.props(s.description)}>{description}</p>
        )}
      </div>
      {actions != null && <div {...stylex.props(s.actions)}>{actions}</div>}
    </header>
  );
}

const s = stylex.create({
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    columnGap: 16,
    rowGap: 12,
  },
  heading: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
    flexBasis: 240,
    flexGrow: 1,
  },
  eyebrow: {
    marginBottom: 4,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  title: {
    margin: 0,
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    color: color.textPrimary,
  },
  description: { margin: 0, color: color.textMuted },
  actions: {
    maxWidth: "100%",
    minWidth: 0,
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
});

export type GroupAction = {
  id: string;
  label: string;
  icon?: IconSlot;
  /** Larger numbers stay visible longer. Ties keep the earlier item. */
  priority?: number;
  disabled?: boolean;
} & (
  | { href: string; onClick?: never; danger?: never }
  | { href?: never; onClick: () => void; danger?: boolean }
);

export interface ActionGroupProps {
  label: string;
  /** Always visible, last in tab order. */
  primary: ReactNode;
  actions: ReadonlyArray<GroupAction>;
  moreLabel?: string;
}

/** The More menu, loaded once the page is idle or on its first press. */
const actionGroupMenu = onDemand(() => import("./action-group-menu.tsx"));

/** Page actions that move into a menu as their container narrows. */
export function ActionGroup({
  label,
  primary,
  actions,
  moreLabel = "More",
}: ActionGroupProps) {
  const root = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<Array<string>>([]);
  const [open, setOpen] = useState(false);
  const restore = useRef<HTMLElement | null>(null);
  const triggerId = useId();
  useLayoutEffect(() => {
    restore.current?.focus({ preventScroll: true });
    restore.current = null;
    const group = root.current;
    const trigger = more.current;
    const primaryBox = main.current;
    if (
      !group ||
      !trigger ||
      !primaryBox ||
      open ||
      typeof ResizeObserver === "undefined"
    ) {
      return;
    }
    const slots = Array.from(
      group.querySelectorAll<HTMLElement>(":scope > [data-action]"),
    );
    const measure = () => {
      const gap = Number.parseFloat(getComputedStyle(group).columnGap) || 0;
      const width = (el: HTMLElement) => el.getBoundingClientRect().width + gap;
      const ranked = slots.map((node, i) => ({
        node,
        priority: actions[i]?.priority ?? 0,
        id: node.dataset.action ?? "",
        size: width(node),
      }));
      let needed = ranked.reduce(
        (total, entry) => total + entry.size,
        width(primaryBox) - gap,
      );
      const available = group.clientWidth;
      const next: Array<string> = [];
      if (needed > available) {
        needed += width(trigger);
        for (const entry of ranked
          .reverse()
          .sort((left, right) => left.priority - right.priority)) {
          next.push(entry.id);
          needed -= entry.size;
          if (needed <= available) {
            break;
          }
        }
      }
      if (
        next.length === hidden.length &&
        next.every((id) => hidden.includes(id))
      ) {
        return;
      }
      const active = document.activeElement;
      if (
        ranked.some(
          (entry) => next.includes(entry.id) && entry.node.contains(active),
        )
      ) {
        restore.current = trigger.querySelector("button");
      } else if (next.length === 0 && trigger.contains(active)) {
        const target = slots.find(
          (node) =>
            hidden.includes(node.dataset.action ?? "") &&
            node.querySelector("a[href],button:enabled"),
        );
        restore.current = (target ?? primaryBox).querySelector(
          "a[href],button:enabled",
        );
      }
      setHidden(next);
    };
    const observer = new ResizeObserver(measure);
    for (const el of [group, trigger, primaryBox, ...slots]) {
      observer.observe(el);
    }
    measure();
    return () => observer.disconnect();
  }, [actions, hidden, open]);
  const overflow = actions.filter((action) => hidden.includes(action.id));
  const menu = useStandIn(actionGroupMenu, overflow.length > 0);
  return (
    <div
      role="group"
      aria-label={label}
      ref={root}
      {...stylex.props(groupStyles.row)}
    >
      {actions.map((action) => {
        const moved = hidden.includes(action.id);
        return (
          <div
            key={action.id}
            data-action={action.id}
            inert={moved}
            {...stylex.props(groupStyles.slot, moved && groupStyles.measure)}
          >
            <Button
              disabled={action.disabled ?? false}
              icon={action.icon}
              variant={action.danger ? "danger-subtle" : "secondary"}
              {...(action.href !== undefined
                ? { href: action.href }
                : { onClick: action.onClick })}
            >
              {action.label}
            </Button>
          </div>
        );
      })}
      <div
        ref={more}
        inert={!overflow.length}
        {...stylex.props(
          groupStyles.slot,
          !overflow.length && groupStyles.measure,
        )}
      >
        {menu.module === undefined ? (
          // Until the menu's module loads, a button with its trigger's
          // markup stands in for the trigger.
          <Button
            {...menu.standIn}
            aria-haspopup="menu"
            aria-expanded={false}
            id={triggerId}
          >
            {moreLabel}
          </Button>
        ) : (
          <menu.module.ActionGroupMenu
            trigger={
              <Button ref={menu.trigger} id={triggerId}>
                {moreLabel}
              </Button>
            }
            open={open}
            onOpenChange={setOpen}
            actions={overflow}
          />
        )}
      </div>
      <div ref={main} {...stylex.props(groupStyles.slot)}>
        {primary}
      </div>
    </div>
  );
}

const groupStyles = stylex.create({
  row: {
    position: "relative",
    display: "flex",
    justifyContent: "flex-end",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    width: "100%",
    minWidth: 0,
  },
  slot: { flexShrink: 0, width: "max-content" },
  // The same nodes provide intrinsic widths even while their menu items are shown.
  measure: {
    position: "absolute",
    insetInlineEnd: 0,
    visibility: "hidden",
    pointerEvents: "none",
  },
});
