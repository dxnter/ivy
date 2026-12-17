"use client";

import { useSyncExternalStore } from "react";

// The phone width Ivy's components share, read in the browser. It lives
// apart from Sheet, so a component that only asks whether it is on a phone,
// as Menu does, does not load Sheet's chunk, Base UI's drawer included, in
// an app split into chunks, nor keep Sheet's styles in any app's stylesheet.

/** Under 640px wide, the phone width useNarrow reports. A component that
 * draws its phone layout in CSS uses this query, so the two agree. */
export const narrowQuery = "(max-width: 639px)";

export function watchNarrow(change: () => void) {
  const query = window.matchMedia?.(narrowQuery);
  query?.addEventListener("change", change);
  return () => query?.removeEventListener("change", change);
}

/**
 * Whether the screen is phone-narrow, under 640px wide: the one phone width
 * Ivy's components share. A right sheet comes up from the bottom, and an
 * AccountMenu opens a sheet in place of its dropdown. Use it for anything an
 * app changes on a phone that CSS alone cannot, so it agrees with them. It
 * is false on the server and in the first render that hydrates.
 */
export function useNarrow() {
  return useSyncExternalStore(
    watchNarrow,
    () => window.matchMedia?.(narrowQuery).matches ?? false,
    () => false,
  );
}

// A phone: a touch screen too narrow for a popover beside its control.
const phoneQuery = "(pointer: coarse) and (max-width: 639px)";

function watchPhone(change: () => void) {
  const query = window.matchMedia?.(phoneQuery);
  query?.addEventListener("change", change);
  return () => query?.removeEventListener("change", change);
}

/**
 * Whether this is a phone: a coarse pointer on a screen under 640px wide.
 * The pickers' calendar and a menu open as a sheet from the bottom there.
 */
export function usePhone() {
  return useSyncExternalStore(
    watchPhone,
    () => window.matchMedia?.(phoneQuery).matches ?? false,
    () => false,
  );
}
