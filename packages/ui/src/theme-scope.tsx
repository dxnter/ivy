"use client";

import * as stylex from "@stylexjs/stylex";
import { createContext, useContext, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

const PortalContainerContext = createContext<HTMLElement | null>(null);

/**
 * Where Ivy's popups render: the nearest `PortalContainer` or `ThemeScope`,
 * or the body.
 */
export function usePortalContainer(): HTMLElement | null {
  return useContext(PortalContainerContext);
}

export interface PortalContainerProps {
  /**
   * The element popups render into. Null, as a ref is before it is set,
   * renders them in the body.
   */
  container: HTMLElement | null;
  children: ReactNode;
}

/**
 * Renders every Ivy popup opened inside it (menus, selects, popovers,
 * tooltips, dialogs and sheets) into `container` instead of the page body.
 * Wrap anything that goes fullscreen, such as a video player: a fullscreen
 * element shows only its own subtree, so a popup in the body would open
 * unseen. They still position against the screen; a dialog or sheet given
 * its own `container` covers that element instead.
 */
export function PortalContainer({ container, children }: PortalContainerProps) {
  return (
    <PortalContainerContext value={container}>
      {children}
    </PortalContainerContext>
  );
}

export interface ThemeScopeProps extends Omit<
  ComponentProps<"div">,
  "className" | "style"
> {
  /**
   * The theme for everything inside. Leave it out to keep the theme, or the
   * tokens, set on an ancestor.
   */
  theme?: "light" | "dark";
  xstyle?: stylex.StyleXStyles;
}

/**
 * A region with its own theme, such as a dark sidebar in a light app. Popups
 * opened inside it, like a select's list, render inside it too, so they take
 * its theme instead of the page's. An app themed only on the root needs none.
 */
export function ThemeScope({
  theme,
  xstyle,
  children,
  ...props
}: ThemeScopeProps) {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  return (
    <div
      ref={setNode}
      {...(theme === undefined ? {} : { "data-theme": theme })}
      {...props}
      {...stylex.props(xstyle)}
    >
      <PortalContainer container={node}>{children}</PortalContainer>
    </div>
  );
}
