"use client";

import { useEffect, useSyncExternalStore } from "react";

// An overlay that most pages never open, such as a phone's navigation sheet
// or a row's overflow menu, is drawn from a module of its own that loads
// with import() the first time it is wanted: once the browser is idle after
// the component mounts, or at once on the first press, focus or key on what
// opens it. Apps that never open it do not download it before they render.

/** Runs `run` once the browser is idle, or soon after where it cannot say. */
export function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = setTimeout(run, 200);
  return () => clearTimeout(handle);
}

/** A module loaded on demand, once, and shared by every component using it. */
export interface OnDemand<M> {
  /** Starts loading, once. A failed load is tried again on the next call. */
  load: () => void;
  /** The module, once it has loaded. */
  get: () => M | undefined;
  /** Calls `listener` when the module has loaded. */
  subscribe: (listener: () => void) => () => void;
}

/** Wraps an `import()` of an overlay's module, which nothing starts yet. */
export function onDemand<M>(importer: () => Promise<M>): OnDemand<M> {
  let module: M | undefined;
  let loading = false;
  const listeners = new Set<() => void>();
  return {
    load: () => {
      if (loading) {
        return;
      }
      loading = true;
      importer().then(
        (loaded) => {
          module = loaded;
          for (const listener of listeners) {
            listener();
          }
        },
        () => {
          loading = false;
        },
      );
    },
    get: () => module,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const unloaded = () => undefined;

/**
 * The module of `source`, or undefined until it has loaded. It is undefined
 * on the server and while the page hydrates, so hydration finds the tree the
 * server drew, and a component mounted after it has loaded draws with it at
 * once. While `enabled`, loading starts once the browser is idle after
 * mount; `prepare` starts it at once, for the first press, focus or key on
 * what opens the overlay.
 */
export function useOnDemand<M>(source: OnDemand<M>, enabled = true) {
  const module = useSyncExternalStore(source.subscribe, source.get, unloaded);
  useEffect(() => {
    if (!enabled || source.get() !== undefined) {
      return;
    }
    return whenIdle(source.load);
  }, [source, enabled]);
  return { module, prepare: source.load };
}
