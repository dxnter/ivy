"use client";

import * as stylex from "@stylexjs/stylex";
import { Fragment, useId, useState } from "react";
import type { ReactNode } from "react";

import { Avatar } from "./avatar.tsx";
import { iconArrowUpRight, iconCheck, iconChevronRight } from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { Link } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import {
  Menu,
  MenuCheckboxItem,
  MenuGroup,
  MenuItem,
  MenuLinkItem,
  MenuSeparator,
} from "./menu.tsx";
import { Pressable } from "./pressable.tsx";
import { Sheet, useNarrow } from "./sheet.tsx";
import { color, radius, size, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// The signed-in person's menu, last in the header: who they are, their own
// pages and settings, and a way out. A dropdown from the avatar on a wide
// screen; on a phone, a sheet from the bottom with rows a thumb can hit. It
// belongs in AppShell's `account`.

/**
 * One row of the menu: a link with `href`, or an action that runs
 * `onSelect`.
 */
export interface AccountMenuItem {
  /** The item's name, a page or an action: "Profile", "Settings". */
  label: string;
  /** Before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /** Makes the item a link to this address. */
  href?: string;
  /**
   * Opens the link in a new tab, marked with an outward arrow. For a page
   * outside the app, such as its help center.
   */
  external?: boolean;
  /**
   * Runs when the item is chosen: an action's work, or anything a link does
   * besides navigating.
   */
  onSelect?: () => void;
  /**
   * The keys for the same action, shown at the end on a wide screen, such
   * as `<Kbd>P</Kbd>`. The menu shows them but does not bind them.
   */
  shortcut?: ReactNode;
  /**
   * Makes an action a toggle, on or off, such as a display setting. It is
   * checked while on, and choosing it keeps the menu open.
   */
  pressed?: boolean;
}

/** Items under an optional heading, set apart from the next by a line. */
export interface AccountMenuGroup {
  /** A heading above the group's items. */
  label?: string;
  items: ReadonlyArray<AccountMenuItem>;
}

/** The menu's last action, such as Sign out. */
export interface AccountMenuAction {
  /** The action's name, such as "Sign out". */
  label: string;
  /** Before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /** Runs when the action is chosen, as the menu closes. */
  onSelect: () => void;
}

export interface AccountMenuProps {
  /** The person's full name: the trigger's name, and the menu's heading. */
  name: string;
  /** A line under the name in the menu, such as a role or an email. */
  detail?: ReactNode;
  /** The person's pages and settings, in groups. */
  groups?: ReadonlyArray<AccountMenuGroup>;
  /**
   * The one action that ends the menu, such as Sign out, set apart below
   * the groups in the danger tone.
   */
  finalAction?: AccountMenuAction;
  /**
   * Names the phone's sheet.
   * @default "Account"
   */
  label?: string;
  /** Called as the menu opens and closes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Draws the links. Defaults to the nearest LinkProvider's, else a plain
   * `<a>`.
   */
  renderLink?: RenderLink;
  /**
   * Read after an external link's label.
   * @default "opens in new tab"
   */
  newTabLabel?: string;
  xstyle?: stylex.StyleXStyles;
}

/**
 * The signed-in person's menu: their avatar and first name in the header,
 * opening their name, their pages and settings in groups, and one final
 * action such as Sign out. A dropdown on a wide screen and a bottom sheet
 * on a phone.
 */
export function AccountMenu({
  name,
  detail,
  groups = [],
  finalAction,
  label = "Account",
  onOpenChange,
  renderLink,
  newTabLabel = "opens in new tab",
  xstyle,
}: AccountMenuProps) {
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const phone = useNarrow();
  const shown = groups.filter((group) => group.items.length > 0);
  const first = name.trim().split(/\s+/)[0] ?? "";
  const trigger = (
    // Named by the full name, in its content rather than a label the
    // avatar's initials would contradict; the first name beside it repeats
    // it for sight alone.
    <Pressable xstyle={[s.trigger, xstyle]}>
      <Avatar name={name} size="md" decorative />
      <span aria-hidden="true" {...stylex.props(s.first)}>
        {first}
      </span>
      <span {...stylex.props(visuallyHidden.text)}>{name}</span>
    </Pressable>
  );
  const head = (
    <div {...stylex.props(s.head, phone && s.headPhone)}>
      <Avatar name={name} size="lg" decorative />
      <div {...stylex.props(s.headText)}>
        <span {...stylex.props(s.name)}>{name}</span>
        {detail != null && <span {...stylex.props(s.detail)}>{detail}</span>}
      </div>
    </div>
  );

  if (phone) {
    return (
      <Sheet
        side="bottom"
        open={open}
        onOpenChange={setOpen}
        title={label}
        hideTitle
        trigger={trigger}
      >
        {head}
        {shown.map((group, index) => (
          <SheetGroup
            // oxlint-disable-next-line react/no-array-index-key -- groups are given in order
            key={index}
            group={group}
            renderLink={renderLink}
            newTabLabel={newTabLabel}
            close={() => setOpen(false)}
          />
        ))}
        {finalAction !== undefined && (
          <div {...stylex.props(s.rows, s.finalRows)}>
            <Pressable
              onClick={() => {
                setOpen(false);
                finalAction.onSelect();
              }}
              xstyle={[s.row, s.danger]}
            >
              <RowIcon icon={finalAction.icon} danger />
              <span {...stylex.props(s.rowLabel)}>{finalAction.label}</span>
            </Pressable>
          </div>
        )}
      </Sheet>
    );
  }

  return (
    <Menu
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      align="end"
      xstyle={s.menu}
    >
      {head}
      {shown.map((group, index) => (
        // oxlint-disable-next-line react/no-array-index-key -- groups are given in order
        <Fragment key={index}>
          <MenuSeparator />
          <MenuGroup label={group.label}>
            {group.items.map((item) => (
              <DropdownItem
                key={item.href ?? item.label}
                item={item}
                renderLink={renderLink}
                newTabLabel={newTabLabel}
              />
            ))}
          </MenuGroup>
        </Fragment>
      ))}
      {finalAction !== undefined && (
        <>
          <MenuSeparator />
          <MenuItem
            icon={finalAction.icon}
            tone="danger"
            onClick={finalAction.onSelect}
          >
            {finalAction.label}
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

function DropdownItem({
  item,
  renderLink,
  newTabLabel,
}: {
  item: AccountMenuItem;
  renderLink: RenderLink | undefined;
  newTabLabel: string;
}) {
  const { label, icon, href, external = false, onSelect, shortcut } = item;
  if (href !== undefined) {
    const end =
      external || shortcut != null ? (
        <span {...stylex.props(s.end)}>
          {shortcut}
          {external && <Icon icon={iconArrowUpRight} size="sm" />}
        </span>
      ) : undefined;
    return (
      <MenuLinkItem
        href={href}
        icon={icon}
        shortcut={end}
        {...(renderLink === undefined ? {} : { renderLink })}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        {...(onSelect === undefined ? {} : { onClick: onSelect })}
      >
        {label}
        {external && (
          <span {...stylex.props(visuallyHidden.text)}> ({newTabLabel})</span>
        )}
      </MenuLinkItem>
    );
  }
  if (item.pressed !== undefined) {
    return (
      <MenuCheckboxItem
        icon={icon}
        shortcut={shortcut}
        checked={item.pressed}
        onCheckedChange={() => onSelect?.()}
      >
        {label}
      </MenuCheckboxItem>
    );
  }
  return (
    <MenuItem icon={icon} shortcut={shortcut} onClick={onSelect}>
      {label}
    </MenuItem>
  );
}

/**
 * A phone's group: an inset list of rows on one rounded surface, under its
 * heading, as a phone's settings draw theirs.
 */
function SheetGroup({
  group,
  renderLink,
  newTabLabel,
  close,
}: {
  group: AccountMenuGroup;
  renderLink: RenderLink | undefined;
  newTabLabel: string;
  close: () => void;
}) {
  const id = useId();
  return (
    <div
      role="group"
      {...(group.label === undefined ? {} : { "aria-labelledby": id })}
      {...stylex.props(s.group)}
    >
      {group.label !== undefined && (
        <span id={id} {...stylex.props(s.groupLabel)}>
          {group.label}
        </span>
      )}
      <div {...stylex.props(s.rows)}>
        {group.items.map((item) => (
          <SheetRow
            key={item.href ?? item.label}
            item={item}
            renderLink={renderLink}
            newTabLabel={newTabLabel}
            close={close}
          />
        ))}
      </div>
    </div>
  );
}

function SheetRow({
  item,
  renderLink,
  newTabLabel,
  close,
}: {
  item: AccountMenuItem;
  renderLink: RenderLink | undefined;
  newTabLabel: string;
  close: () => void;
}) {
  const { label, icon, href, external = false, onSelect, pressed } = item;
  if (href !== undefined) {
    return (
      <Link
        href={href}
        {...(renderLink === undefined ? {} : { renderLink })}
        {...(external
          ? { target: "_blank", externalIcon: false, newTabLabel }
          : {})}
        onClick={() => {
          close();
          onSelect?.();
        }}
        xstyle={s.row}
      >
        <RowIcon icon={icon} />
        <span {...stylex.props(s.rowLabel)}>{label}</span>
        <span aria-hidden="true" {...stylex.props(s.trailing)}>
          <Icon
            icon={external ? iconArrowUpRight : iconChevronRight}
            size="md"
          />
        </span>
      </Link>
    );
  }
  const toggle = pressed !== undefined;
  return (
    <Pressable
      {...(toggle ? { "aria-pressed": pressed } : {})}
      onClick={() => {
        // A toggle stays open to show its new state.
        if (!toggle) {
          close();
        }
        onSelect?.();
      }}
      xstyle={s.row}
    >
      <RowIcon icon={icon} />
      <span {...stylex.props(s.rowLabel)}>{label}</span>
      {toggle && (
        <span
          aria-hidden="true"
          {...stylex.props(s.trailing, s.checked, !pressed && s.unchecked)}
        >
          <Icon icon={iconCheck} size="md" />
        </span>
      )}
    </Pressable>
  );
}

function RowIcon({
  icon,
  danger = false,
}: {
  icon: IconSlot | undefined;
  danger?: boolean;
}) {
  return icon == null ? null : (
    <span aria-hidden="true" {...stylex.props(s.rowIcon, danger && s.danger)}>
      {renderIcon(icon, "lg")}
    </span>
  );
}

// The phone width, at which the trigger keeps only the avatar: the
// window's, or the AppShell's it sits in.
const narrowWindow = "@media (max-width: 639px)";
const narrowShell = "@container ivy-shell (max-width: 639px)";

const s = stylex.create({
  trigger: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: size.controlLg,
    paddingBlock: 0,
    paddingInlineStart: 2,
    paddingInlineEnd: { default: 10, [narrowWindow]: 2, [narrowShell]: 2 },
    // On a phone the avatar alone is narrower than a touch target, so the
    // trigger keeps the large control's width (44px on a touch screen).
    // Pressable's own minimum is 0.
    minWidth: {
      default: 0,
      [narrowWindow]: size.controlLg,
      [narrowShell]: size.controlLg,
    },
    justifyContent: "center",
    borderRadius: radius.pill,
    fontWeight: 500,
    whiteSpace: "nowrap",
  },
  first: {
    display: {
      default: "inline",
      [narrowWindow]: "none",
      [narrowShell]: "none",
    },
  },
  menu: { minWidth: 248 },
  head: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    paddingTop: 6,
    paddingBottom: 8,
    paddingInline: 8,
  },
  headPhone: { paddingTop: 4, paddingBottom: 16, paddingInline: 4 },
  headText: { display: "grid", minWidth: 0 },
  name: {
    fontWeight: 600,
    color: color.textPrimary,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  detail: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  // The shortcut and the outward arrow, side by side at the row's end.
  end: { display: "inline-flex", alignItems: "center", gap: 6 },
  group: { display: "grid", gap: 6, marginBottom: 16 },
  groupLabel: {
    paddingInline: 16,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  // Each group's rows on one rounded surface, set into the sheet, divided
  // by hairlines, as a phone's settings draw theirs.
  rows: {
    display: "grid",
    overflow: "hidden",
    borderRadius: radius.card,
    backgroundColor: color.surfaceSunken,
  },
  finalRows: { marginTop: 4 },
  // A row a thumb can hit: 48px tall, the width of the sheet.
  row: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    paddingBlock: 0,
    paddingInline: 16,
    borderWidth: 0,
    borderTopWidth: { default: 1, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
    borderRadius: 0,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    color: color.textPrimary,
    fontWeight: 400,
    textAlign: "start",
    textDecorationLine: "none",
    // Inside the edge, as the rounded surface clips anything outside it.
    outlineOffset: -2,
  },
  rowLabel: { flexGrow: 1, minWidth: 0 },
  rowIcon: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    color: color.textSecondary,
  },
  trailing: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    color: color.textMuted,
  },
  checked: { color: color.accentText },
  unchecked: { visibility: "hidden" },
  danger: { color: color.dangerText },
});
