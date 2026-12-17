"use client";

import * as stylex from "@stylexjs/stylex";
import { Fragment, useId } from "react";
import type { ReactElement, ReactNode } from "react";

import type {
  AccountMenuAction,
  AccountMenuGroup,
  AccountMenuItem,
} from "./account-menu.tsx";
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
import { useNarrow } from "./narrow.ts";
import { Pressable } from "./pressable.tsx";
import { Sheet } from "./sheet.tsx";
import { color, radius, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

export interface AccountMenuPopupProps {
  /** The menu's button, which becomes the menu's or the sheet's trigger. */
  trigger: ReactElement;
  open: boolean;
  setOpen: (open: boolean) => void;
  name: string;
  detail: ReactNode;
  /** The groups with items. */
  shown: ReadonlyArray<AccountMenuGroup>;
  finalAction: AccountMenuAction | undefined;
  label: string;
  renderLink: RenderLink | undefined;
  newTabLabel: string;
}

/**
 * AccountMenu's dropdown, or its sheet on a phone. AccountMenu loads this
 * module on demand, so Base UI's menu and drawer reach an app's bundle in a
 * chunk of their own, loaded once the page is idle or on the menu's first
 * press, focus or key.
 */
export function AccountMenuPopup({
  trigger,
  open,
  setOpen,
  name,
  detail,
  shown,
  finalAction,
  label,
  renderLink,
  newTabLabel,
}: AccountMenuPopupProps) {
  // A sheet from the bottom of a phone-narrow screen, else a dropdown.
  const phone = useNarrow();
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

const s = stylex.create({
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
