"use client";

import { Autocomplete as BaseAutocomplete } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useMemo,
} from "react";
import {
  type ControlSize,
  control,
  controlButton,
  controlSize,
} from "./control.ts";
import { Icon } from "./icon.tsx";
import { iconX } from "./icon-set.ts";
import { OptionContent } from "./option-content.tsx";
import {
  type Option,
  type OptionGroup,
  type OptionValue,
  searchText,
} from "./options.ts";
import { offstage, popup } from "./popup.ts";
import { Spinner } from "./spinner.tsx";
import { usePortalContainer } from "./theme-scope.tsx";
import { color } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";
import { useDismissKeyboard } from "./use-dismiss-keyboard.ts";

type RootProps = ComponentProps<typeof BaseAutocomplete.Root>;
type InputProps = ComponentProps<typeof BaseAutocomplete.Input>;

// The props that belong to the root; every other attribute reaches the input.
const rootKeys = [
  "open",
  "defaultOpen",
  "onOpenChange",
  "onOpenChangeComplete",
  "disabled",
  "readOnly",
  "required",
  "name",
  "id",
  "form",
  "limit",
  "locale",
  "modal",
  "loopFocus",
  "openOnInputClick",
  "highlightItemOnHover",
  "autoHighlight",
  "keepHighlight",
  "submitOnItemClick",
  "mode",
] as const satisfies readonly (keyof RootProps)[];

type RootKey = (typeof rootKeys)[number];

/** What a custom suggestion row is drawn with. */
export interface AutocompleteOptionState {
  highlighted: boolean;
  disabled: boolean;
  /** The typed text, to highlight matches with. */
  query: string;
}

/**
 * Suggestions: plain strings, or options, flat or in labelled groups. A
 * top-level option beside groups is a row of its own outside them, such as
 * a closing "Search for …" row.
 */
export type AutocompleteItems<V extends OptionValue = string> =
  | readonly string[]
  | readonly (Option<V> | OptionGroup<V>)[];

/**
 * Besides its own props it takes the input's attributes, such as
 * `autoCorrect`, `spellCheck`, `inputMode` or `aria-describedby`, and passes
 * them to the text input.
 */
export interface AutocompleteProps<V extends OptionValue = string>
  extends Pick<RootProps, RootKey>,
    Omit<
      InputProps,
      | RootKey
      | "className"
      | "style"
      | "render"
      | "ref"
      | "size"
      | "type"
      | "value"
      | "defaultValue"
      | "onSelect"
      | "children"
    > {
  /**
   * Suggestions: plain strings, or options, flat or in labelled groups. A
   * top-level option among groups stands outside them, before or after.
   * Options are told apart by value, so two may share a label.
   */
  items: AutocompleteItems<V>;
  /** The text in the field. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (text: string) => void;
  /** Called when a suggestion is picked, by click or Enter. */
  onSelect?: (option: Option<V>) => void;
  /**
   * Write a picked suggestion's label into the field. Turn it off for
   * suggestions that go somewhere, so the field keeps what was typed.
   * @default true
   */
  fillOnSelect?: boolean;
  /** Reaches the text input the person types in. */
  inputRef?: Ref<HTMLInputElement>;
  /** Focuses the field when it first renders, such as on a search page. */
  autoFocus?: boolean;
  /**
   * `search` for a search box: phones then offer a Search key.
   * @default "text"
   */
  type?: "text" | "search";
  /** The label of a phone keyboard's return key, such as `search`. */
  enterKeyHint?: ComponentProps<"input">["enterKeyHint"];
  /**
   * With `type="search"`, on a touch screen, put the keyboard away when its
   * Search key submits or when a finger drags anywhere else, such as the
   * suggestions, as SearchField does. A Search key that picks the
   * highlighted suggestion leaves it up.
   * @default true
   */
  dismissKeyboard?: boolean;
  /** Names the control when no `Field` label does. */
  "aria-label"?: string;
  placeholder?: string;
  /** Matches Button's sizes, so controls in a row line up. */
  size?: ControlSize;
  /**
   * Whether a suggestion matches the typed text. The default matches the
   * label and keywords anywhere, ignoring case and accents. `null` shows every
   * suggestion as given, for results already filtered on a server.
   */
  filter?: ((option: Option<V>, query: string) => boolean) | null;
  /** Shown when nothing matches. Without one the popup closes instead. */
  emptyMessage?: ReactNode;
  /** Shows a spinner and "Searching…" while suggestions load. */
  loading?: boolean;
  /** A message above the list, such as an error. Read out when it changes. */
  status?: ReactNode;
  /**
   * Show a button that clears the text.
   * @default true
   */
  clearable?: boolean;
  /**
   * Names the clear button for what it clears, as `SearchField`'s does.
   * @default "Clear"
   */
  clearLabel?: string;
  /** Names the suggestion list, such as "Suggestions". */
  listLabel?: string;
  /** Shown at the start of the field, such as a search icon. */
  leading?: ReactNode;
  /** Draws a suggestion row in place of the icon, label and description. */
  renderOption?: (
    option: Option<V>,
    state: AutocompleteOptionState,
  ) => ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * Free text with suggestions: the person can take one or keep typing their
 * own. Use it for search boxes and fields where most answers repeat. When the
 * value must be one of the options, use `Combobox`. Put it inside a `Field`
 * for its label. Inside a form, Enter with no suggestion highlighted submits
 * the form.
 */
// Groups made here to hold top-level options, told apart from an app's own
// group that happens to have an empty label.
const unlabeled = new WeakSet<object>();

export function Autocomplete<V extends OptionValue = string>({
  items,
  value,
  defaultValue = "",
  onValueChange,
  onSelect,
  fillOnSelect = true,
  inputRef,
  autoFocus,
  type = "text",
  enterKeyHint,
  placeholder,
  size = "md",
  filter,
  emptyMessage,
  loading = false,
  status,
  clearable = true,
  clearLabel = "Clear",
  listLabel,
  leading,
  renderOption,
  xstyle,
  dismissKeyboard = true,
  onKeyDown,
  onFocus,
  onBlur,
  ...rest
}: AutocompleteProps<V>) {
  const container = usePortalContainer();
  const [root, input] = splitProps(rest);
  const keyboard = useDismissKeyboard(dismissKeyboard && type === "search");
  const { contains } = BaseAutocomplete.useFilter();
  const [text, setText] = useControlled(value, defaultValue);

  // Groups as Base UI takes them: a run of top-level options among groups
  // becomes a group without a heading.
  const entries = useMemo((): readonly (Option<V> | OptionGroup<V>)[] => {
    if (items.length === 0) return [];
    if (typeof items[0] === "string") {
      return (items as readonly string[]).map(
        (label) => ({ value: label, label }) as Option<V>,
      );
    }
    const list = items as readonly (Option<V> | OptionGroup<V>)[];
    if (!list.some((entry) => "items" in entry)) return list;
    const grouped: OptionGroup<V>[] = [];
    for (const entry of list) {
      if ("items" in entry) grouped.push(entry);
      else {
        const last = grouped.at(-1);
        if (last && last.label === "" && unlabeled.has(last))
          (last.items as Option<V>[]).push(entry);
        else {
          const group: OptionGroup<V> = { label: "", items: [entry] };
          unlabeled.add(group);
          grouped.push(group);
        }
      }
    }
    return grouped;
  }, [items]);

  const query = text.trim();
  const hasMessage = loading || status != null || emptyMessage != null;

  const matches = (option: Option<V>, typed: string) => {
    const q = typed.trim();
    if (q === "") return true;
    return filter
      ? filter(option, q)
      : searchText(option).some((t) => contains(t, q));
  };

  const group = (state: BaseAutocomplete.InputGroup.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.group,
      state.readOnly && control.readOnly,
      state.valid === false && control.invalid,
      state.disabled && control.disabled,
      control.ringWithin,
      xstyle,
    );
  const surface = (state: BaseAutocomplete.Popup.State) =>
    stylex.props(
      popup.surface,
      offstage(state.transitionStatus) && popup.hidden,
      state.empty && !hasMessage && s.gone,
    );
  const list = (state: BaseAutocomplete.List.State) =>
    stylex.props(popup.list, state.empty && popup.listEmpty);
  const itemStyle = (state: BaseAutocomplete.Item.State) =>
    stylex.props(
      popup.item,
      popup.itemPlain,
      state.highlighted && popup.highlighted,
      state.disabled && popup.disabled,
    );

  const renderItem = (option: Option<V>) => (
    <BaseAutocomplete.Item
      key={String(option.value)}
      value={option}
      {...(option.disabled ? { disabled: true } : {})}
      // A click, or Enter on the highlighted row, which Base UI turns into
      // a click: the row itself says which option it is, whatever its label.
      onClick={() => onSelect?.(option)}
      className={(state) => itemStyle(state).className}
      style={(state) => itemStyle(state).style}
      render={(itemProps, state) => (
        <div {...itemProps}>
          {renderOption ? (
            <span {...stylex.props(popup.body)}>
              {renderOption(option, {
                highlighted: state.highlighted,
                disabled: state.disabled,
                query,
              })}
            </span>
          ) : (
            <OptionContent option={option} query={query} />
          )}
        </div>
      )}
    />
  );

  return (
    <BaseAutocomplete.Root
      {...root}
      items={entries as Option<V>[]}
      itemToStringValue={(option: Option<V>) => option.label}
      filter={filter === null ? null : matches}
      value={text}
      onValueChange={(next: string, details) => {
        if (!fillOnSelect && details.reason === "item-press") return;
        setText(next);
        onValueChange?.(next);
      }}
    >
      <BaseAutocomplete.InputGroup
        className={(state) => group(state).className}
        style={(state) => group(state).style}
      >
        {leading != null && <span {...stylex.props(s.leading)}>{leading}</span>}
        <BaseAutocomplete.Input
          {...input}
          {...(inputRef === undefined ? {} : { ref: inputRef })}
          {...(placeholder === undefined ? {} : { placeholder })}
          {...(autoFocus === undefined ? {} : { autoFocus })}
          {...(enterKeyHint === undefined ? {} : { enterKeyHint })}
          type={type}
          onFocus={(event) => {
            keyboard.onFocus(event);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            keyboard.onBlur();
            onBlur?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.defaultPrevented) return;
            // Enter on a highlighted suggestion picks it, which is not a
            // search, so the keyboard stays up for it.
            const picking = Boolean(
              event.currentTarget.getAttribute("aria-activedescendant"),
            );
            submitWithoutHighlight(event);
            if (!picking) keyboard.onEnter(event);
          }}
          {...stylex.props(control.bareInput, s.input)}
        />
        <span {...stylex.props(s.end)}>
          {clearable && (
            <BaseAutocomplete.Clear
              aria-label={clearLabel}
              {...stylex.props(
                controlButton.base,
                size === "sm" && controlButton.sm,
              )}
            >
              <Icon icon={iconX} />
            </BaseAutocomplete.Clear>
          )}
        </span>
      </BaseAutocomplete.InputGroup>
      <BaseAutocomplete.Portal {...(container ? { container } : {})}>
        <BaseAutocomplete.Positioner
          sideOffset={4}
          align="start"
          positionMethod={container ? "fixed" : "absolute"}
          {...stylex.props(popup.positioner)}
        >
          <BaseAutocomplete.Popup
            className={(state) => surface(state).className}
            style={(state) => surface(state).style}
          >
            <BaseAutocomplete.Status
              {...stylex.props(popup.message, popup.messageBorder)}
            >
              {loading ? (
                <>
                  <Spinner />
                  Searching…
                </>
              ) : (
                status
              )}
            </BaseAutocomplete.Status>
            {emptyMessage != null && (
              <BaseAutocomplete.Empty {...stylex.props(popup.message)}>
                {loading ? null : emptyMessage}
              </BaseAutocomplete.Empty>
            )}
            <BaseAutocomplete.List
              aria-label={listLabel}
              className={(state) => list(state).className}
              style={(state) => list(state).style}
            >
              {(entry: Option<V> | OptionGroup<V>, index: number) =>
                "items" in entry ? (
                  <BaseAutocomplete.Group
                    key={unlabeled.has(entry) ? `#${index}` : entry.label}
                    items={entry.items as Option<V>[]}
                    {...stylex.props(popup.group)}
                  >
                    {unlabeled.has(entry) ? (
                      index > 0 && (
                        <BaseAutocomplete.Separator
                          {...stylex.props(popup.separator)}
                        />
                      )
                    ) : (
                      <BaseAutocomplete.GroupLabel
                        {...stylex.props(popup.groupLabel)}
                      >
                        {entry.label}
                      </BaseAutocomplete.GroupLabel>
                    )}
                    <BaseAutocomplete.Collection>
                      {(option: Option<V>) => renderItem(option)}
                    </BaseAutocomplete.Collection>
                  </BaseAutocomplete.Group>
                ) : (
                  renderItem(entry)
                )
              }
            </BaseAutocomplete.List>
          </BaseAutocomplete.Popup>
        </BaseAutocomplete.Positioner>
      </BaseAutocomplete.Portal>
    </BaseAutocomplete.Root>
  );
}

/** Splits the root's props from the attributes meant for the input. */
function splitProps<T extends object>(
  props: T,
): [Partial<Pick<RootProps, RootKey>>, Omit<T, RootKey>] {
  const root: Record<string, unknown> = {};
  const input: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if ((rootKeys as readonly string[]).includes(key)) root[key] = value;
    else input[key] = value;
  }
  return [root, input as Omit<T, RootKey>];
}

// Enter with no suggestion highlighted belongs to the form. Base UI leaves
// it alone, but its hidden form input is a second text field, and a form
// with two and no submit button has no implicit submission, so the form is
// submitted here, as the browser would with one field.
function submitWithoutHighlight(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  const input = event.currentTarget;
  if (input.getAttribute("aria-activedescendant")) return;
  const form = input.form;
  if (!form) return;
  event.preventDefault();
  const submitter = form.querySelector<HTMLButtonElement | HTMLInputElement>(
    'button:not([type]), button[type="submit"], input[type="submit"]',
  );
  if (submitter?.disabled) return;
  form.requestSubmit(submitter ?? undefined);
}

const s = stylex.create({
  input: {
    "::-webkit-search-cancel-button": { appearance: "none", display: "none" },
    "::-webkit-search-decoration": { appearance: "none" },
  },
  group: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    paddingInlineEnd: 4,
    cursor: "text",
  },
  leading: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    color: color.textMuted,
  },
  end: { display: "flex", alignItems: "center", gap: 2, flexShrink: 0 },
  gone: { display: "none" },
});
