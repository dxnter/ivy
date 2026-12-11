import { useEffect, useRef, useState } from "react";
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
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Options<V>>(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // The latest loader and fallback, without restarting a search when the
  // caller passes new function or array identities on each render.
  const latest = useRef({ load, initialItems });
  latest.current = { load, initialItems };

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < minLength) {
      setItems(latest.current.initialItems);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      latest.current.load(trimmed, controller.signal).then(
        (results) => {
          if (controller.signal.aborted) return;
          setItems(results);
          setError(null);
          setLoading(false);
        },
        (thrown: unknown) => {
          if (controller.signal.aborted) return;
          setError(thrown);
          setLoading(false);
        },
      );
    }, debounce);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, debounce, minLength]);

  return { items, loading, error, query, search: setQuery };
}
