"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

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

/** What a reader asked of a stand-in trigger before its overlay loaded. */
type Wanted =
  | { kind: "click"; detail: number; pointerType: string }
  | { kind: "key"; key: string };

/** Asks the overlay's own trigger what the reader asked of its stand-in. */
function askAgain(trigger: HTMLElement, wanted: Wanted) {
  if (wanted.kind === "key") {
    trigger.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: wanted.key,
        bubbles: true,
        cancelable: true,
      }),
    );
  } else if (wanted.detail === 0) {
    // A click with no pointer behind it, as Enter and Space make.
    trigger.click();
  } else {
    trigger.dispatchEvent(
      new PointerEvent("click", {
        bubbles: true,
        cancelable: true,
        detail: wanted.detail,
        pointerType: wanted.pointerType,
      }),
    );
  }
}

/**
 * A trigger for an overlay whose module loads on demand, where the overlay's
 * own trigger carries the overlay's behavior, as a menu's does: its keys, the
 * press that opens it on the way down, its focus guards and roles. That
 * trigger cannot be added to a button already on the page, so until the
 * module has loaded a button with the same markup stands in for it, and the
 * two are swapped once it has, which the reader does not see.
 *
 * Spread `standIn` on the stand-in, and give the overlay's own trigger
 * `trigger` as its ref. A click, Enter, Space or an arrow key on the stand-in
 * is asked again of the trigger once it is in place, so an overlay asked for
 * before its module arrived opens as soon as it does, and as it would have:
 * from the keyboard with its first item active. Focus on the stand-in moves
 * to the trigger. The swap waits while a pointer is down on the stand-in, so
 * a press is never cut in two. While `enabled` is false, as while the
 * trigger is hidden, nothing loads before the stand-in is used.
 */
export function useStandIn<M>(source: OnDemand<M>, enabled = true) {
  const { module, prepare } = useOnDemand(source, enabled);
  const [pressing, setPressing] = useState(false);
  const wanted = useRef<Wanted | null>(null);
  const standInNode = useRef<HTMLElement | null>(null);
  const focus = useRef<{ visible: boolean } | null>(null);
  const triggerNode = useRef<HTMLElement | null>(null);
  const ready = pressing ? undefined : module;

  useEffect(() => {
    const trigger = triggerNode.current;
    if (ready === undefined || trigger === null) {
      return;
    }
    const focused = focus.current;
    focus.current = null;
    if (focused !== null) {
      trigger.focus({ preventScroll: true, focusVisible: focused.visible });
    }
    const asked = wanted.current;
    wanted.current = null;
    if (asked !== null) {
      askAgain(trigger, asked);
    }
  }, [ready]);

  const standIn = {
    ref: (node: HTMLElement | null) => {
      // Detached before it leaves the page: whether it held focus is read
      // while it still can.
      // A new ref on a render detaches and attaches the same node, which
      // is not a swap.
      const leaving = standInNode.current;
      focus.current =
        node === null && leaving !== null && leaving.matches(":focus")
          ? { visible: leaving.matches(":focus-visible") }
          : null;
      standInNode.current = node;
    },
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      prepare();
      if (!event.isPrimary) {
        return;
      }
      setPressing(true);
      const release = () => {
        removeEventListener("pointerup", release, true);
        removeEventListener("pointercancel", release, true);
        // After the click the release makes, which the stand-in still gets.
        setTimeout(() => setPressing(false));
      };
      addEventListener("pointerup", release, true);
      addEventListener("pointercancel", release, true);
    },
    onFocus: prepare,
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
      prepare();
      const plain = !(
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      );
      if ((event.key === "ArrowDown" || event.key === "ArrowUp") && plain) {
        event.preventDefault();
        wanted.current = { kind: "key", key: event.key };
      }
    },
    onClick: (event: ReactMouseEvent<HTMLElement>) => {
      prepare();
      const native = event.nativeEvent;
      // A second click closes what the first opened.
      wanted.current =
        wanted.current?.kind === "click"
          ? null
          : {
              kind: "click",
              detail: event.detail,
              pointerType:
                typeof PointerEvent === "function" &&
                native instanceof PointerEvent
                  ? native.pointerType
                  : "",
            };
    },
  };
  const trigger = (node: HTMLElement | null) => {
    triggerNode.current = node;
  };
  return { module: ready, standIn, trigger };
}
