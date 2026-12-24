"use client";

import { Toast as BaseToast } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { Button, IconButton } from "./button.tsx";
import { clearance, useTopObstacle } from "./clearance.ts";
import { focus } from "./focus.ts";
import {
  iconCircleAlert,
  iconCircleCheck,
  iconInfo,
  iconTriangleAlert,
  iconX,
} from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { Spinner } from "./spinner.tsx";
import { usePortalContainer } from "./theme-scope.tsx";
import { motion, color, radius, shadow, text } from "./tokens.stylex.ts";

// Short notices that confirm what just happened, in a stack at the bottom
// corner. They leave on their own after five seconds, or ten when they hold an
// action, pause while hovered or focused, and swipe away. F6 moves focus into
// the stack. See decision 0014.

export type ToastTone = "neutral" | "info" | "success" | "warning" | "danger";

export interface ToastOptions {
  /** One short sentence: what happened. */
  title: ReactNode;
  /** A quieter line under the title, for what to know or do next. */
  description?: ReactNode;
  /**
   * `neutral` shows no icon. Info, success, warning and danger show their icon
   * in the tone's color, and danger interrupts a screen reader unless
   * `priority` says otherwise.
   * @default "neutral"
   */
  tone?: ToastTone;
  /**
   * One action, such as Undo. It closes the toast after running, and the
   * toast stays twice as long, 10 seconds, so there is time to reach it.
   */
  action?: { label: string; onClick: () => void };
  /**
   * Milliseconds before it leaves: the provider's `timeout` (5 seconds), or
   * 10 seconds with an action. 0 keeps it until dismissed; keep that for a
   * notice that must be acknowledged.
   */
  timeout?: number;
  /** `high` interrupts a screen reader; keep it for failures. */
  priority?: "low" | "high";
  /** Replaces the toast with this id instead of adding another. */
  id?: string;
  /**
   * Called when the toast closes: on its timeout, its close button, a
   * swipe, its action, or `close`.
   */
  onClose?: () => void;
}

type Manager = ReturnType<typeof BaseToast.useToastManager>;

/** How long a toast with an action stays, unless it sets its own timeout. */
const actionTimeout = 10_000;

function toBase({
  tone = "neutral",
  action,
  title,
  description,
  ...rest
}: ToastOptions) {
  return {
    ...rest,
    type: tone,
    title,
    description,
    ...(action === undefined
      ? {}
      : { actionProps: { children: action.label, onClick: action.onClick } }),
    // A toast with an action stays longer, so it can be reached: by pointer,
    // by Tab after F6, or by a screen reader that heard it announced.
    ...(rest.timeout === undefined && action !== undefined
      ? { timeout: actionTimeout }
      : {}),
    ...(rest.priority === undefined && tone === "danger"
      ? { priority: "high" as const }
      : {}),
  };
}

export interface Toaster {
  /** Shows a toast and returns its id. */
  add: (options: ToastOptions) => string;
  /**
   * Changes the toast with this id in place, such as its title once work
   * finishes. Only the fields given change; the rest stay as they were.
   */
  update: (id: string, options: Partial<ToastOptions>) => void;
  /** Closes one toast, or every toast without an id. */
  close: (id?: string) => void;
  /**
   * Shows a loading toast that becomes success or failure when the promise
   * settles, and returns the promise.
   */
  promise: <T>(
    promise: Promise<T>,
    messages: {
      loading: ReactNode;
      success: ReactNode | ((value: T) => ReactNode);
      error: ReactNode | ((error: unknown) => ReactNode);
    },
  ) => Promise<T>;
}

function toaster(
  manager: Pick<Manager, "add" | "update" | "close" | "promise">,
): Toaster {
  return {
    add: (options) => manager.add(toBase(options)),
    // Only the fields given change; the rest of the toast stays as it was.
    update: (id, { tone, action, ...rest }) =>
      manager.update(id, {
        ...Object.fromEntries(
          Object.entries(rest).filter(([, value]) => value !== undefined),
        ),
        ...(tone === undefined ? {} : { type: tone }),
        ...(action === undefined
          ? {}
          : {
              actionProps: { children: action.label, onClick: action.onClick },
            }),
      }),
    close: (id) => manager.close(id),
    promise: (promise, { loading, success, error }) =>
      manager.promise(promise, {
        loading: { title: loading, type: "loading", timeout: 0 },
        success: (value) => ({
          title: typeof success === "function" ? success(value) : success,
          type: "success",
        }),
        error: (reason) => ({
          title: typeof error === "function" ? error(reason) : error,
          type: "danger",
          priority: "high",
        }),
      }),
  };
}

/** Shows toasts from a component inside a ToastProvider. */
export function useToast(): Toaster {
  // Consumers can safely depend on the actions, including when registering
  // commands. Changes to the list of open toasts do not change the actions.
  const { add, close, update, promise } = BaseToast.useToastManager();
  return useMemo(
    () => toaster({ add, close, update, promise }),
    [add, close, update, promise],
  );
}

/**
 * Shows toasts from outside React, such as a data layer. Pass the manager
 * to `ToastProvider` and call the returned toaster anywhere.
 */
export function createToaster() {
  const manager = BaseToast.createToastManager();
  return { manager, toast: toaster(manager) };
}

export interface ToastProviderProps {
  children: ReactNode;
  /**
   * Milliseconds before a toast without an action leaves. One with an action
   * stays 10 seconds.
   * @default 5000
   */
  timeout?: number;
  /**
   * How many show at once; older ones wait behind.
   * @default 3
   */
  limit?: number;
  /** A manager from `createToaster`, to show toasts from outside React. */
  manager?: ReturnType<typeof BaseToast.createToastManager>;
}

/** Wrap the app once. It renders the stack where toasts appear. */
export function ToastProvider({
  children,
  timeout = 5000,
  limit = 3,
  manager,
}: ToastProviderProps) {
  return (
    <BaseToast.Provider
      timeout={timeout}
      limit={limit}
      {...(manager === undefined ? {} : { toastManager: manager })}
    >
      {children}
      <ToastStack />
    </BaseToast.Provider>
  );
}

const icons: Partial<Record<keyof typeof tones, ReactNode>> = {
  info: <Icon icon={iconInfo} />,
  success: <Icon icon={iconCircleCheck} />,
  warning: <Icon icon={iconTriangleAlert} />,
  danger: <Icon icon={iconCircleAlert} />,
  loading: <Spinner />,
};

const swipeAway: Array<"down" | "left" | "right"> = ["down", "left", "right"];

// A stack of one toast is about this tall, before the first is measured.
const typicalHeight = 64;

/**
 * How far the stack moves to keep clear of an open dialog's or sheet's
 * footer, or of a phone's whole bottom sheet. The stack's place comes from
 * its computed position, which its own translate does not change.
 */
function useClearance(viewport: HTMLElement | null, frontHeight: number) {
  const obstacle = useTopObstacle();
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const at = viewport && obstacle && getComputedStyle(viewport);
    const left = at ? Number.parseFloat(at.left) : Number.NaN;
    const width = at ? Number.parseFloat(at.width) : Number.NaN;
    const bottom = at ? Number.parseFloat(at.bottom) : Number.NaN;
    // The inset under the status bar, which the viewport carries as its
    // scroll padding (see `s.viewport`).
    const safeTop = (at && Number.parseFloat(at.scrollPaddingTop)) || 0;
    if (!obstacle || [left, width, bottom].some(Number.isNaN)) {
      // oxlint-disable-next-line react/set-state-in-effect -- the offset comes from measuring the page, which only an effect can do
      setOffset((now) => (now.x === 0 && now.y === 0 ? now : { x: 0, y: 0 }));
      return;
    }
    const root = document.documentElement;
    const stackBottom = root.clientHeight - bottom;
    const next = clearance(
      {
        left,
        right: left + width,
        top: stackBottom - frontHeight,
        bottom: stackBottom,
      },
      obstacle,
      root.clientWidth,
      safeTop,
    );
    setOffset((now) => (now.x === next.x && now.y === next.y ? now : next));
  }, [viewport, obstacle, frontHeight]);
  return offset;
}

function watchFullscreen(change: () => void) {
  document.addEventListener("fullscreenchange", change);
  return () => document.removeEventListener("fullscreenchange", change);
}

// Elements that draw themselves and cannot show children.
const replaced = new Set(["VIDEO", "IMG", "CANVAS", "IFRAME"]);

/**
 * The element in fullscreen, when it can hold the stack. Everything outside
 * it is hidden while it is, toasts included.
 */
function useFullscreenHost() {
  return useSyncExternalStore(
    watchFullscreen,
    () => {
      const element = document.fullscreenElement;
      return element instanceof HTMLElement && !replaced.has(element.tagName)
        ? element
        : null;
    },
    () => null,
  );
}

function ToastStack() {
  const { toasts } = BaseToast.useToastManager();
  const fullscreen = useFullscreenHost();
  const scoped = usePortalContainer();
  const container = fullscreen ?? scoped;
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const offset = useClearance(viewport, toasts[0]?.height || typicalHeight);
  return (
    <BaseToast.Portal {...(container ? { container } : {})}>
      <BaseToast.Viewport
        ref={setViewport}
        {...stylex.props(s.viewport, s.offset(offset.x, offset.y))}
        // Escape inside the stack closes a toast and nothing else: a dialog
        // open behind it listens on the document and would close too.
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
          }
        }}
      >
        {toasts.map((toast) => {
          const look = (state: BaseToast.Root.State) =>
            stylex.props(
              s.toast,
              focus.ring,
              state.expanded ? s.expanded : s.stacked,
              (state.transitionStatus === "starting" ||
                state.transitionStatus === "ending") &&
                s.offstage,
              state.transitionStatus === "ending" && s.leaving,
              state.transitionStatus === "ending" &&
                state.swipeDirection === "right" &&
                s.leaveRight,
              state.transitionStatus === "ending" &&
                state.swipeDirection === "left" &&
                s.leaveLeft,
              state.limited && s.limited,
              state.swiping && s.swiping,
            );
          const icon = isTone(toast.type) ? icons[toast.type] : undefined;
          return (
            <BaseToast.Root
              key={toast.id}
              toast={toast}
              // Down, toward the edge it came from, or to either side: a
              // phone's toast spans the screen, so both sides are natural.
              swipeDirection={swipeAway}
              className={(state) => look(state).className}
              style={(state) => look(state).style}
            >
              <BaseToast.Content
                className={(state) =>
                  stylex.props(
                    s.content,
                    toast.description != null && s.withDescription,
                    state.behind && !state.expanded && s.behind,
                  ).className
                }
              >
                {icon !== undefined && (
                  <span
                    aria-hidden="true"
                    {...stylex.props(
                      s.icon,
                      isTone(toast.type) && tones[toast.type],
                    )}
                  >
                    {icon}
                  </span>
                )}
                <div {...stylex.props(s.text)}>
                  <BaseToast.Title {...stylex.props(s.title)} />
                  {toast.description != null && (
                    <BaseToast.Description {...stylex.props(s.description)} />
                  )}
                </div>
                {toast.actionProps !== undefined && (
                  <BaseToast.Action
                    render={
                      <Button size="sm" variant="secondary">
                        {toast.actionProps.children}
                      </Button>
                    }
                  />
                )}
                <BaseToast.Close
                  render={
                    <IconButton
                      label="Dismiss"
                      size="sm"
                      xstyle={s.close}
                      icon={iconX}
                    />
                  }
                />
              </BaseToast.Content>
            </BaseToast.Root>
          );
        })}
      </BaseToast.Viewport>
    </BaseToast.Portal>
  );
}

const travel = {
  transitionProperty: "transform, opacity, height",
  transitionDuration: {
    default: motion.panel,
    [media.reducedMotion]: "0s",
  },
  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

const s = stylex.create({
  viewport: {
    position: "fixed",
    zIndex: 60,
    // Clear of the home indicator, and of the notch on a phone turned sideways.
    insetInlineEnd: {
      default: "calc(16px + env(safe-area-inset-right, 0px))",
      "@media (min-width: 560px)":
        "calc(24px + env(safe-area-inset-right, 0px))",
    },
    bottom: {
      default: "calc(16px + env(safe-area-inset-bottom, 0px))",
      "@media (min-width: 560px)":
        "calc(24px + env(safe-area-inset-bottom, 0px))",
    },
    width: { default: "calc(100vw - 32px)", "@media (min-width: 560px)": 360 },
    // Not scroll padding at all: the top safe-area inset, resolved to pixels
    // for the stack to read when it docks at the top over a tall phone sheet.
    // The viewport never scrolls, so it changes nothing else.
    scrollPaddingTop: "env(safe-area-inset-top, 0px)",
    outline: "none",
    // Moves aside for an open sheet in step with it.
    transitionProperty: "translate",
    transitionDuration: {
      default: motion.panel,
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)",
  },
  offset: (x: number, y: number) => ({ translate: `${x}px ${y}px` }),
  // Each toast sits at the bottom of the viewport; stacked ones peek out
  // above the front one, smaller, and fan out when the stack is hovered.
  toast: {
    "--ivy-toast-scale": "max(0, 1 - var(--toast-index) * 0.06)",
    "--ivy-toast-height": "var(--toast-frontmost-height, var(--toast-height))",
    boxSizing: "border-box",
    position: "absolute",
    insetInlineEnd: 0,
    bottom: 0,
    width: "100%",
    zIndex: "calc(1000 - var(--toast-index))",
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.overlay,
    transformOrigin: "bottom center",
    userSelect: "none",
    cursor: "default",
    ...travel,
    // Bridges the gap between toasts so the stack stays expanded while the
    // pointer crosses it.
    "::after": {
      content: '""',
      position: "absolute",
      top: "100%",
      insetInline: 0,
      height: 11,
    },
  },
  stacked: {
    height: "var(--ivy-toast-height)",
    transform:
      "translateX(var(--toast-swipe-movement-x)) translateY(calc(var(--toast-swipe-movement-y) - var(--toast-index) * 10px - (1 - var(--ivy-toast-scale)) * var(--ivy-toast-height))) scale(var(--ivy-toast-scale))",
  },
  expanded: {
    height: "var(--toast-height)",
    transform:
      "translateX(var(--toast-swipe-movement-x)) translateY(calc(var(--toast-offset-y) * -1 - var(--toast-index) * 10px + var(--toast-swipe-movement-y)))",
  },
  offstage: { transform: "translateY(150%)" },
  leaving: { opacity: 0 },
  leaveRight: {
    transform:
      "translateX(calc(var(--toast-swipe-movement-x) + 150%)) translateY(calc(var(--toast-offset-y) * -1))",
  },
  leaveLeft: {
    transform:
      "translateX(calc(var(--toast-swipe-movement-x) - 150%)) translateY(calc(var(--toast-offset-y) * -1))",
  },
  limited: { opacity: 0 },
  swiping: { transitionDuration: "0s" },
  content: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: 10,
    paddingBlock: 10,
    paddingInlineStart: 12,
    paddingInlineEnd: 8,
    overflow: "hidden",
    transitionProperty: "opacity",
    transitionDuration: motion.panel,
  },
  // Keep the icon and controls beside the title when a description follows.
  withDescription: { alignItems: "flex-start" },
  behind: { opacity: 0 },
  icon: {
    display: "grid",
    placeItems: "center",
    width: 16,
    height: 20,
    flexShrink: 0,
    marginBlock: 2,
  },
  text: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    flexGrow: 1,
    minWidth: 0,
    paddingBlock: 2,
  },
  title: {
    margin: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 500,
  },
  description: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  close: { flexShrink: 0 },
});

function isTone(type: string | undefined): type is keyof typeof tones {
  return type !== undefined && Object.hasOwn(tones, type);
}

const tones = stylex.create({
  neutral: { color: color.textSecondary },
  info: { color: color.infoText },
  success: { color: color.successText },
  warning: { color: color.warningText },
  danger: { color: color.dangerText },
  loading: { color: color.textSecondary },
});
