import {
  LinkProvider,
  Segment,
  SegmentedControl,
  ThemeScope,
} from "@dxnter/ui";
import { iconMoon, iconSun } from "@dxnter/ui/icons";
import { color, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ReactNode } from "react";

// Links in an example go to the invented app's pages, such as /inbox, which
// this site does not have; a click stays on the page instead.
const stayOnPage = () => {};

/**
 * A live example: the components themselves, rendered on the page. It takes
 * the page's theme until the reader picks one for this example alone.
 *
 * `row` (the default) centers controls side by side and wraps them; `stack`
 * stacks them at a form's width, as fields sit; `fill` gives one wide thing,
 * such as a table or a chart, the full width.
 */
export function Example({
  layout = "row",
  children,
}: {
  layout?: "row" | "stack" | "fill";
  children: ReactNode;
}) {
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
        <LinkProvider navigate={stayOnPage}>
          <div {...stylex.props(s[layout])}>{children}</div>
        </LinkProvider>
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
    justifyContent: "center",
    minHeight: 160,
    padding: { default: space[8], "@media (max-width: 720px)": space[4] },
    color: color.textPrimary,
    backgroundColor: color.surfaceCanvas,
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    gap: space[3],
  },
  stack: {
    display: "flex",
    flexDirection: "column",
    gap: space[4],
    width: "100%",
    maxWidth: "24rem",
  },
  fill: { width: "100%", minWidth: 0 },
});
