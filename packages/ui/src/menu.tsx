"use client";

import { Menu as BaseMenu } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { iconCheck, iconChevronRight } from "./icon-set.ts";
import { Icon, isIconDefinition, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { offstage, popup } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";
import { color, text } from "./tokens.stylex.ts";

// A list of actions behind a button. Items run an action and close the menu;
// checkbox and radio items set an option and keep it open; link items go
// somewhere; submenus nest. Arrow keys move, typing jumps to an item, and
// Escape closes.

type RootProps = ComponentProps<typeof BaseMenu.Root>;
type PositionerProps = ComponentProps<typeof BaseMenu.Positioner>;
type PopupProps = ComponentProps<typeof BaseMenu.Popup>;

export interface MenuProps extends Pick<
  RootProps,
  "open" | "defaultOpen" | "onOpenChange" | "modal" | "disabled"
> {
  /** The element that opens the menu: a Button or IconButton. */
  trigger: ReactElement;
  /** @default "bottom" */
  side?: PositionerProps["side"];
  /** @default "start" */
  align?: PositionerProps["align"];
  /** Opens while the trigger is hovered, for menus in a menu bar. */
  openOnHover?: boolean;
  /**
   * Where focus goes on close. Defaults to the trigger. Give it somewhere
   * else when an item removes the trigger, as deleting the row it sits on.
   */
  finalFocus?: PopupProps["finalFocus"];
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

/**
 * A list of actions behind a button, for the actions on one thing or the
 * settings of a view. It opens below the trigger, moves to stay on screen,
 * and returns focus to the trigger when it closes.
 */
export function Menu({
  trigger,
  side = "bottom",
  align = "start",
  openOnHover = false,
  finalFocus,
  xstyle,
  children,
  ...root
}: MenuProps) {
  return (
    <BaseMenu.Root {...root}>
      <BaseMenu.Trigger render={trigger} openOnHover={openOnHover} />
      <MenuPopup
        side={side}
        align={align}
        sideOffset={4}
        finalFocus={finalFocus}
        xstyle={xstyle}
      >
        {children}
      </MenuPopup>
    </BaseMenu.Root>
  );
}

/** The menu's surface, shared with ContextMenu. */
export function MenuPopup({
  side,
  align,
  sideOffset,
  alignOffset,
  anchor,
  finalFocus,
  xstyle,
  children,
}: {
  side: PositionerProps["side"];
  align: PositionerProps["align"];
  sideOffset: number;
  alignOffset?: number;
  /** What the menu opens beside, in place of its trigger. */
  anchor?: PositionerProps["anchor"] | undefined;
  /** Where focus goes on close, in place of the trigger. */
  finalFocus?: PopupProps["finalFocus"] | undefined;
  xstyle?: stylex.StyleXStyles | undefined;
  children: ReactNode;
}) {
  const container = usePortalContainer();
  const look = (state: BaseMenu.Popup.State) =>
    stylex.props(
      popup.surface,
      s.surface,
      offstage(state.transitionStatus) && popup.hidden,
      xstyle,
    );
  return (
    <BaseMenu.Portal {...(container ? { container } : {})}>
      <BaseMenu.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        {...(alignOffset === undefined ? {} : { alignOffset })}
        {...(anchor === undefined ? {} : { anchor })}
        collisionPadding={8}
        positionMethod={container ? "fixed" : "absolute"}
        {...stylex.props(popup.positioner)}
      >
        <BaseMenu.Popup
          {...(finalFocus === undefined ? {} : { finalFocus })}
          className={(state) => look(state).className}
          style={(state) => look(state).style}
        >
          {children}
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
}

interface ItemLook {
  /**
   * Before the label: an icon from the set, drawn at 16px, or an element,
   * drawn at its own size, such as a 24 to 28px tile for an app or a person.
   */
  icon?: IconSlot | undefined;
  /** The keys for the same action, shown at the end: "⌘D". */
  shortcut?: ReactNode;
  /**
   * `danger` for an item that destroys something.
   * @default "default"
   */
  tone?: "default" | "danger";
  xstyle?: stylex.StyleXStyles;
}

type ItemState = { highlighted: boolean; disabled?: boolean };

const itemLook =
  (
    tone: ItemLook["tone"],
    xstyle: ItemLook["xstyle"],
    extra?: stylex.StyleXStyles,
  ) =>
  (state: ItemState) =>
    stylex.props(
      popup.item,
      s.item,
      extra,
      tone === "danger" && s.danger,
      state.highlighted &&
        (tone === "danger" ? s.dangerHighlighted : popup.highlighted),
      state.disabled && popup.disabled,
      xstyle,
    );

function ItemBody({
  icon,
  shortcut,
  children,
}: {
  icon?: IconSlot | undefined;
  shortcut?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      {icon != null && (
        <span {...stylex.props(isIconDefinition(icon) ? s.icon : s.art)}>
          {renderIcon(icon, "md")}
        </span>
      )}
      <span {...stylex.props(s.label)}>{children}</span>
      {shortcut != null && (
        <span {...stylex.props(s.shortcut)}>{shortcut}</span>
      )}
    </>
  );
}

export interface MenuItemProps
  extends
    ItemLook,
    Omit<
      ComponentProps<typeof BaseMenu.Item>,
      "className" | "style" | "render" | "children"
    > {
  children: ReactNode;
}

/** An action. It runs on click or Enter and closes the menu. */
export function MenuItem({
  icon,
  shortcut,
  tone = "default",
  xstyle,
  children,
  ...props
}: MenuItemProps) {
  const look = itemLook(tone, xstyle);
  return (
    <BaseMenu.Item
      {...props}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      <ItemBody icon={icon} shortcut={shortcut}>
        {children}
      </ItemBody>
    </BaseMenu.Item>
  );
}

export interface MenuLinkItemProps
  extends
    Omit<ItemLook, "tone">,
    Omit<
      ComponentProps<typeof BaseMenu.LinkItem>,
      "className" | "style" | "render" | "children" | "closeOnClick"
    > {
  /**
   * Closes the menu when the link is chosen, since a router that navigates
   * without reloading leaves the page, and the menu, in place.
   * @default true
   */
  closeOnClick?: boolean;
  /** Draws this one link, in place of the LinkProvider's. */
  renderLink?: RenderLink;
  children: ReactNode;
}

/**
 * A link: it navigates, opens in a new tab with a modifier, and is an `<a>`.
 * It goes through the nearest LinkProvider, so the app's router handles it.
 */
export function MenuLinkItem({
  icon,
  shortcut,
  closeOnClick = true,
  renderLink,
  xstyle,
  children,
  ...props
}: MenuLinkItemProps) {
  const draw = useRenderLink(renderLink);
  const look = itemLook("default", xstyle, s.link);
  return (
    <BaseMenu.LinkItem
      {...props}
      closeOnClick={closeOnClick}
      // The menu's props, its keys and its closing included, go onto the
      // router's link, which draws the one anchor.
      render={(linkProps) => <>{draw(linkProps)}</>}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      <ItemBody icon={icon} shortcut={shortcut}>
        {children}
      </ItemBody>
    </BaseMenu.LinkItem>
  );
}

export interface MenuCheckboxItemProps
  extends
    Omit<ItemLook, "tone">,
    Omit<
      ComponentProps<typeof BaseMenu.CheckboxItem>,
      "className" | "style" | "render" | "children"
    > {
  children: ReactNode;
}

/**
 * An option that is on or off. It stays open so several can be set. With an
 * `icon` the icon leads and the check moves to the end, so the label lines
 * up with the items around it that have icons.
 */
export function MenuCheckboxItem({
  icon,
  shortcut,
  xstyle,
  children,
  ...props
}: MenuCheckboxItemProps) {
  const look = itemLook("default", xstyle, icon == null && s.checkable);
  const check = (
    <BaseMenu.CheckboxItemIndicator
      keepMounted
      className={(state) =>
        stylex.props(s.check, !state.checked && s.unchecked).className
      }
    >
      <CheckMark />
    </BaseMenu.CheckboxItemIndicator>
  );
  return (
    <BaseMenu.CheckboxItem
      {...props}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      {icon == null && check}
      <ItemBody icon={icon} shortcut={shortcut}>
        {children}
      </ItemBody>
      {icon != null && check}
    </BaseMenu.CheckboxItem>
  );
}

export interface MenuRadioGroupProps extends Omit<
  ComponentProps<typeof BaseMenu.RadioGroup>,
  "className" | "style" | "render"
> {
  /** A heading above the options, such as "Sort by". */
  label?: ReactNode;
}

/** One choice among several. Put MenuRadioItems inside. */
export function MenuRadioGroup({
  label,
  children,
  ...props
}: MenuRadioGroupProps) {
  return (
    <BaseMenu.RadioGroup {...props} {...stylex.props(popup.group)}>
      {label != null && (
        <BaseMenu.GroupLabel {...stylex.props(popup.groupLabel)}>
          {label}
        </BaseMenu.GroupLabel>
      )}
      {children}
    </BaseMenu.RadioGroup>
  );
}

export interface MenuRadioItemProps
  extends
    Omit<ItemLook, "icon" | "tone">,
    Omit<
      ComponentProps<typeof BaseMenu.RadioItem>,
      "className" | "style" | "render" | "children"
    > {
  children: ReactNode;
}

/**
 * One option in a MenuRadioGroup. Choosing it sets the group's value, and
 * the menu stays open.
 */
export function MenuRadioItem({
  shortcut,
  xstyle,
  children,
  ...props
}: MenuRadioItemProps) {
  const look = itemLook("default", xstyle, s.checkable);
  return (
    <BaseMenu.RadioItem
      {...props}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      <BaseMenu.RadioItemIndicator
        keepMounted
        className={(state) =>
          stylex.props(s.check, !state.checked && s.unchecked).className
        }
      >
        <CheckMark />
      </BaseMenu.RadioItemIndicator>
      <ItemBody shortcut={shortcut}>{children}</ItemBody>
    </BaseMenu.RadioItem>
  );
}

// The indicator stays mounted, hidden while unchecked, so the label never
// shifts when an option is set.
function CheckMark() {
  return <Icon icon={iconCheck} size="sm" />;
}

export interface MenuGroupProps extends Omit<
  ComponentProps<typeof BaseMenu.Group>,
  "className" | "style" | "render"
> {
  /** A heading above the items, such as "Columns". */
  label?: ReactNode;
  children: ReactNode;
}

/** Related items gathered under an optional heading. */
export function MenuGroup({ label, children, ...props }: MenuGroupProps) {
  return (
    <BaseMenu.Group {...props} {...stylex.props(popup.group)}>
      {label != null && (
        <BaseMenu.GroupLabel {...stylex.props(popup.groupLabel)}>
          {label}
        </BaseMenu.GroupLabel>
      )}
      {children}
    </BaseMenu.Group>
  );
}

export type MenuSeparatorProps = Omit<
  ComponentProps<typeof BaseMenu.Separator>,
  "className" | "style" | "render"
>;

/** A line between groups of items, such as before a destructive item. */
export function MenuSeparator(props: MenuSeparatorProps) {
  return <BaseMenu.Separator {...props} {...stylex.props(popup.separator)} />;
}

export interface MenuSubmenuProps {
  /** The item that opens the submenu, such as "Move to". */
  label: ReactNode;
  /** A 16px icon before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /** Keeps the item in the list, dimmed, and the submenu closed. */
  disabled?: boolean;
  /** The submenu's items: the same items a menu takes. */
  children: ReactNode;
}

/** A nested menu. It opens on hover, on click, or with the right arrow key. */
export function MenuSubmenu({
  label,
  icon,
  disabled,
  children,
}: MenuSubmenuProps) {
  const look = (state: BaseMenu.SubmenuTrigger.State) =>
    stylex.props(
      popup.item,
      s.item,
      (state.highlighted || state.open) && popup.highlighted,
      state.disabled && popup.disabled,
    );
  return (
    <BaseMenu.SubmenuRoot {...(disabled === undefined ? {} : { disabled })}>
      <BaseMenu.SubmenuTrigger
        className={(state) => look(state).className}
        style={(state) => look(state).style}
      >
        <ItemBody icon={icon}>{label}</ItemBody>
        <Icon icon={iconChevronRight} size="sm" xstyle={s.chevron} />
      </BaseMenu.SubmenuTrigger>
      <MenuPopup
        side="inline-end"
        align="start"
        sideOffset={-2}
        alignOffset={-5}
      >
        {children}
      </MenuPopup>
    </BaseMenu.SubmenuRoot>
  );
}

const s = stylex.create({
  surface: {
    minWidth: "max(var(--anchor-width), 12rem)",
    maxHeight: "var(--available-height)",
    padding: 4,
    overflowY: "auto",
  },
  // A menu item is a row: icon, label, then shortcut at the far end.
  item: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    color: color.textPrimary,
    textDecoration: "none",
  },
  link: { color: color.textPrimary },
  checkable: { paddingInlineStart: 6 },
  danger: { color: color.dangerText },
  dangerHighlighted: { backgroundColor: color.dangerSubtle },
  icon: {
    display: "grid",
    placeItems: "center",
    width: 16,
    height: 16,
    flexShrink: 0,
    color: color.textSecondary,
  },
  // An element in the icon's place, such as an app's tile, keeps its own
  // size, and the row grows to hold it.
  art: {
    display: "grid",
    placeItems: "center",
    minWidth: 16,
    minHeight: 16,
    flexShrink: 0,
    color: color.textSecondary,
  },
  label: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  shortcut: {
    marginInlineStart: 16,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    letterSpacing: "0.04em",
    whiteSpace: "nowrap",
  },
  check: {
    display: "grid",
    placeItems: "center",
    width: 16,
    height: 16,
    flexShrink: 0,
  },
  unchecked: { visibility: "hidden" },
  chevron: { flexShrink: 0, marginInlineEnd: -2, color: color.textMuted },
});
