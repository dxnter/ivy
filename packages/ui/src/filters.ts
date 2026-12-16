import type { IconSlot } from "./icon.tsx";
import type { Option } from "./options.ts";

// The state behind a FilterBar, and the plain functions that read it: test
// a record against it, and write it to and from a URL so a filtered view
// can be bookmarked and shared.

/** How a field's values are chosen: from a list, or typed. */
export type FilterFieldType = "options" | "text";

export interface FilterOperator {
  value: string;
  label: string;
}

export interface FilterField {
  id: string;
  label: string;
  icon?: IconSlot;
  /** @default "options" */
  type?: FilterFieldType;
  /** The values to choose from, for an options field. */
  options?: ReadonlyArray<Option>;
  /**
   * The ways the value can apply. Defaults to is and is not for options,
   * contains and does not contain for text.
   */
  operators?: ReadonlyArray<FilterOperator>;
}

/** One condition: a field, how it applies, and its value. */
export interface Filter {
  /** Stable for the filter's life; two filters may share a field. */
  id: string;
  field: string;
  operator: string;
  /** The chosen options, or the typed text. */
  value: ReadonlyArray<string> | string;
}

export interface FilterSort {
  field: string;
  direction: "asc" | "desc";
}

export interface FilterState {
  query: string;
  filters: ReadonlyArray<Filter>;
  sort?: FilterSort | undefined;
}

export const emptyFilterState: FilterState = { query: "", filters: [] };

/**
 * How a list or table is shown, apart from which records it holds: what
 * it is grouped and ordered by, and which properties each record shows.
 */
export interface DisplayState {
  /** The value of a `grouping` option. */
  grouping?: string | undefined;
  /** The value of an `ordering` option, and its direction. */
  ordering?: FilterSort | undefined;
  /** The values of the `properties` options shown, in their order. */
  properties?: ReadonlyArray<string> | undefined;
}

/**
 * The choices a FilterBar's Display options offer. Each list left out
 * leaves its control out.
 */
export interface DisplayOptions {
  /**
   * What records can be grouped by. Include an option such as "No
   * grouping" for a flat list.
   */
  grouping?: ReadonlyArray<Option>;
  /** What records can be ordered by, each ascending or descending. */
  ordering?: ReadonlyArray<Option>;
  /** The properties a record can show, each turned on or off. */
  properties?: ReadonlyArray<Option>;
  /**
   * The display Reset returns to. The Display button is marked while the
   * display differs from it.
   */
  initial: DisplayState;
}

/** Whether two displays group, order and show the same properties. */
export function sameDisplay(a: DisplayState, b: DisplayState): boolean {
  const shownA = new Set(a.properties ?? []);
  const shownB = new Set(b.properties ?? []);
  return (
    a.grouping === b.grouping &&
    a.ordering?.field === b.ordering?.field &&
    a.ordering?.direction === b.ordering?.direction &&
    shownA.size === shownB.size &&
    [...shownA].every((value) => shownB.has(value))
  );
}

export const optionOperators: ReadonlyArray<FilterOperator> = [
  { value: "is", label: "is" },
  { value: "is-not", label: "is not" },
];

export const textOperators: ReadonlyArray<FilterOperator> = [
  { value: "contains", label: "contains" },
  { value: "not-contains", label: "does not contain" },
];

export function operatorsOf(field: FilterField): ReadonlyArray<FilterOperator> {
  return (
    field.operators ?? (field.type === "text" ? textOperators : optionOperators)
  );
}

/** Whether a filter says anything yet: it has a value. */
export function isActive(filter: Filter): boolean {
  return typeof filter.value === "string"
    ? filter.value.trim() !== ""
    : filter.value.length > 0;
}

/** How a record's value for a field is read, for `matchesFilters`. */
export type FieldReader<T> = (
  record: T,
) => string | ReadonlyArray<string> | null | undefined;

/**
 * Whether a record passes every filter with a value, and the search: a
 * negative operator (`is-not`, `not-contains`) excludes; any other
 * includes. Filters on the same field all apply.
 */
export function matchesFilters<T>(
  record: T,
  state: FilterState,
  readers: { [field: string]: FieldReader<T> } & {
    search?: (record: T) => string;
  },
): boolean {
  const query = state.query.trim().toLowerCase();
  if (query !== "" && readers.search) {
    if (!readers.search(record).toLowerCase().includes(query)) {
      return false;
    }
  }
  for (const filter of state.filters) {
    if (!isActive(filter)) {
      continue;
    }
    const read = readers[filter.field];
    if (!read) {
      continue;
    }
    const raw = read(record);
    const values = raw == null ? [] : typeof raw === "string" ? [raw] : raw;
    const negative =
      filter.operator.startsWith("is-not") ||
      filter.operator.startsWith("not-");
    let hit: boolean;
    if (typeof filter.value === "string") {
      const text = filter.value.trim().toLowerCase();
      hit = values.some((v) => v.toLowerCase().includes(text));
    } else {
      const wanted = filter.value;
      hit = values.some((v) => wanted.includes(v));
    }
    if (hit === negative) {
      return false;
    }
  }
  return true;
}

/**
 * The state as URL parameters: `q` for the search, one `f` per filter as
 * `field.operator:value,value`, and `sort` as `field.asc`. Merges into
 * `base` when given, replacing only those keys.
 */
export function filtersToSearchParams(
  state: FilterState,
  base?: URLSearchParams | string,
): URLSearchParams {
  const params = new URLSearchParams(base);
  params.delete("q");
  params.delete("f");
  params.delete("sort");
  if (state.query.trim() !== "") {
    params.set("q", state.query.trim());
  }
  for (const filter of state.filters) {
    if (!isActive(filter)) {
      continue;
    }
    const value =
      typeof filter.value === "string"
        ? `~${filter.value}`
        : filter.value
            .map((v) =>
              v
                .replaceAll("%", "%25")
                .replaceAll(",", "%2C")
                .replace(/^~/, "%7E"),
            )
            .join(",");
    params.append("f", `${filter.field}.${filter.operator}:${value}`);
  }
  if (state.sort) {
    params.set("sort", `${state.sort.field}.${state.sort.direction}`);
  }
  return params;
}

/**
 * Reads the state back from URL parameters, keeping only fields and
 * operators that exist, so an old or edited link cannot break the page.
 */
export function filtersFromSearchParams(
  params: URLSearchParams | string,
  fields: ReadonlyArray<FilterField>,
  sortOptions: ReadonlyArray<Pick<Option, "value">> = fields.map((field) => ({
    value: field.id,
  })),
): FilterState {
  const read = new URLSearchParams(params);
  const filters: Array<Filter> = [];
  read.getAll("f").forEach((entry, index) => {
    const colon = entry.indexOf(":");
    if (colon === -1) {
      return;
    }
    const head = entry.slice(0, colon);
    const body = entry.slice(colon + 1);
    const dot = head.indexOf(".");
    const fieldId = dot === -1 ? head : head.slice(0, dot);
    const field = fields.find((f) => f.id === fieldId);
    if (!field) {
      return;
    }
    const operators = operatorsOf(field);
    const operator =
      operators.find((op) => op.value === head.slice(dot + 1))?.value ??
      operators[0]?.value ??
      "is";
    if (body.startsWith("~") !== (field.type === "text")) {
      return;
    }
    const value = body.startsWith("~")
      ? body.slice(1)
      : body
          .split(",")
          .map((v) =>
            v
              .replace(/^%7E/, "~")
              .replaceAll("%2C", ",")
              .replaceAll("%25", "%"),
          )
          .filter(
            (v) =>
              v !== "" &&
              (!field.options || field.options.some((o) => o.value === v)),
          );
    filters.push({ id: `url-${index}`, field: field.id, operator, value });
  });
  const sortRaw = read.get("sort");
  let sort: FilterSort | undefined;
  if (sortRaw) {
    const dot = sortRaw.lastIndexOf(".");
    const direction = sortRaw.slice(dot + 1);
    const field = sortRaw.slice(0, dot);
    if (
      dot > 0 &&
      (direction === "asc" || direction === "desc") &&
      sortOptions.some((option) => option.value === field)
    ) {
      sort = { field, direction };
    }
  }
  return { query: read.get("q") ?? "", filters, sort };
}
