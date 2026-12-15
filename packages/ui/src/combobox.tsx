"use client";

import { Combobox as BaseCombobox } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { control, controlButton, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import { focus } from "./focus.ts";
import {
  iconCheck,
  iconChevronsUpDown,
  iconPlus,
  iconSearch,
  iconX,
} from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { OptionContent, optionIcon } from "./option-content.tsx";
import { flatten, isGrouped, searchText } from "./options.ts";
import type { Option, OptionGroup, Options, OptionValue } from "./options.ts";
import { offstage, popup } from "./popup.ts";
import { Spinner } from "./spinner.tsx";
import { usePortalContainer } from "./theme-scope.tsx";
import { color, radius, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

type RootProps = ComponentProps<typeof BaseCombobox.Root>;

/** What a custom option row is drawn with. */
export interface ComboboxOptionState {
  selected: boolean;
  highlighted: boolean;
  disabled: boolean;
  /** The typed text, to highlight matches with. */
  query: string;
}

interface ComboboxBaseProps<V extends OptionValue> extends Pick<
  RootProps,
  | "open"
  | "defaultOpen"
  | "onOpenChange"
  | "onOpenChangeComplete"
  | "disabled"
  | "readOnly"
  | "required"
  | "name"
  | "id"
  | "form"
  | "inputRef"
  | "limit"
  | "locale"
  | "modal"
  | "loopFocus"
  | "openOnInputClick"
  | "highlightItemOnHover"
  | "autoComplete"
> {
  /** The options, flat or in labeled groups. */
  items: Options<V>;
  /** Names the control when no `Field` label does. */
  "aria-label"?: string;
  placeholder?: string;
  /**
   * Matches Button's sizes, so controls in a row line up.
   * @default "md"
   */
  size?: ControlSize;
  /**
   * Highlight the first match while typing, so Enter picks it.
   * @default true
   */
  autoHighlight?: boolean;
  /** The typed text. Control it to search on a server. */
  inputValue?: string;
  defaultInputValue?: string;
  /** The reason distinguishes typing from a reset when the list closes. */
  onInputValueChange?: (
    query: string,
    reason: BaseCombobox.Root.ChangeEventReason,
  ) => void;
  /**
   * Whether an option matches the typed text. The default matches the label
   * and keywords anywhere, ignoring case and accents. `null` shows every
   * option as given, for results already filtered on a server.
   */
  filter?: ((option: Option<V>, query: string) => boolean) | null;
  /**
   * Shown when nothing matches.
   * @default "No matches."
   */
  emptyMessage?: ReactNode;
  /** Shows a spinner and "Searching…" while results load. */
  loading?: boolean;
  /** A message above the list, such as an error. Read out when it changes. */
  status?: ReactNode;
  /**
   * Show a button that clears the value.
   * @default true
   */
  clearable?: boolean;
  /**
   * Offer to create what was typed when no option has that label, ignoring
   * case and the spaces around it. Return the new option to select it; it is
   * kept in the list from then on. Return nothing to select nothing, as when
   * the app adds the option to `items` itself. While a returned promise is
   * pending the row shows a spinner and the field stays usable; a rejection
   * is shown above the list, in the words of an Error's message.
   */
  onCreate?: (label: string) => CreateResult<V> | Promise<CreateResult<V>>;
  /**
   * The text of the create row.
   * @default (query) => `Create “${query}”`
   */
  createLabel?: (query: string) => ReactNode;
  /** Draws an option row in place of the icon, label and description. */
  renderOption?: (option: Option<V>, state: ComboboxOptionState) => ReactNode;
  /**
   * A button that shows the value, with the search field inside the popup,
   * as a searchable select. Without it the field itself is the control.
   */
  searchInPopup?: boolean;
  /**
   * The search field's placeholder when `searchInPopup` is set.
   * @default "Search"
   */
  searchPlaceholder?: string;
  /** Shown at the start of the field, such as a search icon. */
  leading?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export interface SingleComboboxProps<
  V extends OptionValue,
> extends ComboboxBaseProps<V> {
  multiple?: false;
  value?: V | null;
  defaultValue?: V | null;
  onValueChange?: (value: V | null) => void;
}

export interface MultipleComboboxProps<
  V extends OptionValue,
> extends ComboboxBaseProps<V> {
  /** Choose any number of options, shown as removable chips. */
  multiple: true;
  value?: ReadonlyArray<V>;
  defaultValue?: ReadonlyArray<V>;
  onValueChange?: (value: Array<V>) => void;
}

/** What `onCreate` may return: the new option to select, or nothing. */
type CreateResult<V extends OptionValue> = Option<V> | undefined | void;

export type ComboboxProps<V extends OptionValue = string> =
  | SingleComboboxProps<V>
  | MultipleComboboxProps<V>;

// The add row is an option like any other, so the keyboard reaches it. Its
// value cannot collide with an app's, since apps never use this symbol text.
const CREATE = "\u0000ivy:create";
const isCreate = (option: Option<OptionValue>) => option.value === CREATE;

const defaultCreateLabel = (query: string) => `Create “${query}”`;

const createFailure = (error: unknown, label: string) =>
  error instanceof Error && error.message
    ? error.message
    : `Could not create “${label}”. Try again.`;

const surfaceStyle = (state: BaseCombobox.Popup.State) =>
  stylex.props(popup.surface, offstage(state.transitionStatus) && popup.hidden);

const listStyle = (state: BaseCombobox.List.State) =>
  stylex.props(popup.list, state.empty && popup.listEmpty);

const itemStyle = (state: BaseCombobox.Item.State) =>
  stylex.props(
    popup.item,
    state.highlighted && popup.highlighted,
    state.disabled && popup.disabled,
  );

/**
 * Pick from a list by typing to filter it: one value, or several as chips.
 * The value is always one of the options; for free text with suggestions use
 * `Autocomplete`. Put it inside a `Field` for its label. A read-only combobox
 * shows its value but does not open, as a read-only `Select` does.
 */
export function Combobox<V extends OptionValue = string>(
  props: ComboboxProps<V>,
) {
  const {
    items,
    placeholder,
    size = "md",
    autoHighlight = true,
    inputValue,
    defaultInputValue,
    onInputValueChange,
    filter,
    emptyMessage = "No matches.",
    loading = false,
    status,
    clearable = true,
    onCreate,
    createLabel = defaultCreateLabel,
    renderOption,
    searchInPopup = false,
    searchPlaceholder = "Search",
    leading,
    xstyle,
    multiple: multipleProp,
    value: valueProp,
    defaultValue,
    onValueChange,
    "aria-label": ariaLabel,
    onOpenChange,
    readOnly = false,
    ...rest
  } = props;
  const multiple = multipleProp === true;
  const container = usePortalContainer();
  // Base UI names the open button by the field's label; naming it by its
  // own aria-label says what it does.
  const showOptions = useId();
  const { contains } = BaseCombobox.useFilter();
  const actions = useRef<BaseCombobox.Root.Actions>(null);

  const [value, setValue] = useControlled<V | null | ReadonlyArray<V>>(
    valueProp,
    defaultValue ?? (multiple ? [] : null),
  );
  // A single value starts with its label in the field.
  const labelOf = (v: V | null | ReadonlyArray<V> | undefined) =>
    v == null || Array.isArray(v)
      ? ""
      : (flatten(items).find((option) => option.value === v)?.label ?? "");
  const [query, setQuery] = useControlled(
    inputValue,
    defaultInputValue ?? (multiple ? "" : labelOf(valueProp ?? defaultValue)),
  );
  // When the app changes a controlled single value, the field follows.
  const shown = useRef(valueProp);
  // oxlint-disable-next-line @nkzw/require-use-effect-arguments -- checks after every render, and acts only when the controlled value has changed
  useEffect(() => {
    if (multiple || valueProp === undefined || valueProp === shown.current) {
      return;
    }
    shown.current = valueProp;
    setQuery(labelOf(valueProp));
  });
  const [created, setCreated] = useState<Array<Option<V>>>([]);
  // The label being created while onCreate's promise is pending, and the
  // last failure, kept until the typed text changes.
  const [creating, setCreating] = useState<string | null>(null);
  const [createError, setCreateError] = useState<{
    label: string;
    message: ReactNode;
  } | null>(null);

  // Every option ever shown, so chips and the field keep their labels after
  // a server search replaces the list.
  const known = useRef(new Map<V, Option<V>>());
  for (const option of [...flatten(items), ...created]) {
    // oxlint-disable-next-line react/refs -- a cache that only grows: writing the same entries again changes nothing a render reads
    known.current.set(option.value, option);
  }

  const selected = (Array.isArray(value) ? value : value == null ? [] : [value])
    // oxlint-disable-next-line react/refs -- reads the label cache above, which holds every option already passed in as a prop
    .map((v: V) => known.current.get(v))
    .filter((option): option is Option<V> => option !== undefined);
  const selectedLabel = multiple ? undefined : selected[0]?.label;

  const trimmed = query.trim();
  const canCreate =
    onCreate !== undefined &&
    trimmed !== "" &&
    trimmed !== selectedLabel &&
    !flatten(items)
      .concat(created)
      .some(
        (option) =>
          option.label.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
      );

  // oxlint-disable-next-line react/preserve-manual-memoization -- its inputs come from the label cache above; the memo keeps the list's identity for Base UI
  const view = useMemo((): Options<V> => {
    const extra = created.filter(
      (option) => !flatten(items).some((o) => o.value === option.value),
    );
    const createRow: Array<Option<V>> = canCreate
      ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the create row's sentinel value is caught before any value leaves the component
        [{ value: CREATE as V, label: trimmed }]
      : [];
    if (isGrouped(items)) {
      const tail: Array<OptionGroup<V>> =
        extra.length + createRow.length > 0
          ? [{ label: "", items: [...extra, ...createRow] }]
          : [];
      return [...items, ...tail];
    }
    return [...items, ...extra, ...createRow];
    // oxlint-disable-next-line react/preserve-manual-memoization -- see the memo's opening line
  }, [items, created, canCreate, trimmed]);

  const collection = useMemo(
    () =>
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- createItems takes groups too; its type names only a flat list
      BaseCombobox.createItems(view as ReadonlyArray<Option<V>>, {
        getValue: (option: Option<V>) => option.value,
        getLabel: (option: Option<V>) => option.label,
      }),
    [view],
  );

  const matches = (option: Option<V>, typed: string) => {
    if (isCreate(option)) {
      return true;
    }
    const q = typed.trim();
    // A chosen value shows its label in the field; reopening shows them all.
    if (q === "" || q === selectedLabel) {
      return true;
    }
    return filter
      ? filter(option, q)
      : searchText(option).some((t) => contains(t, q));
  };

  const highlightQuery = trimmed === selectedLabel ? "" : trimmed;

  const commit = (next: V | null | Array<V>) => {
    setValue(next);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the props pair onValueChange with `multiple`, and next has the shape `multiple` gives
    (onValueChange as ((v: V | null | Array<V>) => void) | undefined)?.(next);
  };

  const create = async (label: string, rest: Array<V>) => {
    if (creating === label) {
      return;
    }
    setCreateError(null);
    let option: CreateResult<V>;
    try {
      const result = onCreate?.(label);
      if (result instanceof Promise) {
        setCreating(label);
      }
      option = await result;
    } catch (error) {
      setCreateError({ label, message: createFailure(error, label) });
      return;
    } finally {
      setCreating((pending) => (pending === label ? null : pending));
    }
    if (option == null) {
      return;
    }
    known.current.set(option.value, option);
    setCreated((list) =>
      list.some((o) => o.value === option.value) ? list : [...list, option],
    );
    commit(multiple ? [...rest, option.value] : option.value);
    setQuery(multiple ? "" : option.label);
    if (!multiple) {
      actions.current?.close();
    }
  };

  const handleValueChange = (
    next: V | null | Array<V>,
    details: BaseCombobox.Root.ChangeEventDetails,
  ) => {
    if (Array.isArray(next)) {
      if (next.some((v) => v === CREATE)) {
        details.cancel();
        void create(
          trimmed,
          next.filter((v) => v !== CREATE),
        );
        return;
      }
      commit(next);
      setQuery("");
      onInputValueChange?.("", details.reason);
      return;
    }
    if (next === CREATE) {
      // Keeps the list open on the row, with the typed text, while the
      // option is created.
      details.cancel();
      void create(trimmed, []);
      return;
    }
    commit(next);
  };

  const group = (state: BaseCombobox.InputGroup.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.group,
      multiple && s.groupMultiple,
      state.readOnly && control.readOnly,
      state.valid === false && control.invalid,
      state.disabled && control.disabled,
      control.ringWithin,
      xstyle,
    );
  const trigger = (state: BaseCombobox.Trigger.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.trigger,
      state.open && s.triggerOpen,
      state.readOnly && [control.readOnly, s.triggerReadOnly],
      state.valid === false && control.invalid,
      state.disabled && [control.disabled, s.triggerDisabled],
      focus.ring,
      xstyle,
    );

  const renderItem = (option: Option<V>) => (
    <BaseCombobox.Item
      key={String(option.value)}
      value={option.value}
      {...(option.disabled ? { disabled: true } : {})}
      className={(state) => itemStyle(state).className}
      style={(state) => itemStyle(state).style}
      render={(itemProps, state) => (
        <div
          {...itemProps}
          {...(isCreate(option) && creating === option.label
            ? { "aria-busy": true }
            : {})}
        >
          {isCreate(option) ? (
            <>
              <span {...stylex.props(popup.check)}>
                {creating === option.label ? (
                  <Spinner />
                ) : (
                  <Icon icon={iconPlus} />
                )}
              </span>
              <span {...stylex.props(popup.body)}>
                {createLabel(option.label)}
              </span>
            </>
          ) : (
            <>
              <BaseCombobox.ItemIndicator {...stylex.props(popup.check)}>
                <Icon icon={iconCheck} />
              </BaseCombobox.ItemIndicator>
              {renderOption ? (
                <span {...stylex.props(popup.body)}>
                  {renderOption(option, {
                    selected: state.selected,
                    highlighted: state.highlighted,
                    disabled: state.disabled,
                    query: highlightQuery,
                  })}
                </span>
              ) : (
                <OptionContent option={option} query={highlightQuery} />
              )}
            </>
          )}
        </div>
      )}
    />
  );

  const named = ariaLabel === undefined ? {} : { "aria-label": ariaLabel };
  const input = (
    <BaseCombobox.Input
      {...named}
      placeholder={selected.length > 0 && multiple ? "" : placeholder}
      {...(multiple && selected.length > 0
        ? {
            "aria-description": `${selected.length} selected. From the start of the field, press Left Arrow to move through them.`,
          }
        : {})}
      {...stylex.props(control.bareInput, multiple && s.chipInput)}
    />
  );

  // Base UI types value and callbacks by `multiple`; this component's own
  // props already keep the two shapes apart.
  // oxlint-disable-next-line quality/no-known-value-widening -- object drops Base UI's multiple-keyed types, which this component's props already enforce
  const valueProps: object = {
    multiple,
    value,
    onValueChange: handleValueChange,
  };

  return (
    <BaseCombobox.Root
      {...rest}
      {...valueProps}
      actionsRef={actions}
      readOnly={readOnly}
      // Read-only locks the value and keeps the list shut, as in a read-only
      // Select: Base UI would open it to be browsed.
      onOpenChange={(next, details) => {
        if (next && readOnly) {
          details.cancel();
          return;
        }
        onOpenChange?.(next, details);
      }}
      items={collection}
      itemToStringLabel={(v: V) => known.current.get(v)?.label ?? String(v)}
      filter={filter === null ? null : matches}
      autoHighlight={autoHighlight}
      inputValue={query}
      onInputValueChange={(next, details) => {
        if (createError !== null && next.trim() !== createError.label) {
          setCreateError(null);
        }
        setQuery(next);
        onInputValueChange?.(next, details.reason);
      }}
    >
      {searchInPopup ? (
        <BaseCombobox.Trigger
          {...named}
          className={(state) => trigger(state).className}
          style={(state) => trigger(state).style}
        >
          <span
            {...stylex.props(
              s.triggerValue,
              selected.length === 0 && control.placeholder,
            )}
          >
            {selected.length === 0
              ? (placeholder ?? "")
              : selected.length === 1
                ? selected[0]?.label
                : `${selected[0]?.label} +${selected.length - 1}`}
          </span>
          <span {...stylex.props(s.icon)}>
            <Icon icon={iconChevronsUpDown} />
          </span>
        </BaseCombobox.Trigger>
      ) : (
        <BaseCombobox.InputGroup
          className={(state) => group(state).className}
          style={(state) => group(state).style}
        >
          {leading != null && (
            <span {...stylex.props(s.leading)}>{leading}</span>
          )}
          {multiple ? (
            <BaseCombobox.Chips
              {...stylex.props(s.chips)}
              {...(selected.length > 0 ? { "aria-label": "Selected" } : {})}
            >
              {selected.map((option) => (
                <BaseCombobox.Chip
                  key={String(option.value)}
                  aria-label={option.label}
                  {...stylex.props(s.chip)}
                >
                  {option.icon != null && (
                    <span {...stylex.props(s.chipIcon)}>
                      {optionIcon(option.icon, "sm")}
                    </span>
                  )}
                  <span {...stylex.props(s.chipLabel)}>{option.label}</span>
                  {!readOnly && (
                    <BaseCombobox.ChipRemove
                      aria-label={`Remove ${option.label}`}
                      {...stylex.props(s.chipRemove)}
                    >
                      <Icon icon={iconX} size="xs" />
                    </BaseCombobox.ChipRemove>
                  )}
                </BaseCombobox.Chip>
              ))}
              {input}
            </BaseCombobox.Chips>
          ) : (
            input
          )}
          <span {...stylex.props(s.end)}>
            {clearable && !readOnly && rest.disabled !== true && (
              <BaseCombobox.Clear
                aria-label={multiple ? "Clear all" : "Clear"}
                {...stylex.props(
                  controlButton.base,
                  size === "sm" && controlButton.sm,
                )}
              >
                <Icon icon={iconX} />
              </BaseCombobox.Clear>
            )}
            <BaseCombobox.Trigger
              id={showOptions}
              aria-label="Show options"
              aria-labelledby={showOptions}
              {...stylex.props(
                controlButton.base,
                size === "sm" && controlButton.sm,
              )}
            >
              <Icon icon={iconChevronsUpDown} />
            </BaseCombobox.Trigger>
          </span>
        </BaseCombobox.InputGroup>
      )}
      <BaseCombobox.Portal {...(container ? { container } : {})}>
        <BaseCombobox.Positioner
          sideOffset={4}
          align="start"
          positionMethod={container ? "fixed" : "absolute"}
          {...stylex.props(popup.positioner)}
        >
          <BaseCombobox.Popup
            // With the search inside, the popup is a dialog: name it.
            {...(searchInPopup
              ? { "aria-label": ariaLabel ?? searchPlaceholder ?? "Options" }
              : {})}
            className={(state) => surfaceStyle(state).className}
            style={(state) => surfaceStyle(state).style}
          >
            {searchInPopup && (
              <div {...stylex.props(s.search)}>
                <Icon icon={iconSearch} xstyle={s.searchIcon} />
                <BaseCombobox.Input
                  aria-label={searchPlaceholder ?? "Search"}
                  placeholder={searchPlaceholder}
                  {...stylex.props(control.bareInput)}
                />
              </div>
            )}
            <BaseCombobox.Status
              {...stylex.props(popup.message, popup.messageBorder)}
            >
              {loading ? (
                <>
                  <Spinner />
                  Searching…
                </>
              ) : createError !== null && createError.label === trimmed ? (
                createError.message
              ) : (
                status
              )}
            </BaseCombobox.Status>
            <BaseCombobox.Empty {...stylex.props(popup.message)}>
              {loading || status != null ? null : emptyMessage}
            </BaseCombobox.Empty>
            <BaseCombobox.List
              className={(state) => listStyle(state).className}
              style={(state) => listStyle(state).style}
            >
              {(entry: Option<V> | OptionGroup<V>) =>
                "items" in entry ? (
                  <BaseCombobox.Group
                    key={entry.label}
                    items={entry.items}
                    {...stylex.props(popup.group)}
                  >
                    {entry.label === "" ? (
                      <BaseCombobox.Separator
                        {...stylex.props(popup.separator)}
                      />
                    ) : (
                      <BaseCombobox.GroupLabel
                        {...stylex.props(popup.groupLabel)}
                      >
                        {entry.label}
                      </BaseCombobox.GroupLabel>
                    )}
                    <BaseCombobox.Collection>
                      {(option: Option<V>) => renderItem(option)}
                    </BaseCombobox.Collection>
                  </BaseCombobox.Group>
                ) : (
                  renderItem(entry)
                )
              }
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  );
}

const s = stylex.create({
  group: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    paddingInlineEnd: 4,
    cursor: "text",
  },
  groupMultiple: { paddingBlock: 3, paddingInlineStart: 4 },
  leading: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    color: color.textMuted,
  },
  end: { display: "flex", alignItems: "center", gap: 2, flexShrink: 0 },
  chips: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
    flexGrow: 1,
    minWidth: 0,
  },
  chipInput: {
    minWidth: 64,
    height: { default: 24, [media.coarse]: 44 },
    paddingInlineStart: 4,
  },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    height: { default: 24, [media.coarse]: 44 },
    paddingInlineStart: 8,
    paddingInlineEnd: 2,
    borderRadius: `calc(${radius.control} - 2px)`,
    backgroundColor: {
      default: color.surfaceSelected,
      ":focus-within": color.accentSubtle,
    },
    color: color.textPrimary,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    outline: "none",
    cursor: "default",
  },
  chipIcon: { display: "grid", flexShrink: 0 },
  chipLabel: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  chipRemove: {
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    width: { default: 20, [media.coarse]: 44 },
    height: { default: 20, [media.coarse]: 44 },
    padding: 0,
    borderWidth: 0,
    borderRadius: `calc(${radius.control} - 4px)`,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    color: {
      default: color.textMuted,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    cursor: "pointer",
  },
  trigger: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingInlineEnd: 6,
    backgroundColor: {
      default: color.surfaceCanvas,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    textAlign: "start",
    cursor: "pointer",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
  },
  triggerOpen: { backgroundColor: color.surfaceHover },
  triggerReadOnly: {
    backgroundColor: {
      default: color.surfaceSunken,
      ":hover": color.surfaceSunken,
      ":active": color.surfaceSunken,
    },
    cursor: "default",
  },
  triggerDisabled: {
    backgroundColor: {
      default: color.surfaceSunken,
      ":hover": color.surfaceSunken,
    },
  },
  triggerValue: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  icon: { display: "grid", flexShrink: 0, color: color.textMuted },
  search: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
    height: 40,
    paddingInline: 12,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  searchIcon: { flexShrink: 0, color: color.textMuted },
});
