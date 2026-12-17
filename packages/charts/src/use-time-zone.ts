import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/**
 * The time zone a chart writes times in: the one given, or else the
 * reader's. A server cannot know the reader's, so a page rendered ahead of
 * time writes UTC, and the browser's first render does too so the two
 * match when the page hydrates; the render after it writes the reader's.
 * Undefined means the reader's, as `Intl` reads it.
 */
export function useTimeZone(timeZone?: string): string | undefined {
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return timeZone ?? (hydrated ? undefined : "UTC");
}
