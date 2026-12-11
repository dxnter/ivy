import {
  LinkProvider,
  Segment,
  SegmentedControl,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  ThemeScope,
} from "@dxnter/ui";
import {
  iconMonitor,
  iconMoon,
  iconSmartphone,
  iconSun,
} from "@dxnter/ui/icons";
import { color, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Children, isValidElement, useState } from "react";
import type { ReactNode } from "react";

import { Framed } from "./code-block.tsx";

// Links in an example go to the invented app's pages, such as /inbox, which
// this site does not have; a click stays on the page instead.
const stayOnPage = () => {};

/**
 * An example's code, which the site's Markdown plugin moves into the
 * example: the code block written after it, or the source of what it shows.
 */
export function ExampleCode({ children }: { children: ReactNode }) {
  return (
    <div {...stylex.props(s.code)}>
      <Framed value>{children}</Framed>
    </div>
  );
}

/**
 * A live example: the components themselves, rendered on the page, with
 * their code a tab away. It takes the page's theme until the reader picks
 * one for this example alone, and narrows to a phone's width on request.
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
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const parts = Children.toArray(children);
  const code = parts.find(
    (part) => isValidElement(part) && part.type === ExampleCode,
  );
  const preview = parts.filter((part) => part !== code);
  const tools = (
    <div {...stylex.props(s.tools)}>
      <SegmentedControl
        label="Example width"
        size="sm"
        value={width}
        onValueChange={(value) => {
          if (value === "desktop" || value === "phone") {
            setWidth(value);
          }
        }}
      >
        <Segment value="desktop" icon={iconMonitor} aria-label="Desktop" />
        <Segment value="phone" icon={iconSmartphone} aria-label="Phone" />
      </SegmentedControl>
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
    </div>
  );
  const stage = (
    <ThemeScope
      {...(theme === null ? {} : { theme })}
      xstyle={[s.stage, width === "phone" && s.stagePhone]}
    >
      <LinkProvider navigate={stayOnPage}>
        <div
          {...stylex.props(s.viewport, s[layout], width === "phone" && s.phone)}
        >
          {preview}
        </div>
      </LinkProvider>
    </ThemeScope>
  );
  if (code === undefined) {
    return (
      <figure {...stylex.props(s.frame)}>
        <figcaption {...stylex.props(s.bar)}>
          <span {...stylex.props(s.label)}>Preview</span>
          {tools}
        </figcaption>
        {stage}
      </figure>
    );
  }
  return (
    <figure {...stylex.props(s.frame)}>
      <Tabs variant="segmented" size="sm" defaultValue="preview">
        <div {...stylex.props(s.bar)}>
          <TabList>
            <Tab value="preview">Preview</Tab>
            <Tab value="code">Code</Tab>
          </TabList>
          {tools}
        </div>
        <TabPanel value="preview" keepMounted>
          {stage}
        </TabPanel>
        <TabPanel value="code">{code}</TabPanel>
      </Tabs>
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
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[2],
    paddingBlock: space[2],
    paddingInline: space[3],
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    fontSize: text.smallSize,
    color: color.textMuted,
    backgroundColor: color.surfaceRaised,
  },
  label: { paddingInlineStart: space[1] },
  // A whole screen's source scrolls within the tab, at about forty lines.
  code: { maxHeight: "40rem", overflowY: "auto" },
  tools: { display: "flex", gap: space[2], marginInlineStart: "auto" },
  stage: {
    display: "flex",
    justifyContent: "center",
    minHeight: 160,
    padding: { default: space[8], "@media (max-width: 720px)": space[4] },
    color: color.textPrimary,
    backgroundColor: color.surfaceCanvas,
  },
  stagePhone: {
    paddingInline: space[4],
    backgroundColor: color.surfaceSunken,
  },
  viewport: { minWidth: 0 },
  // A phone's width: 390 CSS pixels, less the stage's padding on each side.
  phone: {
    width: "100%",
    maxWidth: 358,
    padding: space[4],
    borderRadius: radius.card,
    outlineWidth: 1,
    outlineStyle: "dashed",
    outlineColor: color.strokeDefault,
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
