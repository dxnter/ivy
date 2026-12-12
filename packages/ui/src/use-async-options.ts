import { useEffect, useEffectEvent, useState } from "react";

import { isGrouped } from "./options.ts";
import type { Options, OptionValue } from "./options.ts";

export interface AsyncOptionsSettings<V extends OptionValue> {
  /**
   * Wait this long after the last keystroke before loading, in ms.
   * @default 250
   */
  debounce?: number;
  /**
   * Load only once the query is at least this long; until then the list
   * shows `initialItems`.
   * @default 1
   */
  minLength?: number;
  /** Shown before anything is typed, such as recent picks. */
  initialItems?: Options<V>;
}

export interface AsyncOptions<V extends OptionValue> {
  /** The latest results, or `initialItems` before a search. */
  items: Options<V>;
  /** True from the keystroke until the results arrive. */
  loading: boolean;
  /** What the last load threw, or null. */
  error: unknown;
  /** The query the results are for. */
  query: string;
  /** Pass to `onInputValueChange` (Combobox) or `onValueChange` (Autocomplete). */
  search: (query: string) => void;
  /** Repeat the current search after a failure. */
  retry: () => void;
}

/**
 * Loads options from a server as the person types: debounced, with stale
 * requests aborted so an old answer never replaces a newer one. Give the
 * results to `Combobox` or `Autocomplete` with `filter={null}`, since the
 * server has already filtered them.
 */
export function useAsyncOptions<V extends OptionValue = string>(
  load: (query: string, signal: AbortSignal) => Promise<Options<V>>,
  {
    debounce = 250,
    minLength = 1,
    initialItems = [],
  }: AsyncOptionsSettings<V> = {},
): AsyncOptions<V> {
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Options<V>>(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // The latest loader and fallback, without restarting a search when the
  // caller passes new function or array identities on each render.
  const loadLatest = useEffectEvent((trimmed: string, signal: AbortSignal) =>
    load(trimmed, signal),
  );
  const latestInitialItems = useEffectEvent(() => initialItems);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < minLength) {
      // oxlint-disable-next-line react/set-state-in-effect -- a query too short to search puts the list back to its fallback, ending any search
      setItems(latestInitialItems());
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setError(null);
    setLoading(true);
    const timer = setTimeout(() => {
      loadLatest(trimmed, controller.signal).then(
        (results) => {
          if (controller.signal.aborted) {
            return;
          }
          setItems(results);
          setError(null);
          setLoading(false);
        },
        (error_: unknown) => {
          if (controller.signal.aborted) {
            return;
          }
          setError(error_);
          setLoading(false);
        },
      );
    }, debounce);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, debounce, minLength, attempt]);

  // Keep the previous labels visible for orientation, never selectable.
  const shown =
    loading || error !== null
      ? isGrouped(items)
        ? items.map((group) => ({
            ...group,
            items: group.items.map(unavailable),
          }))
        : items.map(unavailable)
      : items;
  return {
    items: shown,
    loading,
    error,
    query,
    search: setQuery,
    retry: () => setAttempt((n) => n + 1),
  };
}

const unavailable = <T extends { value: OptionValue }>(item: T) => ({
  ...item,
  disabled: true,
});
