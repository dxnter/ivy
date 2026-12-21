"use client";

import { Menu as BaseMenu } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { createContext, useContext } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { iconCheck, iconChevronRight } from "./icon-set.ts";
import { Icon, isIconDefinition, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { usePhone } from "./narrow.ts";
import { overlay } from "./overlay.ts";
import { offstage, popup } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";
import { color, motion, radius, shadow, text } from "./tokens.stylex.ts";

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
   * How the menu opens: `popover` beside the trigger, `sheet` from the
   * bottom of the screen with larger rows and a Cancel item, or `auto`, a
   * sheet on phones (a coarse pointer under 640px wide) and a popover
   * elsewhere. A sheet ignores `side` and `align`.
   * @default "auto"
   */
  presentation?: "auto" | "popover" | "sheet";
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
  presentation = "auto",
  finalFocus,
  xstyle,
  children,
  ...root
}: MenuProps) {
  const phone = usePhone();
  const sheet = presentation === "sheet" || (presentation === "auto" && phone);
  return (
    <BaseMenu.Root {...root}>
      <BaseMenu.Trigger render={trigger} openOnHover={openOnHover} />
      {sheet ? (
        <MenuSheet finalFocus={finalFocus} xstyle={xstyle}>
          {children}
        </MenuSheet>
      ) : (
        <MenuPopup
          side={side}
          align={align}
          sideOffset={4}
          finalFocus={finalFocus}
          xstyle={xstyle}
        >
          {children}
        </MenuPopup>
      )}
    </BaseMenu.Root>
  );
}

// Whether the items are drawn in a sheet, with rows sized for a finger.
const InSheet = createContext(false);

// The sheet is placed against the bottom edge of the screen, so the menu
// keeps Base UI's positioner, and with it the menu's focus, keys and roles.
const screenFoot = {
  getBoundingClientRect: () => {
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    return new DOMRect(0, height, width, 0);
  },
};

const sheetLook = (state: BaseMenu.Popup.State, xstyle?: stylex.StyleXStyles) =>
  stylex.props(
    s.sheet,
    offstage(state.transitionStatus) && s.sheetHidden,
    xstyle,
  );

/**
 * The menu drawn as a sheet from the bottom of the screen: the same items,
 * in rows sized for a finger, over a scrim, with a Cancel item at the end.
 * It is still a menu, so its keys and what a screen reader hears are a
 * menu's.
 */
function MenuSheet({
  finalFocus,
  xstyle,
  children,
}: {
  finalFocus?: PopupProps["finalFocus"] | undefined;
  xstyle?: stylex.StyleXStyles | undefined;
  children: ReactNode;
}) {
  const container = usePortalContainer();
  const cancel = itemLook("default", undefined, s.cancel, true);
  return (
    <BaseMenu.Portal {...(container ? { container } : {})}>
      <BaseMenu.Backdrop
        className={(state) =>
          stylex.props(
            overlay.backdrop,
            offstage(state.transitionStatus) && overlay.backdropHidden,
          ).className
        }
      />
      <BaseMenu.Positioner
        anchor={screenFoot}
        side="top"
        align="center"
        sideOffset={0}
        collisionPadding={0}
        collisionAvoidance={{ side: "none", align: "none" }}
        positionMethod="fixed"
        {...stylex.props(popup.positioner)}
      >
        <BaseMenu.Popup
          {...(finalFocus === undefined ? {} : { finalFocus })}
          className={(state) => sheetLook(state, xstyle).className}
          style={(state) => sheetLook(state, xstyle).style}
        >
          <InSheet value>{children}</InSheet>
          <BaseMenu.Separator
            {...stylex.props(popup.separator, s.sheetSeparator)}
          />
          <BaseMenu.Item
            className={(state) => cancel(state).className}
            style={(state) => cancel(state).style}
          >
            Cancel
          </BaseMenu.Item>
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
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
    extra: stylex.StyleXStyles | undefined,
    sheet: boolean,
  ) =>
  (state: ItemState) =>
    stylex.props(
      popup.item,
      s.item,
      sheet && s.sheetItem,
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

/** A loading row takes the same space as an item without joining keyboard navigation. */
export function MenuItemPlaceholder({ children }: { children: ReactNode }) {
  const sheet = useContext(InSheet);
  return (
    <span
      aria-hidden="true"
      {...stylex.props(popup.item, s.item, sheet && s.sheetItem)}
    >
      {children}
    </span>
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
  const look = itemLook(tone, xstyle, undefined, useContext(InSheet));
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
  const look = itemLook("default", xstyle, s.link, useContext(InSheet));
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
  const sheet = useContext(InSheet);
  const look = itemLook(
    "default",
    xstyle,
    icon == null && [s.checkable, sheet && s.sheetCheckable],
    sheet,
  );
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
  const sheet = useContext(InSheet);
  return (
    <BaseMenu.RadioGroup {...props} {...stylex.props(popup.group)}>
      {label != null && (
        <BaseMenu.GroupLabel
          {...stylex.props(popup.groupLabel, sheet && s.sheetGroupLabel)}
        >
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
  const sheet = useContext(InSheet);
  const look = itemLook(
    "default",
    xstyle,
    [s.checkable, sheet && s.sheetCheckable],
    sheet,
  );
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
  const sheet = useContext(InSheet);
  return (
    <BaseMenu.Group {...props} {...stylex.props(popup.group)}>
      {label != null && (
        <BaseMenu.GroupLabel
          {...stylex.props(popup.groupLabel, sheet && s.sheetGroupLabel)}
        >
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
  const sheet = useContext(InSheet);
  return (
    <BaseMenu.Separator
      {...props}
      {...stylex.props(popup.separator, sheet && s.sheetSeparator)}
    />
  );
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
  const sheet = useContext(InSheet);
  const look = (state: BaseMenu.SubmenuTrigger.State) =>
    stylex.props(
      popup.item,
      s.item,
      sheet && s.sheetItem,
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
        {/* A submenu opens as a popover beside its item, even from a sheet. */}
        <InSheet value={false}>{children}</InSheet>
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
  // Drawn as a sheet: Sheet's bottom panel, full width on a phone and 640px
  // at most, clear of the home indicator.
  sheet: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    width: "var(--anchor-width)",
    maxWidth: 640,
    maxHeight: "85dvh",
    paddingTop: 8,
    paddingInline: 8,
    paddingBottom: "max(8px, env(safe-area-inset-bottom, 0px))",
    borderTopLeftRadius: radius.frame,
    borderTopRightRadius: radius.frame,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.modal,
    fontSize: text.readingSize,
    lineHeight: text.readingLeading,
    outline: "none",
    overflowY: "auto",
    overscrollBehavior: "contain",
    transitionProperty: "transform",
    transitionDuration: {
      default: motion.panel,
      [media.reducedMotion]: "0s",
    },
    // Sheet's curve, so the two slide alike.
    transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)",
  },
  sheetHidden: { transform: "translateY(calc(100% + 2px))" },
  // Rows a finger finds without aiming: 48px, as a phone's own sheets.
  sheetItem: {
    boxSizing: "border-box",
    minHeight: 48,
    paddingInline: 12,
    gap: 12,
  },
  // A check mark sits 2px further out than an icon, as in the popover.
  sheetCheckable: { paddingInlineStart: 10 },
  // Headings start where the rows do, as in the popover.
  sheetGroupLabel: { paddingInline: 12 },
  // The separators reach the sheet's edges, as they reach the popover's.
  sheetSeparator: { marginInline: -8 },
  cancel: { justifyContent: "center", fontWeight: 500 },
});
