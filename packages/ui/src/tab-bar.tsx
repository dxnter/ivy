"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef } from "react";
import type { MouseEvent, RefObject } from "react";

import type { NavItem, RenderLink } from "./app-shell.tsx";
import { useToastClearance } from "./clearance.ts";
import { focus } from "./focus.ts";
import { renderIcon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { scrollToTop } from "./navigation.ts";
import { motion, color, radius, shadow } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// A phone's navigation, as iOS draws its own: a capsule of glass floating
// above the home indicator, holding every destination as an icon over its
// label, and one destination set apart beside it as a round glass button,
// such as Search. The page scrolls on beneath both, seen through them
// blurred, and stays tappable between them. A press held on the capsule, or
// a drag across it, lifts a lens of glass out of the current tab that
// follows the finger and opens the tab it is let go over. See decision 0017.

export interface TabBarProps {
  items: ReadonlyArray<NavItem>;
  label: string;
  renderLink: RenderLink;
  /**
   * Fixed to the screen, for a shell that owns the document; otherwise it
   * sticks to the bottom of its shell, which may sit inside a page.
   */
  fixed: boolean;
  /**
   * Its glass keeps a `view-transition-name`, so it stays where it is while
   * the page beneath it changes.
   */
  named: boolean;
  xstyle?: stylex.StyleXStyles;
}

export function TabBar({
  items,
  label,
  renderLink,
  fixed,
  named,
  xstyle,
}: TabBarProps) {
  const capsule = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  useLens(capsule, lens, copy);
  // Toasts rise above the bar, or step beside it, while it is on screen.
  const keepClear = useToastClearance();
  const inCapsule = items.filter((item) => !item.apart);
  const apart = items.filter((item) => item.apart);

  const link = (item: NavItem, set: "capsule" | "apart", index: number) => {
    const look = stylex.props(
      s.tab,
      set === "capsule" ? s.inCapsule : [s.glass, s.apart],
      item.current && s.current,
      focus.ring,
    );
    return renderLink({
      href: item.href,
      // A held tab is never lifted out as a link to drag elsewhere, as iOS
      // lifts a held link; the lens takes the press instead.
      draggable: false,
      onClick: reselect(item),
      ...(item.current ? { "aria-current": "page" as const } : {}),
      ...look,
      // Each piece of glass is named on its own: a named element is a
      // backdrop root, so glass inside a named bar would blur nothing.
      ...(set === "apart" && named
        ? {
            style: {
              ...look.style,
              viewTransitionName: `ivy-tab-apart-${index}`,
              viewTransitionClass: "ivy-tab-bar",
            },
          }
        : {}),
      children: (
        <>
          <span aria-hidden="true" {...stylex.props(s.icon)}>
            {item.icon != null && renderIcon(item.icon, "lg")}
            {item.count != null && (
              <span {...stylex.props(s.count)}>{item.count}</span>
            )}
          </span>
          <span {...stylex.props(set === "apart" ? s.apartName : s.label)}>
            {item.label}
          </span>
          {/* The count is drawn on the icon, which assistive technology
              skips; it is read here, after the name, as the bar's badge is. */}
          {item.count != null && (
            <span {...stylex.props(visuallyHidden.text)}> {item.count}</span>
          )}
        </>
      ),
    });
  };

  return (
    <nav
      ref={keepClear}
      aria-label={label}
      {...stylex.props(s.dock, fixed ? s.fixed : s.sticky, xstyle)}
    >
      <div
        ref={capsule}
        {...(named
          ? {
              style: {
                viewTransitionName: "ivy-tab-bar",
                viewTransitionClass: "ivy-tab-bar",
              },
            }
          : {})}
        {...stylex.props(s.glass, s.capsule)}
      >
        {inCapsule.map((item, index) => (
          <span key={item.href} data-ivy-tab="" {...stylex.props(s.wrap)}>
            {link(item, "capsule", index)}
          </span>
        ))}
        <div ref={lens} aria-hidden="true" {...stylex.props(s.lens)}>
          <div ref={copy} inert {...stylex.props(s.lensTabs)}>
            {inCapsule.map((item) => (
              <span key={item.href} {...stylex.props(s.tab, s.lensTab)}>
                <span {...stylex.props(s.icon)}>
                  {item.icon != null && renderIcon(item.icon, "lg")}
                </span>
                <span {...stylex.props(s.label)}>{item.label}</span>
              </span>
            ))}
          </div>
          <span {...stylex.props(s.lensRim)} />
        </div>
      </div>
      {apart.map((item, index) => (
        <span key={item.href} {...stylex.props(s.wrap)}>
          {link(item, "apart", index)}
        </span>
      ))}
    </nav>
  );
}

/**
 * The current tab, pressed again, returns its page to the top, as a native
 * tab bar does, rather than loading the page it is already on. A current
 * tab whose address is not the page shown (a page pushed under it) still
 * navigates, so the app can return to the tab's first page.
 */
const reselect =
  (item: NavItem) =>
  (event: MouseEvent<HTMLAnchorElement>): void => {
    if (!item.current || event.defaultPrevented || event.button !== 0) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const target = new URL(item.href, window.location.href);
    if (target.href !== window.location.href) {
      return;
    }
    event.preventDefault();
    scrollToTop();
  };

/**
 * The lens iOS 26 lifts out of a tab bar. A press held a moment, or a drag
 * sideways, lifts a glass droplet out of the current tab. It follows the
 * finger on a spring, stretches with its speed and magnifies the tabs
 * beneath it in the accent; letting go springs it into the tab beneath,
 * which opens as its own click would. A tap stays an ordinary link.
 *
 * Safari cannot refract the page behind glass (a backdrop-filter with an SVG
 * filter is Chromium's alone), so the droplet holds a magnified copy of the
 * tabs rather than sampling what lies behind them. Under reduced motion it
 * moves without the spring or the stretch.
 */
function useLens(
  capsuleRef: RefObject<HTMLDivElement | null>,
  lensRef: RefObject<HTMLDivElement | null>,
  copyRef: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    const capsule = capsuleRef.current;
    const lens = lensRef.current;
    const copy = copyRef.current;
    if (!capsule || !lens || !copy) {
      return;
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const tabs = () =>
      Array.from(
        capsule.querySelectorAll<HTMLElement>(":scope > [data-ivy-tab]"),
        (wrap) => wrap.firstElementChild,
      ).filter((tab): tab is HTMLElement => tab instanceof HTMLElement);
    const centerOf = (tab: HTMLElement) => tab.offsetLeft + tab.offsetWidth / 2;
    const currentIndex = () =>
      tabs().findIndex((tab) => tab.getAttribute("aria-current") === "page");
    // Where the finger is along the capsule, in its own unscaled pixels.
    const along = (event: PointerEvent) => {
      const box = capsule.getBoundingClientRect();
      const scale = box.width > 0 ? capsule.offsetWidth / box.width : 1;
      return (event.clientX - box.left) * scale;
    };
    const nearest = (at: number) => {
      const all = tabs();
      const index = all.findIndex(
        (tab) => at < tab.offsetLeft + tab.offsetWidth,
      );
      return index === -1 ? all.length - 1 : index;
    };
    const clamp = (at: number) => {
      const all = tabs();
      const first = all[0];
      const last = all.at(-1);
      if (!first || !last) {
        return at;
      }
      return Math.max(centerOf(first), Math.min(centerOf(last), at));
    };

    // The lens's spring: where it is, how fast it moves, how far it has
    // risen out of the capsule (0 to 1), and what it moves toward.
    let x = 0;
    let vx = 0;
    let target = 0;
    let lift = 0;
    let liftV = 0;
    let lifted = false;
    let pointer: number | undefined;
    let start = 0;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let last = 0;
    let swallow: ReturnType<typeof setTimeout> | undefined;

    const draw = () => {
      const all = tabs();
      const tab = all[0]?.offsetWidth ?? 0;
      const width = capsule.clientWidth;
      const height = capsule.clientHeight;
      const inset = all[0]?.offsetTop ?? 0;
      const rest = height - 2 * inset;
      const stretch = still.matches ? 0 : Math.min(Math.abs(vx) / 1800, 0.28);
      const w = (tab + tab * 0.14 * lift) * (1 + stretch);
      const h = (rest + (height * 1.24 - rest) * lift) * (1 - stretch * 0.45);
      const left = x - w / 2;
      const top = (height - h) / 2;
      lens.style.width = `${w}px`;
      lens.style.height = `${h}px`;
      lens.style.transform = `translate(${left}px, ${top}px)`;
      lens.style.opacity = String(Math.min(1, lift * 1.8));
      copy.style.width = `${width}px`;
      copy.style.height = `${height}px`;
      copy.style.padding = `${inset}px`;
      copy.style.transformOrigin = `${x}px ${height / 2}px`;
      copy.style.transform = `translate(${-left}px, ${-top}px) scale(${1 + 0.2 * lift})`;
      capsule.style.transform =
        lift > 0.001 ? `scale(${1 + 0.045 * lift})` : "";
      // While the lens is up, only what is under it takes the accent.
      const current = all[currentIndex()];
      if (current) {
        current.style.backgroundColor = lift > 0.05 ? "transparent" : "";
      }
      if (current) {
        current.style.color = lift > 0.05 ? color.textMuted : "";
      }
    };
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const goal = lifted ? 1 : 0;
      if (still.matches) {
        x = target;
        vx = 0;
        lift = goal;
        liftV = 0;
      } else {
        vx += (700 * (target - x) - 48 * vx) * dt;
        x += vx * dt;
        liftV += (260 * (goal - lift) - 22 * liftV) * dt;
        lift += liftV * dt;
      }
      const settled =
        Math.abs(target - x) < 0.3 &&
        Math.abs(vx) < 5 &&
        Math.abs(goal - lift) < 0.002 &&
        Math.abs(liftV) < 0.01;
      if (settled) {
        x = target;
        lift = goal;
      }
      draw();
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const run = () => {
      if (frame) {
        return;
      }
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const raise = (event: PointerEvent) => {
      if (lifted) {
        return;
      }
      lifted = true;
      try {
        capsule.setPointerCapture(event.pointerId);
      } catch {
        // The pointer is already gone; the drag goes on without capture.
      }
      // The lens rises out of the current tab's pill.
      if (lift < 0.01) {
        const current = tabs()[currentIndex()];
        x = current ? centerOf(current) : clamp(along(event));
        vx = 0;
      }
      target = clamp(along(event));
      run();
    };
    const settle = (index: number) => {
      lifted = false;
      const tab = tabs()[index];
      target = tab ? centerOf(tab) : x;
      run();
    };
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button > 0) {
        return;
      }
      if (event.pointerType === "mouse") {
        return;
      }
      pointer = event.pointerId;
      start = event.clientX;
      clearTimeout(hold);
      hold = setTimeout(() => raise(event), 160);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointer) {
        return;
      }
      if (!lifted && Math.abs(event.clientX - start) > 6) {
        clearTimeout(hold);
        raise(event);
      }
      if (!lifted) {
        return;
      }
      target = clamp(along(event));
      run();
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointer) {
        return;
      }
      pointer = undefined;
      clearTimeout(hold);
      if (!lifted) {
        return;
      }
      const index = nearest(along(event));
      settle(index);
      // The click the release itself makes is swallowed; the tab beneath
      // opens as its own click would, unless it is the one already open.
      clearTimeout(swallow);
      swallow = setTimeout(() => {
        swallow = undefined;
      }, 400);
      if (index !== currentIndex()) {
        tabs()[index]?.click();
      }
    };
    const cancel = (event: PointerEvent) => {
      if (event.pointerId !== pointer) {
        return;
      }
      pointer = undefined;
      clearTimeout(hold);
      if (lifted) {
        settle(currentIndex());
      }
    };
    const click = (event: globalThis.MouseEvent) => {
      if (swallow !== undefined && event.isTrusted) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    // iOS lifts a held link out to drag elsewhere, which cancels the press,
    // and offers its own menu for it; the lens keeps the press.
    const hush = (event: Event) => event.preventDefault();
    capsule.addEventListener("pointerdown", down);
    capsule.addEventListener("pointermove", move);
    capsule.addEventListener("pointerup", up);
    capsule.addEventListener("pointercancel", cancel);
    capsule.addEventListener("click", click, true);
    capsule.addEventListener("contextmenu", hush);
    capsule.addEventListener("dragstart", hush);
    return () => {
      clearTimeout(hold);
      clearTimeout(swallow);
      cancelAnimationFrame(frame);
      capsule.removeEventListener("pointerdown", down);
      capsule.removeEventListener("pointermove", move);
      capsule.removeEventListener("pointerup", up);
      capsule.removeEventListener("pointercancel", cancel);
      capsule.removeEventListener("click", click, true);
      capsule.removeEventListener("contextmenu", hush);
      capsule.removeEventListener("dragstart", hush);
    };
  }, [capsuleRef, lensRef, copyRef]);
}

// Glass: the canvas's raised surface, mostly clear, over a blur of what lies
// behind; a hairline edge; a bright rim along the top and a faint sheen down
// it, as light catches iOS's glass. Without backdrop-filter it is solid.
const glassFill = `color-mix(in oklch, ${color.surfaceRaised} 62%, transparent)`;
const glassEdge = `color-mix(in oklch, ${color.textPrimary} 12%, transparent)`;
// oxlint-disable-next-line ivy/color-literal -- white specular highlights on the glass, the same in both themes
const glassShadow = `${shadow.overlay}, inset 0 1px 0 oklch(1 0 0 / 0.28), inset 0 -1px 0 oklch(1 0 0 / 0.06)`;
const glassSheen =
  // oxlint-disable-next-line ivy/color-literal -- white specular highlights on the glass, the same in both themes
  "linear-gradient(180deg, oklch(1 0 0 / 0.12), oklch(1 0 0 / 0.02) 45%, oklch(1 0 0 / 0.05))";
const mix = (token: string, share: number) =>
  `color-mix(in oklch, ${token} ${share}%, transparent)`;

const s = stylex.create({
  // The bar runs the screen's width, clear of its rounded corners and the
  // home indicator; only the glass takes touches, so the page between the
  // capsule and the button stays tappable.
  dock: {
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    paddingInlineStart: "max(16px, env(safe-area-inset-left))",
    paddingInlineEnd: "max(16px, env(safe-area-inset-right))",
    paddingBottom: "max(12px, calc(env(safe-area-inset-bottom) - 4px))",
    boxSizing: "border-box",
    pointerEvents: "none",
  },
  fixed: { position: "fixed", insetInline: 0, bottom: 0 },
  sticky: { position: "sticky", bottom: 0, marginTop: 12 },
  glass: {
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: glassEdge,
    backgroundColor: {
      default: color.surfaceRaised,
      "@supports (backdrop-filter: blur(1px))": glassFill,
    },
    backgroundImage: glassSheen,
    backdropFilter: "blur(24px) saturate(180%)",
    WebkitBackdropFilter: "blur(24px) saturate(180%)",
    boxShadow: glassShadow,
    pointerEvents: "auto",
  },
  capsule: {
    position: "relative",
    flexGrow: 1,
    minWidth: 0,
    display: "grid",
    gridAutoFlow: "column",
    gridAutoColumns: "minmax(0, 1fr)",
    height: 62,
    padding: 5,
    boxSizing: "border-box",
    borderRadius: radius.pill,
    transformOrigin: "50% 100%",
    // The finger drags the lens, never the page, and a held press opens no
    // link preview or selection.
    touchAction: "none",
    userSelect: "none",
    WebkitTouchCallout: "none",
  },
  wrap: { display: "contents" },
  // Each tab fills its column, a target well past 44px, with one highlight
  // over its icon and label together.
  tab: {
    position: "relative",
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderRadius: radius.pill,
    color: color.textMuted,
    textDecoration: "none",
    WebkitTapHighlightColor: "transparent",
    WebkitTouchCallout: "none",
    WebkitUserDrag: "none",
    touchAction: "manipulation",
    userSelect: "none",
    transitionProperty: "background-color, color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  inCapsule: {
    height: "100%",
    paddingInline: 4,
    backgroundColor: {
      default: "transparent",
      ":active": mix(color.textPrimary, 6),
    },
  },
  // The current tab keeps the accent on the accent's own surface, which
  // holds its contrast over whatever the glass shows.
  current: {
    color: color.accentText,
    backgroundColor: {
      default: color.accentSubtle,
      ":active": color.accentSubtle,
    },
  },
  apart: {
    flexShrink: 0,
    width: 62,
    height: 62,
    boxSizing: "border-box",
    color: color.textPrimary,
  },
  icon: { position: "relative", display: "grid", placeItems: "center" },
  count: {
    position: "absolute",
    top: -5,
    insetInlineStart: 13,
    minWidth: 16,
    height: 16,
    paddingInline: 4,
    boxSizing: "border-box",
    borderRadius: radius.pill,
    backgroundColor: color.accentSolid,
    color: color.accentOnSolid,
    fontSize: 10,
    lineHeight: "16px",
    fontWeight: 600,
    textAlign: "center",
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  },
  label: {
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: 12,
    lineHeight: "14px",
    fontWeight: 500,
  },
  // The button set apart says its name only to assistive technology.
  apartName: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
  // The droplet a held press lifts out of the capsule. `useLens` sizes and
  // moves it.
  lens: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 1,
    overflow: "hidden",
    borderRadius: radius.pill,
    opacity: 0,
    pointerEvents: "none",
    backgroundColor: mix(color.surfaceRaised, 95),
    // oxlint-disable-next-line ivy/color-literal -- a white specular highlight on the glass, the same in both themes
    boxShadow: `inset 0 1.5px 1px oklch(1 0 0 / 0.55), inset 0 -2px 4px ${mix(color.textPrimary, 14)}, inset 0 0 14px ${mix(color.textPrimary, 10)}, ${shadow.overlay}`,
  },
  lensTabs: {
    position: "absolute",
    top: 0,
    left: 0,
    display: "grid",
    gridAutoFlow: "column",
    gridAutoColumns: "minmax(0, 1fr)",
    boxSizing: "border-box",
  },
  // Every tab under the lens takes the accent.
  lensTab: { color: color.accentText },
  // The droplet's rim catches the light in faint color, as iOS's does.
  lensRim: {
    position: "absolute",
    inset: 0,
    borderRadius: "inherit",
    padding: 1.5,
    backgroundImage: `conic-gradient(from 210deg, ${mix(color.infoText, 70)}, ${mix(color.textPrimary, 15)} 12%, ${mix(color.accentText, 55)} 25%, ${mix(color.textPrimary, 15)} 40%, ${mix(color.successText, 50)} 55%, ${mix(color.textPrimary, 15)} 70%, ${mix(color.infoText, 70)})`,
    // oxlint-disable-next-line ivy/color-literal -- mask layers take an opaque color, not a token
    maskImage: "linear-gradient(#000 0 0), linear-gradient(#000 0 0)",
    maskClip: "content-box, border-box",
    maskComposite: "exclude",
    WebkitMaskComposite: "xor",
  },
});
