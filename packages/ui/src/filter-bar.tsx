"use client";

import * as stylex from "@stylexjs/stylex";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

import { Button } from "./button.tsx";
import { Chip, ChipGroup } from "./chips.tsx";
import { Combobox } from "./combobox.tsx";
import {
  emptyFilterState,
  isActive,
  operatorsOf,
  sameDisplay,
} from "./filters.ts";
import type {
  DisplayOptions,
  DisplayState,
  Filter,
  FilterField,
  FilterSort,
  FilterState,
} from "./filters.ts";
import { focus } from "./focus.ts";
import {
  iconArrowDown,
  iconArrowUp,
  iconArrowUpDown,
  iconListFilter,
  iconSlidersHorizontal,
  iconX,
} from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import { Input } from "./input.tsx";
import { media } from "./media.stylex.ts";
import {
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSubmenu,
} from "./menu.tsx";
import { narrowQuery, watchNarrow } from "./narrow.ts";
import type { Option } from "./options.ts";
import { Popover } from "./popover.tsx";
import { SearchField } from "./search-field.tsx";
import { Segment, SegmentedControl } from "./segmented-control.tsx";
import { Select } from "./select.tsx";
import { Sheet } from "./sheet.tsx";
import { color, radius, size as sizes, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";
import { visuallyHidden } from "./visually-hidden.ts";

let nextFilter = 0;
const newId = () => {
  nextFilter += 1;
  return `filter-${nextFilter}`;
};

export interface FilterStateControls {
  state: FilterState;
  setState: (next: FilterState) => void;
  setQuery: (query: string) => void;
  /** Adds a filter on a field, with a value if given; returns its id. */
  addFilter: (
    field: FilterField,
    value?: ReadonlyArray<string> | string,
  ) => string;
  updateFilter: (id: string, patch: Partial<Omit<Filter, "id">>) => void;
  removeFilter: (id: string) => void;
  setSort: (sort: FilterSort | undefined) => void;
  /** Clears the search and every filter, keeping the sort. */
  clear: () => void;
  /** How many filters have a value. */
  activeCount: number;
}

/**
 * A FilterBar's state with the moves on it, for a bar of your own or to
 * drive the one Ivy draws: `<FilterBar value={state} onValueChange={setState}>`.
 */
export function useFilterState({
  value,
  defaultValue = emptyFilterState,
  onValueChange,
}: {
  value?: FilterState;
  defaultValue?: FilterState;
  onValueChange?: (state: FilterState) => void;
} = {}): FilterStateControls {
  const [state, setOwn] = useControlled(value, defaultValue);
  // Moves made in one event build on each other, not on a stale render.
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });
  const setState = (next: FilterState) => {
    latest.current = next;
    setOwn(next);
    onValueChange?.(next);
  };
  const patch = (change: Partial<FilterState>) =>
    setState({ ...latest.current, ...change });
  return {
    state,
    setState,
    setQuery: (query) => patch({ query }),
    addFilter: (field, initial) => {
      const id = newId();
      const operators = operatorsOf(field);
      const operator =
        (Array.isArray(initial)
          ? operators.find((op) => op.value !== "is-not")
          : operators[0]
        )?.value ??
        operators[0]?.value ??
        "is";
      const filterValue = initial ?? (field.type === "text" ? "" : []);
      patch({
        filters: [
          ...latest.current.filters,
          { id, field: field.id, operator, value: filterValue },
        ],
      });
      return id;
    },
    updateFilter: (id, change) =>
      patch({
        filters: latest.current.filters.map((f) =>
          f.id === id ? { ...f, ...change } : f,
        ),
      }),
    removeFilter: (id) =>
      patch({ filters: latest.current.filters.filter((f) => f.id !== id) }),
    setSort: (sort) => patch({ sort }),
    clear: () => patch({ query: "", filters: [] }),
    activeCount: state.filters.filter(isActive).length,
  };
}

export interface FilterBarProps {
  fields: ReadonlyArray<FilterField>;
  value?: FilterState;
  defaultValue?: FilterState;
  onValueChange?: (state: FilterState) => void;
  /** Hides the search field, for a list filtered by fields alone. */
  noSearch?: boolean;
  /**
   * Names and hints the search.
   * @default "Search"
   */
  searchLabel?: string;
  searchPlaceholder?: string;
  /** Fields to sort by, offered in a Sort menu. */
  sortOptions?: ReadonlyArray<Option>;
  /**
   * How many records the filters leave, said in a status line that
   * screen readers hear as it changes.
   */
  resultCount?: number;
  /** How many there are with no filters, for "12 of 48". */
  totalCount?: number;
  /** The status line's words. Defaults to "12 of 48 results". */
  resultLabel?: (count: number, total: number | undefined) => string;
  /**
   * The choices a Display button offers: grouping, ordering and the
   * properties each record shows. Display is apart from the filters: it
   * changes how the records look, not which ones show.
   */
  displayOptions?: DisplayOptions;
  /** How the records are shown. Defaults to `displayOptions.initial`. */
  display?: DisplayState;
  onDisplayChange?: (display: DisplayState) => void;
  /** More controls at the end of the bar, such as a view switcher. */
  actions?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

function plural(count: number, word: string) {
  return `${count.toLocaleString()} ${count === 1 ? word : `${word}s`}`;
}

const defaultResultLabel = (count: number, total: number | undefined) =>
  total === undefined || total === count
    ? plural(count, "result")
    : `${count.toLocaleString()} of ${plural(total, "result")}`;

/**
 * Whether the screen is phone-narrow, as useNarrow says, or null on a
 * server and while hydrating. Until it is known the bar draws both layouts
 * and CSS shows the one for the screen, so a page rendered on a server is
 * laid out for a phone from its first frame.
 */
function useNarrowOnceKnown(): boolean | null {
  return useSyncExternalStore(
    watchNarrow,
    () => window.matchMedia?.(narrowQuery).matches ?? false,
    () => null,
  );
}

/**
 * Search, filters and sort above a list or table. Filters are tokens, each
 * a field, how it applies and its values, all editable in place: add one
 * from the Filter menu, change its operator from its middle, its values
 * from a searchable list, or remove it. A status line says how many
 * records are left. On a phone the tokens fold into a Filters button that
 * opens a sheet with every field, a Reset and a Show results.
 */
export function FilterBar({
  fields,
  value,
  defaultValue,
  onValueChange,
  noSearch = false,
  searchLabel = "Search",
  searchPlaceholder,
  sortOptions,
  resultCount,
  totalCount,
  resultLabel = defaultResultLabel,
  displayOptions,
  display,
  onDisplayChange,
  actions,
  xstyle,
}: FilterBarProps) {
  const controls = useFilterState({
    ...(value === undefined ? {} : { value }),
    ...(defaultValue === undefined ? {} : { defaultValue }),
    ...(onValueChange === undefined ? {} : { onValueChange }),
  });
  const { state } = controls;
  const narrow = useNarrowOnceKnown();
  const [sheetOpen, setSheetOpen] = useState(false);
  if (narrow === false && sheetOpen) {
    setSheetOpen(false);
  }
  const [displayOpen, setDisplayOpen] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const statusId = useId();
  const fieldOf = (id: string) => fields.find((f) => f.id === id);

  // A quick pick edits one inclusion. An exclusion on the same field stays intact.
  const inclusionFor = (field: FilterField) =>
    state.filters.find(
      (filter) =>
        filter.field === field.id &&
        typeof filter.value !== "string" &&
        filter.operator ===
          operatorsOf(field).find((op) => op.value !== "is-not")?.value,
    );
  const toggleOption = (field: FilterField, option: string, on: boolean) => {
    const existing = inclusionFor(field);
    if (!existing) {
      if (on) {
        controls.addFilter(field, [option]);
      }
      return;
    }
    const values = typeof existing.value === "string" ? [] : existing.value;
    const next = on ? [...values, option] : values.filter((v) => v !== option);
    if (next.length === 0) {
      controls.removeFilter(existing.id);
    } else {
      controls.updateFilter(existing.id, { value: next });
    }
  };

  const addMenu = (
    <Menu
      trigger={
        <Button variant="secondary" size="sm" icon={iconListFilter}>
          Filter
        </Button>
      }
    >
      {fields.map((field) =>
        field.type === "text" ||
        operatorsOf(field).every((op) => op.value === "is-not") ? (
          <MenuItem
            key={field.id}
            icon={field.icon}
            onClick={() => setFocusId(controls.addFilter(field))}
          >
            {field.label}
          </MenuItem>
        ) : (
          <MenuSubmenu key={field.id} label={field.label} icon={field.icon}>
            {(field.options ?? []).map((option) => {
              const inclusion = inclusionFor(field);
              return (
                <MenuCheckboxItem
                  key={option.value}
                  checked={
                    inclusion !== undefined &&
                    typeof inclusion.value !== "string" &&
                    inclusion.value.includes(option.value)
                  }
                  onCheckedChange={(on) =>
                    toggleOption(field, option.value, on)
                  }
                >
                  {option.label}
                </MenuCheckboxItem>
              );
            })}
          </MenuSubmenu>
        ),
      )}
      {controls.activeCount > 0 && (
        <>
          <MenuSeparator />
          <MenuItem icon={iconX} onClick={controls.clear}>
            Clear all filters
          </MenuItem>
        </>
      )}
    </Menu>
  );

  const sortMenu = sortOptions !== undefined && sortOptions.length > 0 && (
    <Menu
      trigger={
        <Button variant="ghost" size="sm" icon={iconArrowUpDown}>
          {state.sort
            ? `Sort: ${sortOptions.find((o) => o.value === state.sort?.field)?.label ?? state.sort.field}`
            : "Sort"}
        </Button>
      }
      align="end"
    >
      <MenuRadioGroup
        label="Sort by"
        value={state.sort?.field ?? null}
        onValueChange={(field: string) =>
          controls.setSort({ field, direction: state.sort?.direction ?? "asc" })
        }
      >
        {sortOptions.map((option) => (
          <MenuRadioItem key={option.value} value={option.value}>
            {option.label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
      <MenuSeparator />
      <MenuRadioGroup
        label="Order"
        value={state.sort?.direction ?? "asc"}
        onValueChange={(direction: "asc" | "desc") =>
          controls.setSort({
            field: state.sort?.field ?? sortOptions[0]?.value ?? "",
            direction,
          })
        }
      >
        <MenuRadioItem value="asc">Ascending</MenuRadioItem>
        <MenuRadioItem value="desc">Descending</MenuRadioItem>
      </MenuRadioGroup>
    </Menu>
  );

  const displayMenu =
    displayOptions !== undefined &&
    (() => {
      const shown = display ?? displayOptions.initial;
      const changed = !sameDisplay(shown, displayOptions.initial);
      const change = (patch: DisplayState) =>
        onDisplayChange?.({ ...shown, ...patch });
      const { grouping, ordering, properties } = displayOptions;
      const trigger = (
        <Button variant="ghost" size="sm" icon={iconSlidersHorizontal}>
          Display
          {changed && (
            <>
              <span aria-hidden="true" {...stylex.props(s.changedDot)} />
              <span {...stylex.props(visuallyHidden.text)}>(changed)</span>
            </>
          )}
        </Button>
      );
      const reset = (
        <Button
          variant="ghost"
          size={narrow === true ? "md" : "sm"}
          disabled={!changed}
          onClick={() => onDisplayChange?.(displayOptions.initial)}
        >
          Reset
        </Button>
      );
      const panel = (
        <div {...stylex.props(s.display)}>
          {grouping !== undefined && grouping.length > 0 && (
            <div {...stylex.props(s.displayRow)}>
              <span {...stylex.props(s.displayLabel)}>Grouping</span>
              <Select
                size="sm"
                aria-label="Grouping"
                items={grouping}
                value={shown.grouping ?? null}
                onValueChange={(value) => {
                  if (value !== null) {
                    change({ grouping: value });
                  }
                }}
                xstyle={s.displaySelect}
              />
            </div>
          )}
          {ordering !== undefined && ordering.length > 0 && (
            <div {...stylex.props(s.displayRow)}>
              <span {...stylex.props(s.displayLabel)}>Ordering</span>
              <span {...stylex.props(s.ordering)}>
                <Select
                  size="sm"
                  aria-label="Ordering"
                  items={ordering}
                  value={shown.ordering?.field ?? null}
                  onValueChange={(field) => {
                    if (field !== null) {
                      change({
                        ordering: {
                          field,
                          direction: shown.ordering?.direction ?? "asc",
                        },
                      });
                    }
                  }}
                  xstyle={s.displaySelect}
                />
                <SegmentedControl
                  size="sm"
                  label="Direction"
                  value={shown.ordering?.direction ?? "asc"}
                  disabled={shown.ordering === undefined}
                  onValueChange={(direction) => {
                    if (shown.ordering !== undefined) {
                      change({
                        ordering: {
                          field: shown.ordering.field,
                          direction: direction === "desc" ? "desc" : "asc",
                        },
                      });
                    }
                  }}
                >
                  <Segment
                    value="asc"
                    icon={iconArrowUp}
                    aria-label="Ascending"
                  />
                  <Segment
                    value="desc"
                    icon={iconArrowDown}
                    aria-label="Descending"
                  />
                </SegmentedControl>
              </span>
            </div>
          )}
          {properties !== undefined && properties.length > 0 && (
            <div {...stylex.props(s.displayProperties)}>
              <span {...stylex.props(s.displayLabel)}>Properties</span>
              <ChipGroup
                multiple
                size="sm"
                label="Properties"
                value={shown.properties ?? []}
                onValueChange={(next) =>
                  change({
                    properties: properties
                      .map((option) => option.value)
                      .filter((value) => next.includes(value)),
                  })
                }
              >
                {properties.map((option) => (
                  <Chip key={option.value} value={option.value}>
                    {option.label}
                  </Chip>
                ))}
              </ChipGroup>
            </div>
          )}
          {narrow !== true && (
            <div {...stylex.props(s.displayFooter)}>{reset}</div>
          )}
        </div>
      );
      // On a phone the options come up in a sheet, as the filters do.
      const sheet = (
        <Sheet
          side="bottom"
          open={displayOpen}
          onOpenChange={setDisplayOpen}
          title="Display"
          trigger={trigger}
          footer={
            <div {...stylex.props(s.sheetFooter)}>
              {reset}
              <Button variant="primary" onClick={() => setDisplayOpen(false)}>
                Done
              </Button>
            </div>
          }
        >
          {panel}
        </Sheet>
      );
      const popover = (
        <Popover
          title="Display"
          trigger={trigger}
          align="end"
          xstyle={s.displayPopover}
        >
          {panel}
        </Popover>
      );
      return (
        <>
          <span {...stylex.props(s.narrowOnly)}>
            {narrow !== false && sheet}
          </span>
          <span {...stylex.props(s.wideOnly)}>
            {narrow !== true && popover}
          </span>
        </>
      );
    })();

  const token = (filter: Filter) => {
    const field = fieldOf(filter.field);
    if (!field) {
      return null;
    }
    const operators = operatorsOf(field);
    const several = typeof filter.value !== "string" && filter.value.length > 1;
    const operatorLabel = (() => {
      const label =
        operators.find((op) => op.value === filter.operator)?.label ??
        filter.operator;
      if (!several) {
        return label;
      }
      if (filter.operator === "is") {
        return "is any of";
      }
      if (filter.operator === "is-not") {
        return "is none of";
      }
      return label;
    })();
    return (
      <span
        key={filter.id}
        role="group"
        aria-label={`${field.label} filter`}
        {...stylex.props(s.token, !isActive(filter) && s.tokenEmpty)}
      >
        <span {...stylex.props(s.tokenField)}>
          {field.icon !== undefined && (
            <span aria-hidden="true" {...stylex.props(s.tokenIcon)}>
              {renderIcon(field.icon, "sm")}
            </span>
          )}
          {field.label}
        </span>
        <Menu
          trigger={
            <button
              type="button"
              aria-label={`${field.label} ${operatorLabel}, change`}
              {...stylex.props(s.tokenPart, s.operator, focus.ring)}
            >
              {operatorLabel}
            </button>
          }
        >
          <MenuRadioGroup
            value={filter.operator}
            onValueChange={(operator: string) =>
              controls.updateFilter(filter.id, { operator })
            }
          >
            {operators.map((op) => (
              <MenuRadioItem key={op.value} value={op.value} closeOnClick>
                {op.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </Menu>
        {typeof filter.value === "string" ? (
          <Input
            size="sm"
            aria-label={`${field.label} text`}
            value={filter.value}
            autoFocus={focusId === filter.id}
            placeholder="Type…"
            onValueChange={(text: string) =>
              controls.updateFilter(filter.id, { value: text })
            }
            xstyle={s.tokenInput}
          />
        ) : (
          <Combobox
            multiple
            searchInPopup
            size="sm"
            aria-label={`${field.label} values`}
            placeholder="Any"
            searchPlaceholder={`Search ${field.label.toLowerCase()}`}
            items={field.options ?? []}
            value={filter.value}
            onValueChange={(next: Array<string>) =>
              controls.updateFilter(filter.id, { value: next })
            }
            xstyle={s.tokenValue}
          />
        )}
        <button
          type="button"
          aria-label={`Remove ${field.label} filter`}
          onClick={() => controls.removeFilter(filter.id)}
          {...stylex.props(s.tokenPart, s.remove, focus.ring)}
        >
          <Icon icon={iconX} size="sm" />
        </button>
      </span>
    );
  };

  const status = resultCount !== undefined && (
    <span id={statusId} role="status" {...stylex.props(s.status)}>
      {resultLabel(resultCount, totalCount)}
    </span>
  );

  // On a phone the sheet has Reset and the search its own clear button.
  const hasAny =
    narrow !== true && (controls.activeCount > 0 || state.query.trim() !== "");

  const sheetFields = (
    <div {...stylex.props(s.sheetFields)}>
      {fields.map((field) => {
        const conditions = state.filters.filter((f) => f.field === field.id);
        const operators = operatorsOf(field);
        return (
          <div key={field.id} {...stylex.props(s.conditions)}>
            <span {...stylex.props(s.fieldName)}>{field.label}</span>
            {conditions.map((filter) => (
              <div
                key={filter.id}
                role="group"
                aria-label={field.label + " filter"}
                {...stylex.props(s.condition)}
              >
                <div {...stylex.props(s.conditionHead)}>
                  <Select
                    aria-label={field.label + " operator"}
                    items={operators}
                    value={filter.operator}
                    onValueChange={(value) => {
                      if (value !== null) {
                        controls.updateFilter(filter.id, { operator: value });
                      }
                    }}
                  />
                  <Button
                    variant="ghost"
                    aria-label={"Remove " + field.label + " filter"}
                    onClick={() => controls.removeFilter(filter.id)}
                  >
                    Remove
                  </Button>
                </div>
                {typeof filter.value === "string" ? (
                  <Input
                    aria-label={field.label + " text"}
                    value={filter.value}
                    onValueChange={(value) =>
                      controls.updateFilter(filter.id, { value })
                    }
                  />
                ) : (
                  <Combobox
                    multiple
                    aria-label={field.label + " values"}
                    items={field.options ?? []}
                    value={filter.value}
                    placeholder="Any"
                    onValueChange={(value: Array<string>) =>
                      controls.updateFilter(filter.id, { value })
                    }
                  />
                )}
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() => controls.addFilter(field)}
            >
              Add {field.label.toLowerCase()} filter
            </Button>
          </div>
        );
      })}
    </div>
  );

  return (
    <div {...stylex.props(s.root, xstyle)}>
      <div {...stylex.props(s.bar)}>
        {!noSearch && (
          <SearchField
            size="sm"
            aria-label={searchLabel}
            placeholder={searchPlaceholder ?? `${searchLabel}…`}
            value={state.query}
            onValueChange={controls.setQuery}
            {...(resultCount !== undefined
              ? { "aria-describedby": statusId }
              : {})}
            xstyle={s.search}
          />
        )}
        <span {...stylex.props(s.narrowOnly)}>
          {narrow !== false && (
            <Sheet
              side="bottom"
              open={sheetOpen}
              onOpenChange={setSheetOpen}
              title="Filters"
              trigger={
                <Button variant="secondary" size="sm" icon={iconListFilter}>
                  {controls.activeCount > 0
                    ? `Filters (${controls.activeCount})`
                    : "Filters"}
                </Button>
              }
              footer={
                <div {...stylex.props(s.sheetFooter)}>
                  <Button
                    variant="ghost"
                    onClick={() => controls.setState({ ...state, filters: [] })}
                    disabled={controls.activeCount === 0}
                  >
                    Reset
                  </Button>
                  <Button variant="primary" onClick={() => setSheetOpen(false)}>
                    {resultCount === undefined
                      ? "Done"
                      : `Show ${plural(resultCount, "result")}`}
                  </Button>
                </div>
              }
            >
              {sheetFields}
            </Sheet>
          )}
        </span>
        <span {...stylex.props(s.wideOnly)}>{narrow !== true && addMenu}</span>
        {sortMenu}
        {displayMenu}
        {actions != null && <span {...stylex.props(s.actions)}>{actions}</span>}
      </div>
      {(narrow !== true && state.filters.length > 0) || status || hasAny ? (
        // Without a status line the row holds nothing on a phone.
        <div {...stylex.props(s.tokens, !status && s.wideRow)}>
          <span {...stylex.props(s.wideOnly)}>
            {narrow !== true && state.filters.map(token)}
            {hasAny && (
              <Button variant="ghost" size="sm" onClick={controls.clear}>
                Clear all
              </Button>
            )}
          </span>
          {status}
        </div>
      ) : null}
    </div>
  );
}

// narrow.ts's narrowQuery, the width useNarrow reports, written out for
// StyleX.
const narrowMedia = "@media (max-width: 639px)";

const s = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 },
  bar: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  // On a phone the search takes a row of its own.
  search: {
    flexGrow: 1,
    flexBasis: { default: 220, [narrowMedia]: "100%" },
    maxWidth: { default: 360, [media.coarse]: "none", [narrowMedia]: "none" },
  },
  // Only one of each pair is drawn once the screen's width is known; while
  // a page rendered on a server hydrates, both are, and these show one.
  narrowOnly: { display: { default: "none", [narrowMedia]: "contents" } },
  wideOnly: { display: { default: "contents", [narrowMedia]: "none" } },
  wideRow: { display: { default: "flex", [narrowMedia]: "none" } },
  actions: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginInlineStart: "auto",
  },
  tokens: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
  },
  token: {
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "stretch",
    height: sizes.controlSm,
    maxWidth: "100%",
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceRaised,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    overflow: "hidden",
  },
  tokenEmpty: { borderStyle: "dashed" },
  tokenField: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    paddingInlineStart: 8,
    paddingInlineEnd: 6,
    color: color.textSecondary,
    whiteSpace: "nowrap",
  },
  tokenIcon: { display: "grid", color: color.textMuted },
  tokenPart: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minWidth: 28,
    paddingInline: 8,
    borderWidth: 0,
    borderInlineStartWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceSelected,
    },
    color: color.textPrimary,
    fontFamily: "inherit",
    fontSize: "inherit",
    cursor: "pointer",
    whiteSpace: "nowrap",
    outlineOffset: -2,
  },
  operator: { color: color.textSecondary },
  remove: { paddingInline: 6, color: color.textMuted },
  tokenValue: {
    width: "auto",
    minWidth: 0,
    maxWidth: 240,
    minHeight: 0,
    height: "100%",
    borderWidth: 0,
    borderInlineStartWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: 0,
    backgroundColor: "transparent",
    fontWeight: 500,
    fontSize: text.smallSize,
    gap: 4,
  },
  tokenInput: {
    width: 140,
    minHeight: 0,
    height: "100%",
    borderWidth: 0,
    borderInlineStartWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: 0,
    backgroundColor: "transparent",
    fontSize: text.smallSize,
  },
  status: {
    marginInlineStart: "auto",
    fontSize: text.smallSize,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  conditions: { display: "flex", flexDirection: "column", gap: 8 },
  fieldName: { fontWeight: 500 },
  condition: { display: "flex", flexDirection: "column", gap: 8 },
  conditionHead: { display: "flex", gap: 8 },
  sheetFields: { display: "flex", flexDirection: "column", gap: 16 },
  // A dot after Display while the display differs from its initial one.
  changedDot: {
    alignSelf: "center",
    width: 6,
    height: 6,
    marginInlineStart: 2,
    borderRadius: radius.pill,
    backgroundColor: color.accentSolid,
  },
  displayPopover: { width: 320 },
  display: { display: "flex", flexDirection: "column", gap: 12 },
  // A label at the start and its control at the end, as in a settings row.
  displayRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  displayLabel: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    whiteSpace: "nowrap",
  },
  displaySelect: { width: "auto", minWidth: 120 },
  ordering: { display: "flex", alignItems: "center", gap: 6 },
  displayProperties: { display: "flex", flexDirection: "column", gap: 8 },
  displayFooter: {
    display: "flex",
    justifyContent: "flex-start",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  sheetFooter: {
    display: "flex",
    justifyContent: "space-between",
    gap: 8,
    width: "100%",
  },
});
