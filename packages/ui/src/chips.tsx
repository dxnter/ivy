"use client";

import { Toggle, ToggleGroup, useRender } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import type {
  ComponentProps,
  KeyboardEvent,
  ReactElement,
  ReactNode,
  RefObject,
} from "react";

import { removeMark } from "./chips.stylex.ts";
import { focus } from "./focus.ts";
import { iconChevronDown, iconX } from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { itemOf, useScrollRow } from "./scroll-row.ts";
import { motion, color, radius, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

// Chips are small, pill-shaped controls in a row. Four kinds share one look:
//
// - Chip, in a ChipGroup: a toggle that picks one value, or several, from a
//   short list shown in full. Arrow keys move between them. For switching
//   between views of a page, use Tabs.
// - LinkChip: a link drawn as a chip, such as a category to browse.
// - RemovableChip: a value someone added and can take away again, such as a
//   recent search or an applied filter.
// - MenuChip: a filter whose options sit in a Menu; it shows the chosen one.
//
// LinkChips and RemovableChips go in a ChipList, which makes them a list and
// moves focus to a neighbor when a chip is removed.

type Size = "sm" | "md";
type Overflow = "wrap" | "scroll";

const SizeContext = createContext<Size>("md");

// --- ChipGroup and Chip ----------------------------------------------------

interface CommonProps {
  /** Names the group for assistive technology. */
  label: string;
  /**
   * sm 28px, md 32px tall.
   * @default "md"
   */
  size?: Size;
  /**
   * `wrap` onto more lines, or `scroll` sideways in one line. A scrolling
   * row fades at an end while there is more beyond it, drags with a mouse,
   * and keeps the chosen chip in view.
   * @default "wrap"
   */
  overflow?: Overflow;
  disabled?: boolean;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

export interface SingleChipGroupProps extends CommonProps {
  multiple?: false;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /** Keeps one chip chosen: pressing the chosen chip leaves it chosen. */
  required?: boolean;
}

export interface MultipleChipGroupProps extends CommonProps {
  multiple: true;
  value?: ReadonlyArray<string>;
  defaultValue?: ReadonlyArray<string>;
  onValueChange?: (value: Array<string>) => void;
}

export type ChipGroupProps = SingleChipGroupProps | MultipleChipGroupProps;

/**
 * Toggle chips that pick one value, or several, from a short list shown in
 * full: a category, a status, a filter. Arrow keys move between chips.
 */
export function ChipGroup(props: ChipGroupProps) {
  const {
    label,
    size = "md",
    overflow = "wrap",
    disabled = false,
    xstyle,
    children,
  } = props;
  const initial: Array<string> = props.multiple
    ? [...(props.defaultValue ?? [])]
    : props.defaultValue == null
      ? []
      : [props.defaultValue];
  const controlled: Array<string> | undefined = props.multiple
    ? props.value === undefined
      ? undefined
      : [...props.value]
    : props.value === undefined
      ? undefined
      : props.value === null
        ? []
        : [props.value];
  const [value, setValue] = useControlled(controlled, initial);
  // Several chips chosen are kept in view only as the row opens; one chosen
  // chip is followed as it changes.
  const row = useScrollRow<HTMLDivElement>(
    overflow === "scroll",
    props.multiple ? "" : (value[0] ?? ""),
  );

  const change = (next: Array<string>) => {
    if (props.multiple) {
      setValue(next);
      props.onValueChange?.(next);
      return;
    }
    if (next.length === 0 && props.required) {
      return;
    }
    setValue(next);
    props.onValueChange?.(next[0] ?? null);
  };

  return (
    <SizeContext value={size}>
      <ToggleGroup
        ref={row.ref}
        aria-label={label}
        value={value}
        onValueChange={change}
        multiple={props.multiple ?? false}
        disabled={disabled}
        {...row.handlers}
        {...stylex.props(
          s.row,
          overflow === "scroll" && s.scroll,
          row.fade,
          xstyle,
        )}
      >
        {children}
      </ToggleGroup>
    </SizeContext>
  );
}

export interface ChipProps {
  value: string;
  /** A 14px icon before the label, or an element such as a service's logo. */
  icon?: IconSlot | undefined;
  disabled?: boolean;
  children: ReactNode;
}

/** One toggle in a ChipGroup. */
export function Chip({ value, icon, disabled, children }: ChipProps) {
  const size = useContext(SizeContext);
  const look = (state: Toggle.State) =>
    stylex.props(
      s.chip,
      s.interactive,
      s.target,
      sizes[size],
      state.pressed && s.set,
      state.disabled && s.disabled,
      focus.ring,
    );
  return (
    <Toggle
      value={value}
      {...(disabled === undefined ? {} : { disabled })}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      <ChipIcon icon={icon} />
      {children}
    </Toggle>
  );
}

function ChipIcon({ icon }: { icon: IconSlot | undefined }) {
  if (icon == null) {
    return null;
  }
  return (
    <span aria-hidden="true" {...stylex.props(s.icon)}>
      {renderIcon(icon, "sm")}
    </span>
  );
}

// --- ChipList --------------------------------------------------------------

interface ListContextValue {
  /** Called just before a chip asks to be removed, from the control used. */
  removing: (chip: HTMLElement, from: HTMLElement) => void;
}

const ListContext = createContext<ListContextValue | null>(null);

const focusableSelector =
  'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

const focusablesIn = (node: Element) =>
  Array.from(node.querySelectorAll<HTMLElement>(focusableSelector));

export interface ChipListProps {
  /** Names the list for assistive technology. */
  label: string;
  /**
   * sm 28px, md 32px tall, for every chip inside.
   * @default "md"
   */
  size?: Size;
  /**
   * `wrap` onto more lines, or `scroll` sideways in one line, as ChipGroup.
   * @default "wrap"
   */
  overflow?: Overflow;
  /**
   * Where focus goes once the last chip is removed, such as the field the
   * chips were added from. Defaults to the list itself while it is shown.
   */
  finalFocus?: RefObject<HTMLElement | null>;
  xstyle?: stylex.StyleXStyles;
  /** LinkChips, RemovableChips or MenuChips; each becomes a list item. */
  children: ReactNode;
}

/**
 * Chips as a list: links to browse, values that can be removed, or filters.
 * When a chip is removed, focus moves to the chip that takes its place, or
 * the one before it when it was the last.
 */
export function ChipList({
  label,
  size = "md",
  overflow = "wrap",
  finalFocus,
  xstyle,
  children,
}: ChipListProps) {
  const pending = useRef<{
    item: Element;
    index: number;
    slot: number;
  } | null>(null);
  const current = Children.toArray(children)
    .filter(isValidElement)
    .findIndex((child) => {
      const props: unknown = child.props;
      return (
        typeof props === "object" &&
        props !== null &&
        "current" in props &&
        props.current === true
      );
    });
  const row = useScrollRow<HTMLUListElement>(
    overflow === "scroll",
    String(current),
  );

  // Reads only refs, so one object serves every render and no chip
  // re-renders for it.
  const { ref: listRef } = row;
  const context = useMemo<ListContextValue>(
    () => ({
      removing: (chip, from) => {
        const list = listRef.current;
        if (list === null) {
          return;
        }
        const item = itemOf(list, chip);
        if (item === null) {
          return;
        }
        pending.current = {
          item,
          index: Array.prototype.indexOf.call(list.children, item),
          slot: Math.max(0, focusablesIn(item).indexOf(from)),
        };
      },
    }),
    [listRef],
  );

  // After a removal renders, focus the chip now in the removed one's place,
  // on the same control (its remove button, say), so removing several in a
  // row takes one key each. Only while focus was lost with the chip: a
  // removal that happens later, after focus has moved on, leaves it alone.
  useLayoutEffect(() => {
    const move = pending.current;
    const list = row.ref.current;
    if (move === null || list === null || move.item.isConnected) {
      return;
    }
    pending.current = null;
    const active = document.activeElement;
    const lost =
      active === null ||
      active === document.body ||
      !active.isConnected ||
      list.contains(active);
    if (!lost) {
      return;
    }
    const items = Array.from(list.children);
    const next = items[move.index] ?? items[move.index - 1];
    const controls = next === undefined ? [] : focusablesIn(next);
    const target = controls[Math.min(move.slot, controls.length - 1)];
    if (target !== undefined) {
      target.focus();
    } else if (finalFocus?.current) {
      finalFocus.current.focus();
    } else {
      list.setAttribute("tabindex", "-1");
      list.focus();
    }
  });

  // The list may leave with its last chip; focus then goes to finalFocus.
  useLayoutEffect(
    () => () => {
      if (pending.current !== null) {
        finalFocus?.current?.focus();
      }
    },
    [finalFocus],
  );

  return (
    <SizeContext value={size}>
      <ListContext value={context}>
        <ul
          ref={row.ref}
          aria-label={label}
          {...row.handlers}
          {...stylex.props(
            s.row,
            s.list,
            overflow === "scroll" && s.scroll,
            row.fade,
            xstyle,
          )}
        >
          {Children.toArray(children).map((child, index) => (
            <li
              key={
                isValidElement(child) && child.key !== null ? child.key : index
              }
              {...stylex.props(s.listItem)}
            >
              {child}
            </li>
          ))}
        </ul>
      </ListContext>
    </SizeContext>
  );
}

// --- LinkChip --------------------------------------------------------------

export interface LinkChipProps extends Omit<
  ComponentProps<"a">,
  "className" | "style" | "children"
> {
  href: string;
  /** A 14px icon before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /**
   * The page this chip links to is the one shown: draws it set and marks it
   * `aria-current="page"`.
   */
  current?: boolean;
  /** Defaults to the ChipList's size, else md. */
  size?: Size;
  /**
   * Renders your router's link in place of `<a>`, as an element
   * (`<RouterLink to="/botany" />`) or the same function AppShell takes as
   * `renderLink`. The chip's props are merged onto it. Defaults to the
   * nearest LinkProvider's link, else a plain `<a>`.
   */
  render?: ReactElement | RenderLink;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

/** A link drawn as a chip, such as a category to browse. */
export function LinkChip({
  icon,
  current = false,
  size,
  render,
  xstyle,
  children,
  ...props
}: LinkChipProps) {
  const listSize = useContext(SizeContext);
  const provided = useRenderLink();
  const draw = render ?? provided;
  return useRender({
    defaultTagName: "a",
    render:
      typeof draw === "function"
        ? (linkProps) => <>{draw(linkProps as ComponentProps<"a">)}</>
        : draw,
    props: {
      draggable: false,
      ...props,
      ...(current ? { "aria-current": "page" as const } : {}),
      ...stylex.props(
        s.chip,
        s.interactive,
        s.target,
        s.link,
        sizes[size ?? listSize],
        current && s.set,
        focus.ring,
        xstyle,
      ),
      children: (
        <>
          <ChipIcon icon={icon} />
          {children}
        </>
      ),
    },
  });
}

// --- RemovableChip ---------------------------------------------------------

interface RemovableChipBase {
  /** Called when the remove button is pressed, or Delete or Backspace. */
  onRemove: () => void;
  /**
   * Makes the label a button too, such as a recent search that runs again.
   * Without it the label is plain text and only removing does anything.
   */
  onClick?: () => void;
  /** The remove button's accessible name. Defaults to "Remove {label}". */
  removeLabel?: string;
  /** A 14px icon before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  disabled?: boolean;
  /** Defaults to the ChipList's size, else md. */
  size?: Size;
  xstyle?: stylex.StyleXStyles;
}

export type RemovableChipProps = RemovableChipBase &
  (
    | { children: string; textValue?: string }
    | {
        children: ReactNode;
        /** The label as plain text, for naming the remove button. */
        textValue: string;
      }
  );

/**
 * A value someone added and can take away: an applied filter, a recipient,
 * a recent search. Its remove button is named "Remove {label}", and Delete
 * or Backspace on the chip removes it too. Put it in a ChipList so focus
 * moves to a neighbor once it is gone.
 */
export function RemovableChip({
  onRemove,
  onClick,
  removeLabel,
  icon,
  disabled = false,
  size,
  xstyle,
  children,
  textValue,
}: RemovableChipProps) {
  const listSize = useContext(SizeContext);
  const list = useContext(ListContext);
  const root = useRef<HTMLSpanElement>(null);
  const sizeName = size ?? listSize;
  const name =
    textValue ?? (typeof children === "string" ? children : undefined) ?? "";

  const remove = (from: HTMLElement) => {
    if (disabled) {
      return;
    }
    if (root.current !== null) {
      list?.removing(root.current, from);
    }
    onRemove();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Delete" && event.key !== "Backspace") {
      return;
    }
    event.preventDefault();
    remove(event.currentTarget);
  };

  const content = (
    <>
      <ChipIcon icon={icon} />
      <span {...stylex.props(s.text)}>{children}</span>
    </>
  );
  return (
    <span
      ref={root}
      {...stylex.props(
        s.chip,
        s.removable,
        sizes[sizeName],
        onClick !== undefined && !disabled && s.removableAction,
        disabled && s.disabled,
        xstyle,
      )}
    >
      {onClick === undefined ? (
        <span {...stylex.props(s.label, labelInset[sizeName])}>{content}</span>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={onClick}
          onKeyDown={onKeyDown}
          {...stylex.props(
            stylex.defaultMarker(),
            s.label,
            s.labelButton,
            labelInset[sizeName],
          )}
        >
          {content}
        </button>
      )}
      <button
        type="button"
        aria-label={removeLabel ?? `Remove ${name}`}
        disabled={disabled}
        onClick={(event) => remove(event.currentTarget)}
        onKeyDown={onKeyDown}
        {...stylex.props(removeMark, s.remove, removeSizes[sizeName])}
      >
        <span {...stylex.props(s.removeCircle, circleSizes[sizeName])}>
          <Icon icon={iconX} size={sizeName === "sm" ? "xs" : "sm"} />
        </span>
      </button>
    </span>
  );
}

// --- MenuChip --------------------------------------------------------------

export interface MenuChipProps extends Omit<
  ComponentProps<"button">,
  "className" | "style" | "children" | "value"
> {
  /**
   * What the menu sets, such as "Sort" or "Year". It is read before the
   * value, and shown in its place while there is none.
   */
  label: string;
  /** The chosen option, shown in the chip. */
  value?: ReactNode;
  /** Shows the label before the value, "Year: 1990s", rather than only to assistive technology. */
  showLabel?: boolean;
  /**
   * Draws the chip as set. Pass it while the value is anything other than
   * the default, so a filtered view reads as filtered at a glance.
   */
  active?: boolean;
  /** A 14px icon before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /** Defaults to the ChipList's size, else md. */
  size?: Size;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A filter whose options sit in a menu: the chip shows the chosen option
 * and a chevron, and opens the menu. Pass it to Menu as the trigger and put
 * a MenuRadioGroup inside:
 *
 * ```tsx
 * <Menu trigger={<MenuChip label="Sort" value="Newest" active />}>
 *   <MenuRadioGroup value={sort} onValueChange={setSort}>…</MenuRadioGroup>
 * </Menu>
 * ```
 */
export function MenuChip({
  label,
  value,
  showLabel = false,
  active = false,
  icon,
  size,
  disabled = false,
  xstyle,
  type = "button",
  ...props
}: MenuChipProps) {
  const listSize = useContext(SizeContext);
  const open =
    props["aria-expanded"] === true || props["aria-expanded"] === "true";
  return (
    <button
      // oxlint-disable-next-line react/button-has-type -- the type prop defaults to button and takes only button types
      type={type}
      disabled={disabled}
      {...props}
      {...stylex.props(
        s.chip,
        !disabled && s.interactive,
        s.target,
        sizes[size ?? listSize],
        s.menuChip,
        open && s.open,
        active && s.set,
        disabled && s.disabled,
        focus.ring,
        xstyle,
      )}
    >
      <ChipIcon icon={icon} />
      {value == null ? (
        label
      ) : (
        <>
          <span {...stylex.props(showLabel ? s.prefix : s.hidden)}>
            {label}:{" "}
          </span>
          {value}
        </>
      )}
      <Icon
        icon={iconChevronDown}
        size="sm"
        xstyle={[s.chevron, open && s.chevronOpen]}
      />
    </button>
  );
}

// --- Styles ----------------------------------------------------------------

const s = stylex.create({
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  list: { margin: 0, padding: 0, listStyle: "none" },
  listItem: { display: "flex", flexShrink: 0, minWidth: 0, maxWidth: "100%" },
  // One line that scrolls. The padding keeps focus rings, and each chip's
  // touch target, inside the scroller. No snapping: a swipe stops where it
  // stops. Vertical swipes still scroll the page.
  scroll: {
    flexWrap: "nowrap",
    overflowX: "auto",
    overscrollBehaviorX: "contain",
    scrollbarWidth: "none",
    margin: -4,
    padding: 4,
  },
  chip: {
    position: "relative",
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
    maxWidth: "100%",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: "transparent",
    color: color.textSecondary,
    fontFamily: "inherit",
    fontWeight: 500,
    whiteSpace: "nowrap",
    // A chip's label is interface, not content: a held press selects none
    // of it.
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "background-color, border-color, color",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
  interactive: {
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceSelected,
    },
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    cursor: "pointer",
    touchAction: "manipulation",
  },
  // A touch reaches 44px: the chip is 36px tall on a coarse pointer, and an
  // invisible target reaches 4px past its border on every side, halfway
  // into the 8px gap. Inset from the padding box, so 5px.
  target: {
    "::before": {
      content: '""',
      position: "absolute",
      inset: { default: 0, [media.coarse]: -5 },
    },
  },
  link: {
    textDecoration: "none",
    // Neither a mouse nor a held finger lifts the link out as a ghost.
    WebkitUserDrag: "none",
  },
  // Pressed, current, or a filter holding a value other than its default.
  set: {
    borderColor: color.textPrimary,
    backgroundColor: {
      default: color.textPrimary,
      ":active": color.textSecondary,
    },
    color: color.surfaceCanvas,
  },
  disabled: {
    cursor: "not-allowed",
    opacity: 0.5,
  },
  icon: { display: "grid", placeItems: "center", marginInlineStart: -2 },
  // The label and the remove button share the pill; the label carries the
  // start padding so a label button reaches the chip's edge. The pill takes
  // the ring while the label button has keyboard focus, and answers its
  // hover and press.
  removable: {
    gap: 2,
    paddingInlineStart: 0,
    paddingInlineEnd: 0,
    minWidth: 0,
    outlineStyle: {
      default: "none",
      [stylex.when.descendant(":focus-visible")]: "solid",
    },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  removableAction: {
    backgroundColor: {
      default: "transparent",
      [stylex.when.descendant(":hover")]: {
        default: null,
        [media.hover]: color.surfaceHover,
      },
      [stylex.when.descendant(":active")]: color.surfaceSelected,
    },
    color: {
      default: color.textSecondary,
      [stylex.when.descendant(":hover")]: {
        default: null,
        [media.hover]: color.textPrimary,
      },
      [stylex.when.descendant(":active")]: color.textPrimary,
    },
  },
  label: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
    height: "100%",
  },
  labelButton: {
    position: "relative",
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.pill,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: "inherit",
    cursor: { default: "pointer", ":disabled": "not-allowed" },
    outlineStyle: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    // As a chip's target, but stopping at the remove button.
    "::before": {
      content: '""',
      position: "absolute",
      insetBlock: { default: 0, [media.coarse]: -5 },
      insetInlineStart: { default: 0, [media.coarse]: -5 },
      insetInlineEnd: 0,
    },
  },
  text: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
  // The remove button is the touch target, a square; the circle inside it
  // is what is drawn.
  remove: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: color.textMuted,
    cursor: { default: "pointer", ":disabled": "not-allowed" },
    outlineStyle: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
  },
  removeCircle: {
    display: "grid",
    placeItems: "center",
    borderRadius: radius.pill,
    backgroundColor: {
      default: "transparent",
      [stylex.when.ancestor(":enabled:hover", removeMark)]: {
        default: null,
        [media.hover]: color.surfaceSelected,
      },
      [stylex.when.ancestor(":enabled:active", removeMark)]:
        color.surfaceSelected,
    },
    color: {
      default: color.textMuted,
      [stylex.when.ancestor(":enabled:hover", removeMark)]: {
        default: null,
        [media.hover]: color.textPrimary,
      },
      [stylex.when.ancestor(":enabled:active", removeMark)]: color.textPrimary,
    },
    outlineStyle: {
      default: "none",
      [stylex.when.ancestor(":focus-visible", removeMark)]: "solid",
    },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  menuChip: { paddingInlineEnd: 8 },
  open: { backgroundColor: color.surfaceHover, color: color.textPrimary },
  prefix: { opacity: 0.72, fontWeight: 400 },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
  chevron: {
    marginInlineStart: -2,
    transitionProperty: "rotate",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
  chevronOpen: { rotate: "180deg" },
});

// Both sizes are 36px tall to a touch, with a 44px target.
const sizes = stylex.create({
  sm: {
    height: { default: 28, [media.coarse]: 36 },
    paddingInline: 12,
    fontSize: text.smallSize,
  },
  md: {
    height: { default: 32, [media.coarse]: 36 },
    paddingInline: 14,
    fontSize: text.smallSize,
  },
});

// The label's start padding inside a removable chip: the chip's own, less
// its border.
const labelInset = stylex.create({
  sm: { paddingInlineStart: 11 },
  md: { paddingInlineStart: 13 },
});

// The remove button: 24px to a mouse, a 44px square to a touch, reaching
// past the 36px pill above and below. Its circle sits as far from the
// pill's end as the label does from its start.
const removeSizes = stylex.create({
  sm: {
    width: { default: 22, [media.coarse]: 44 },
    height: { default: 22, [media.coarse]: 44 },
    marginBlock: { default: 0, [media.coarse]: -5 },
    marginInlineEnd: { default: 2, [media.coarse]: -4 },
  },
  md: {
    width: { default: 24, [media.coarse]: 44 },
    height: { default: 24, [media.coarse]: 44 },
    marginBlock: { default: 0, [media.coarse]: -5 },
    marginInlineEnd: { default: 3, [media.coarse]: -4 },
  },
});

const circleSizes = stylex.create({
  sm: {
    width: { default: 18, [media.coarse]: 24 },
    height: { default: 18, [media.coarse]: 24 },
  },
  md: {
    width: { default: 20, [media.coarse]: 24 },
    height: { default: 20, [media.coarse]: 24 },
  },
});
