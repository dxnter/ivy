"use client";

import * as stylex from "@stylexjs/stylex";
import { createContext, useContext, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

const PortalContainerContext = createContext<HTMLElement | null>(null);

type Theme = "light" | "dark";

const ScopeThemeContext = createContext<Theme | undefined>(undefined);

/**
 * Where Ivy's popups render: the nearest `PortalContainer` or `ThemeScope`,
 * or the body.
 */
export function usePortalContainer(): HTMLElement | null {
  return useContext(PortalContainerContext);
}

/**
 * The theme the nearest ThemeScope with one sets, for what renders outside
 * the scope's element and should look as if it were inside, such as a
 * StackPage. Undefined outside any.
 */
export function useScopeTheme(): Theme | undefined {
  return useContext(ScopeThemeContext);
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
  theme?: Theme;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A region with its own theme, such as a dark sidebar in a light app. Popups
 * opened inside it, like a select's list, render inside it too, so they take
 * its theme instead of the page's. A StackPage pushed from inside it covers
 * the whole shell, and keeps the scope's theme. An app themed only on the
 * root needs none.
 */
export function ThemeScope({
  theme,
  xstyle,
  children,
  ...props
}: ThemeScopeProps) {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const outer = useScopeTheme();
  return (
    <div
      ref={setNode}
      {...(theme === undefined ? {} : { "data-theme": theme })}
      {...props}
      {...stylex.props(xstyle)}
    >
      <ScopeThemeContext value={theme ?? outer}>
        <PortalContainer container={node}>{children}</PortalContainer>
      </ScopeThemeContext>
    </div>
  );
}
