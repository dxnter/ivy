import type { ReactNode } from "react";

import type { IconDefinition } from "./icon.tsx";

// The option data that Select, Combobox and Autocomplete share. Values are
// plain strings or numbers, so forms submit them and apps store them as ids.

export type OptionValue = string | number;

export interface Option<V extends OptionValue = string> {
  value: V;
  label: string;
  /** A second line under the label. */
  description?: string;
  /**
   * Shown before the label: an icon from the set, or an element such as an
   * avatar or a status dot. Draw it in a row of your own with `optionIcon`.
   */
  icon?: IconDefinition | ReactNode;
  disabled?: boolean;
  /** Optional shortcut hint, supplied by the caller. */
  shortcut?: ReactNode;
  /** Other words that should find this option when typed, such as aliases. */
  keywords?: ReadonlyArray<string>;
}

// A type, not an interface, so Base UI's index-signature Group accepts it.
export type OptionGroup<V extends OptionValue = string> = {
  /** The heading shown above the group's options. */
  label: string;
  items: ReadonlyArray<Option<V>>;
};

/** A flat list of options, or a list of groups. */
export type Options<V extends OptionValue = string> =
  | ReadonlyArray<Option<V>>
  | ReadonlyArray<OptionGroup<V>>;

export function isGrouped<V extends OptionValue>(
  options: Options<V>,
): options is ReadonlyArray<OptionGroup<V>> {
  const [first] = options;
  return first !== undefined && "items" in first;
}

export function flatten<V extends OptionValue>(
  options: Options<V>,
): ReadonlyArray<Option<V>> {
  return isGrouped(options) ? options.flatMap((group) => group.items) : options;
}

/** The text an option is found by: its label, then its keywords. */
export function searchText<V extends OptionValue>(
  option: Option<V>,
): Array<string> {
  return [option.label, ...(option.keywords ?? [])];
}

// Case and accents are ignored when matching, as Base UI's filter does, so
// "cafe" finds "Café". Each folded character keeps its index in the original.
function fold(text: string) {
  let folded = "";
  const index: Array<number> = [];
  for (let i = 0; i < text.length; i++) {
    const base = (text[i] ?? "")
      .normalize("NFD")
      .replaceAll(/\p{M}/gu, "")
      .toLocaleLowerCase();
    for (const char of base) {
      folded += char;
      index.push(i);
    }
  }
  return { folded, index };
}

/** Where `query` first appears in `text`, ignoring case and accents. */
export function matchRange(
  text: string,
  query: string,
): readonly [start: number, end: number] | null {
  const needle = fold(query.trim()).folded;
  if (needle === "") {
    return null;
  }
  const { folded, index } = fold(text);
  const at = folded.indexOf(needle);
  if (at === -1) {
    return null;
  }
  const start = index[at] ?? 0;
  const end = (index[at + needle.length - 1] ?? start) + 1;
  return [start, end];
}
