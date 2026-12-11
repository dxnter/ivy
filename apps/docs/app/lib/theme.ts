import { canAnimateNavigation } from "@dxnter/ui";
import { flushSync } from "react-dom";

/** Where the reader's choice of theme is kept. No entry follows the system. */
export const themeKey = "ivy-docs-theme";

export type ThemeChoice = "system" | "light" | "dark";

/**
 * Runs in the head before the page paints, so a reader who chose a theme
 * never sees the other one flash first.
 */
export const themeScript = `try{var t=localStorage.getItem(${JSON.stringify(themeKey)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export function readTheme(): ThemeChoice {
  try {
    const stored = localStorage.getItem(themeKey);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  try {
    if (choice === "system") {
      localStorage.removeItem(themeKey);
    } else {
      localStorage.setItem(themeKey, choice);
    }
  } catch {
    // Storage can be off; the choice still holds for this page.
  }
  if (choice === "system") {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = choice;
  }
}

export const isThemeChoice = (value: string): value is ThemeChoice =>
  value === "system" || value === "light" || value === "dark";

const listeners = new Set<() => void>();

/** For useSyncExternalStore: tells a reader when the choice changes. */
export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Applies a choice, keeps it, and tells every reader. The old theme fades
 * into the new one, unless the reader asks for less motion.
 */
export function chooseTheme(choice: ThemeChoice) {
  const change = () =>
    flushSync(() => {
      applyTheme(choice);
      for (const listener of listeners) {
        listener();
      }
    });
  if (canAnimateNavigation()) {
    document.startViewTransition(change);
  } else {
    change();
  }
}
