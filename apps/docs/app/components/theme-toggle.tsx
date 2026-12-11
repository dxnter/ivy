import { Segment, SegmentedControl } from "@dxnter/ui";
import { iconMonitor, iconMoon, iconSun } from "@dxnter/ui/icons";
import { useSyncExternalStore } from "react";

import {
  chooseTheme,
  isThemeChoice,
  readTheme,
  subscribeTheme,
} from "../lib/theme.ts";

/** The site's theme: the system's, or light or dark kept for next time. */
export function ThemeToggle() {
  // A prerendered page cannot know the reader's choice, so it shows System
  // until the page hydrates.
  const choice = useSyncExternalStore(
    subscribeTheme,
    readTheme,
    () => "system",
  );
  return (
    <SegmentedControl
      label="Theme"
      size="sm"
      value={choice}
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
  );
}
