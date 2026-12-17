"use client";

import { Drawer as BaseDrawer } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useSyncExternalStore } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { useKeepClear } from "./clearance.ts";
import { iconX } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { CloseOverMedia, mediaClose, OverlayMedia } from "./overlay-media.tsx";
import { overlay } from "./overlay.ts";
import { PortalContainer, usePortalContainer } from "./theme-scope.tsx";
import { motion, color, radius, shadow, text } from "./tokens.stylex.ts";
import { OutsideToolbar } from "./toolbar.tsx";

type RootProps = ComponentProps<typeof BaseDrawer.Root>;
type PopupProps = ComponentProps<typeof BaseDrawer.Popup>;

export interface SheetProps extends Pick<
  RootProps,
  | "open"
  | "defaultOpen"
  | "onOpenChange"
  | "onOpenChangeComplete"
  | "modal"
  | "actionsRef"
> {
  /** The element that opens the sheet. */
  trigger?: ReactElement;
  /**
   * The edge it slides from. `right` holds details, filters or a form beside
   * the page; on a screen under 640px wide it comes up from the bottom instead,
   * as a phone's sheets do, and is dragged down to close. `left` holds
   * navigation and stays at the left. `bottom` is always a bottom sheet.
   * @default "right"
   */
  side?: "right" | "left" | "bottom";
  /**
   * Width for a side sheet: 320px, 400px or 560px.
   * @default "md"
   */
  size?: "sm" | "md" | "lg";
  /** Fill the available height when opening from the bottom, including on phones. */
  fullHeight?: boolean;
  /**
   * An image or video across the top, above the title, such as a cover over
   * a record's details. An `<img>` or `<video>` is cropped to fill it; give
   * it empty `alt` when the title already says what it shows. The close
   * button, and a bottom sheet's handle, sit over it.
   */
  media?: ReactNode;
  /**
   * The media's width over its height.
   * @default 16 / 9
   */
  mediaRatio?: number;
  /**
   * Names the sheet. Required: a sheet without a name is announced as
   * nothing. `hideTitle` hides it while keeping the name.
   */
  title: ReactNode;
  /** A sentence or two under the title, read when the sheet opens. */
  description?: ReactNode;
  /**
   * The buttons at the bottom, kept below the content as it scrolls. Toasts
   * keep clear of it.
   */
  footer?: ReactNode;
  /** @default true */
  closeButton?: boolean;
  /**
   * Closes on a click outside. Escape and a swipe always close.
   * @default true
   */
  dismissible?: boolean;
  /** Hides the title visually while keeping it as the sheet's name. */
  hideTitle?: boolean;
  /** Where focus goes on open. Defaults to the first focusable element. */
  initialFocus?: PopupProps["initialFocus"];
  /** Where focus goes on close. Defaults to the trigger. */
  finalFocus?: PopupProps["finalFocus"];
  /**
   * Opens inside this element and slides from its edge, instead of the
   * screen's: a video player's settings, which must render inside the player
   * to be seen in fullscreen. The element must be positioned; a fullscreen
   * element is. Menus, selects and tooltips opened inside the sheet render
   * there too. While a ref is not yet set (null), the sheet waits for it.
   * Inside a container the sheet holds focus but leaves the page scrolling,
   * so `modal` defaults to `"trap-focus"`.
   */
  container?: HTMLElement | null;
  xstyle?: stylex.StyleXStyles;
  children?: ReactNode;
}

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

/**
 * A panel that slides in from an edge: navigation on a phone, filters, or a
 * record's details beside a list. It follows a drag toward its edge and
 * closes when let go past a short distance or with a flick, else springs
 * back; content that scrolls takes the drag until it is at its top. Fields
 * inside stay above the on-screen keyboard.
 */
export function Sheet({
  trigger,
  side = "right",
  size = "md",
  fullHeight = false,
  media,
  mediaRatio = 16 / 9,
  title,
  description,
  footer,
  closeButton = true,
  dismissible = true,
  hideTitle = false,
  initialFocus,
  finalFocus,
  container: own,
  xstyle,
  children,
  modal = own === undefined ? true : "trap-focus",
  ...root
}: SheetProps) {
  const contained = own !== undefined;
  const inherited = usePortalContainer();
  const container = contained ? own : inherited;
  const narrow = useNarrow();
  const edge = side === "right" && narrow ? "bottom" : side;
  const full = edge === "bottom" && fullHeight;
  // On a phone a bottom sheet keeps toasts off its body as well as its
  // footer: they sit above it, or at the top of the screen.
  const { popupRef, footerRef } = useKeepClear(
    "edge",
    edge === "bottom" && narrow,
  );
  const look = (state: BaseDrawer.Popup.State) => {
    const off =
      state.transitionStatus === "starting" ||
      state.transitionStatus === "ending";
    return stylex.props(
      s.popup,
      edge === "bottom" ? s.bottom : [s.side, widths[size]],
      full && s.full,
      edge === "right" && s.right,
      edge === "left" && s.left,
      off && offstage[edge],
      state.transitionStatus === "ending" && s.release,
      state.swiping && s.swiping,
      xstyle,
    );
  };
  return (
    <BaseDrawer.Root
      {...root}
      modal={modal}
      swipeDirection={edge === "bottom" ? "down" : edge}
      disablePointerDismissal={!dismissible}
    >
      {trigger !== undefined && <BaseDrawer.Trigger render={trigger} />}
      {/* Scrolls a focused field into view above the on-screen keyboard and
          reports the keyboard's height, which the viewport makes room for. */}
      <BaseDrawer.VirtualKeyboardProvider>
        {/* Popups opened inside render where the sheet does. */}
        <OutsideToolbar>
          <PortalContainer container={container ?? null}>
            <BaseDrawer.Portal
              {...(contained || container ? { container } : {})}
            >
              <BaseDrawer.Backdrop
                className={(state) =>
                  stylex.props(
                    overlay.backdrop,
                    contained && overlay.contained,
                    sheetDim.follows,
                    (state.transitionStatus === "starting" ||
                      state.transitionStatus === "ending") &&
                      overlay.backdropHidden,
                  ).className
                }
              />
              <BaseDrawer.Viewport
                {...stylex.props(
                  s.viewport,
                  contained && overlay.contained,
                  viewports[edge],
                )}
              >
                <BaseDrawer.Popup
                  ref={popupRef}
                  data-full-height={full ? "" : undefined}
                  {...(initialFocus === undefined ? {} : { initialFocus })}
                  {...(finalFocus === undefined ? {} : { finalFocus })}
                  className={(state) => look(state).className}
                  style={(state) => look(state).style}
                >
                  {edge === "bottom" &&
                    !full &&
                    (media == null ? (
                      <span aria-hidden="true" {...stylex.props(s.handle)} />
                    ) : (
                      <span
                        aria-hidden="true"
                        data-theme="dark"
                        {...stylex.props(s.handle, s.handleOverMedia)}
                      />
                    ))}
                  <BaseDrawer.Content {...stylex.props(s.content)}>
                    {media != null && (
                      <OverlayMedia
                        media={media}
                        ratio={mediaRatio}
                        roundTop={edge === "bottom" && !full}
                      />
                    )}
                    <div
                      {...stylex.props(
                        overlay.header,
                        (edge !== "bottom" || full) &&
                          media == null &&
                          s.headerSafe,
                        hideTitle && s.headerQuiet,
                      )}
                    >
                      <div
                        {...stylex.props(
                          overlay.heading,
                          hideTitle && s.hidden,
                        )}
                      >
                        <BaseDrawer.Title {...stylex.props(overlay.title)}>
                          {title}
                        </BaseDrawer.Title>
                        {description != null && (
                          <BaseDrawer.Description
                            {...stylex.props(overlay.description)}
                          >
                            {description}
                          </BaseDrawer.Description>
                        )}
                      </div>
                    </div>
                    {children != null && (
                      <div
                        {...stylex.props(
                          overlay.body,
                          footer == null && s.lastSafe,
                        )}
                      >
                        {children}
                      </div>
                    )}
                    {footer != null && (
                      <div
                        ref={footerRef}
                        {...stylex.props(overlay.footer, s.footer, s.lastSafe)}
                      >
                        {footer}
                      </div>
                    )}
                  </BaseDrawer.Content>
                  {closeButton &&
                    (media == null ? (
                      <BaseDrawer.Close
                        render={
                          <IconButton
                            label="Close"
                            size="sm"
                            xstyle={[
                              overlay.close,
                              (edge !== "bottom" || full) && s.closeSafe,
                              edge === "right" && s.closeSafeEnd,
                            ]}
                            icon={iconX}
                          />
                        }
                      />
                    ) : (
                      <CloseOverMedia
                        xstyle={[
                          (edge !== "bottom" || full) && s.mediaCloseSafe,
                          edge === "right" && s.closeSafeEnd,
                        ]}
                      >
                        <BaseDrawer.Close
                          render={
                            <IconButton
                              label="Close"
                              size="sm"
                              xstyle={mediaClose.button}
                              icon={iconX}
                            />
                          }
                        />
                      </CloseOverMedia>
                    ))}
                </BaseDrawer.Popup>
              </BaseDrawer.Viewport>
            </BaseDrawer.Portal>
          </PortalContainer>
        </OutsideToolbar>
      </BaseDrawer.VirtualKeyboardProvider>
    </BaseDrawer.Root>
  );
}

const ease = "cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * The scrim behind a sheet, as the sheet is dragged away. Base UI reports
 * the drag as the share of the sheet's height it has moved, `p`. A scrim
 * that faded by `p` itself read as gone while most of the sheet was still
 * up: at 220px of a 530px sheet it had lost 40% of its dark, and the page
 * behind looked lit. It fades by `p²` instead, so it holds while the sheet
 * is mostly on screen and leaves as the sheet does: 85% of the dim at that
 * same 40%, half at 70%, none once the sheet is gone. It follows the finger
 * with no easing, and eases back in over the panel transition when the sheet
 * is let go and returns. Reduced motion drops the easing.
 */
export const sheetDim = stylex.create({
  follows: {
    opacity:
      "calc(1 - var(--drawer-swipe-progress, 0) * var(--drawer-swipe-progress, 0))",
    // While a drag reports any progress the duration is 0, so the scrim
    // tracks the sheet frame for frame; at rest it matches the panel.
    transitionDuration: {
      default: `calc(${motion.panel} * (1 - min(1, var(--drawer-swipe-progress, 0) * 1000)))`,
      [media.reducedMotion]: "0s",
    },
  },
});

const s = stylex.create({
  viewport: {
    boxSizing: "border-box",
    position: "fixed",
    inset: 0,
    zIndex: 50,
    display: "flex",
    // The on-screen keyboard's height, while it covers the bottom of the
    // screen: a bottom sheet rides above it and a side sheet ends at it.
    paddingBottom: "var(--drawer-keyboard-inset, 0px)",
    pointerEvents: "none",
  },
  popup: {
    position: "relative",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    pointerEvents: "auto",
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.modal,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    outline: "none",
    overscrollBehavior: "contain",
    willChange: "transform",
    transitionProperty: "transform",
    transitionDuration: {
      default: motion.panel,
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: ease,
  },
  side: {
    height: "100%",
    maxWidth: "calc(100% - 48px)",
    width: "100%",
    transform: "translateX(var(--drawer-swipe-movement-x, 0))",
    borderColor: color.strokeDefault,
    borderStyle: "solid",
    borderWidth: 0,
  },
  right: {
    borderInlineStartWidth: 1,
    paddingRight: "env(safe-area-inset-right, 0px)",
  },
  left: {
    borderInlineEndWidth: 1,
    paddingLeft: "env(safe-area-inset-left, 0px)",
  },
  // A side sheet runs the screen's full height, so its header clears the
  // status bar and notch, and its close button with it. The bottom inset is
  // taken by the last block (lastSafe).
  headerSafe: { paddingTop: "calc(18px + env(safe-area-inset-top, 0px))" },
  closeSafe: { top: "calc(14px + env(safe-area-inset-top, 0px))" },
  mediaCloseSafe: { top: "calc(12px + env(safe-area-inset-top, 0px))" },
  closeSafeEnd: {
    insetInlineEnd: "calc(12px + env(safe-area-inset-right, 0px))",
  },
  // The footer, or the body when there is none, keeps its padding or the
  // home indicator's height, whichever is larger, rather than adding both.
  lastSafe: { paddingBottom: "max(20px, env(safe-area-inset-bottom, 0px))" },
  // Full width on a phone; a centered 640px panel on a wider screen.
  bottom: {
    width: "100%",
    maxWidth: 640,
    // Of the viewport it opens in: the screen, or a container.
    maxHeight: "85%",
    borderTopLeftRadius: radius.frame,
    borderTopRightRadius: radius.frame,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    transform: "translateY(var(--drawer-swipe-movement-y, 0))",
  },
  full: {
    height: "100%",
    maxHeight: "100%",
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderTopWidth: 0,
    paddingLeft: "env(safe-area-inset-left, 0px)",
    paddingRight: "env(safe-area-inset-right, 0px)",
  },
  // A fast flick leaves faster than a slow drag.
  release: {
    transitionDuration: `calc(var(--drawer-swipe-strength, 1) * ${motion.panel})`,
  },
  swiping: { transitionDuration: "0s" },
  content: {
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minHeight: 0,
  },
  handle: {
    alignSelf: "center",
    flexShrink: 0,
    width: 36,
    height: 4,
    marginTop: 8,
    borderRadius: radius.pill,
    backgroundColor: color.strokeDefault,
  },
  // Over media the handle floats on the picture, light on a dark scope.
  handleOverMedia: {
    position: "absolute",
    top: 0,
    left: "50%",
    zIndex: 1,
    translate: "-50% 0",
    backgroundColor: color.textSecondary,
  },
  headerQuiet: { paddingBottom: 0 },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
  footer: { marginTop: "auto" },
});

const widths = stylex.create({
  sm: { width: 320 },
  md: { width: 400 },
  lg: { width: 560 },
});

const viewports = stylex.create({
  right: { justifyContent: "flex-end" },
  left: { justifyContent: "flex-start" },
  bottom: { alignItems: "flex-end", justifyContent: "center" },
});

const offstage = stylex.create({
  right: { transform: "translateX(calc(100% + 2px))" },
  left: { transform: "translateX(calc(-100% - 2px))" },
  bottom: { transform: "translateY(calc(100% + 2px))" },
});
