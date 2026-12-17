import { Segment, SegmentedControl } from "@dxnter/ui";
import { iconMonitor, iconMoon, iconSun } from "@dxnter/ui/icons";
import * as stylex from "@stylexjs/stylex";
import { useSyncExternalStore } from "react";

import {
  chooseTheme,
  isThemeChoice,
  readTheme,
  subscribeTheme,
} from "../lib/theme.ts";

// Until the page hydrates, React's markup chooses no option: a prerendered
// page cannot know the reader's choice. These rules draw the chosen look on
// the option themeScript's data-theme names, the same look the control's
// thumb draws once it takes over, so nothing slides or changes as it does.
const unhydrated = `html:not([data-theme]) [data-theme-toggle="unhydrated"] [aria-label="System"],
html[data-theme="light"] [data-theme-toggle="unhydrated"] [aria-label="Light"],
html[data-theme="dark"] [data-theme-toggle="unhydrated"] [aria-label="Dark"] {
  color: var(--ivy-text-primary);
  background-color: var(--ivy-surface-raised);
  box-shadow: var(--ivy-shadow-raised), inset 0 0 0 1px var(--ivy-stroke-subtle);
}`;

/** The site's theme: the system's, or light or dark kept for next time. */
export function ThemeToggle() {
  const choice = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  return (
    <span
      data-theme-toggle={choice === null ? "unhydrated" : "hydrated"}
      {...stylex.props(s.contents)}
    >
      <style dangerouslySetInnerHTML={{ __html: unhydrated }} />
      <SegmentedControl
        label="Theme"
        size="sm"
        // No option matches "" until the choice is known.
        value={choice ?? ""}
        onValueChange={(value) => {
          if (isThemeChoice(value)) {
            chooseTheme(value);
          }
        }}
      >
        <Segment value="system" icon={iconMonitor} aria-label="System" />
        <Segment value="light" icon={iconSun} aria-label="Light" />
        <Segment value="dark" icon={iconMoon} aria-label="Dark" />
      </SegmentedControl>
    </span>
  );
}

const s = stylex.create({ contents: { display: "contents" } });
