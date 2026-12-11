import { Segment, SegmentedControl, ThemeScope } from "@dxnter/ui";
import { iconMoon, iconSun } from "@dxnter/ui/icons";
import { color, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ReactNode } from "react";

/**
 * A live example: the components themselves, rendered on the page. It takes
 * the page's theme until the reader picks one for this example alone.
 */
export function Example({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  return (
    <figure {...stylex.props(s.frame)}>
      <figcaption {...stylex.props(s.bar)}>
        <span>Preview</span>
        <SegmentedControl
          label="Example theme"
          size="sm"
          value={theme ?? ""}
          onValueChange={(value) => {
            if (value === "light" || value === "dark") {
              setTheme(value);
            }
          }}
        >
          <Segment value="light" icon={iconSun} aria-label="Light" />
          <Segment value="dark" icon={iconMoon} aria-label="Dark" />
        </SegmentedControl>
      </figcaption>
      <ThemeScope {...(theme === null ? {} : { theme })} xstyle={s.stage}>
        {children}
      </ThemeScope>
    </figure>
  );
}

const s = stylex.create({
  frame: {
    marginBlock: space[4],
    marginInline: 0,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBlock: space[2],
    paddingInline: space[3],
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    fontSize: text.smallSize,
    color: color.textMuted,
    backgroundColor: color.surfaceRaised,
  },
  stage: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
    minHeight: 160,
    padding: space[8],
    backgroundColor: color.surfaceCanvas,
  },
});
