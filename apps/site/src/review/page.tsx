import { LinkProvider, useToast } from "@dxnter/ui";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useLayoutEffect } from "react";
import type { ReactNode } from "react";

import { find } from "./find.tsx";
import { flow } from "./flow.tsx";
import { foundations } from "./foundations.tsx";
import { ReviewSection } from "./frame.tsx";
import type { ReviewEntry } from "./frame.tsx";
import { media } from "./media.tsx";
import { split } from "./split.tsx";

// Every entry under review, in the order of the five groups.
const groups: ReadonlyArray<{
  title: string;
  entries: ReadonlyArray<ReviewEntry>;
}> = [
  { title: "Links, separators, cards and sections", entries: foundations },
  { title: "Images and files", entries: media },
  { title: "Steppers, next actions and pagination", entries: flow },
  { title: "Command palette and filter bar", entries: find },
  { title: "Split view and masked values", entries: split },
];

const entries = groups.flatMap((group) => group.entries);

/**
 * Every link on the page goes through the app's router, as an app's would.
 * Here the "router" only says where it would have gone, so following a link
 * never leaves the page; a modified click still opens a real new tab.
 */
function DemoRouter({ children }: { children: ReactNode }) {
  const toast = useToast();
  return (
    <LinkProvider
      navigate={(href) =>
        toast.add({ title: `Navigated to ${href}`, tone: "info" })
      }
    >
      {children}
    </LinkProvider>
  );
}

export function ReviewPage() {
  const params = new URLSearchParams(window.location.search);
  const only = entries.find((entry) => entry.id === params.get("only"));
  const theme = params.get("theme") === "dark" ? "dark" : "light";
  useLayoutEffect(() => {
    if (only !== undefined) {
      document.documentElement.dataset.theme = theme;
    }
  }, [only, theme]);
  if (only !== undefined) {
    // One entry alone, filling the frame, for the phone-width frames and
    // for screenshots.
    return (
      <DemoRouter>
        <main {...stylex.props(s.only)}>{only.render()}</main>
      </DemoRouter>
    );
  }
  return (
    <DemoRouter>
      <div {...stylex.props(s.page)}>
        <header {...stylex.props(s.header)}>
          <h1 {...stylex.props(s.h1)}>Under review</h1>
          <p {...stylex.props(s.lede)}>
            New components for <code>@dxnter/ui</code>, each in every state, in
            light and dark. Hover, press and keyboard focus are live: point at
            them, tab through and use the keys each entry lists. Every link goes
            through a demo router that shows where it would have gone.
          </p>
        </header>
        <nav aria-label="Entries" {...stylex.props(s.toc)}>
          {groups.map((group) => (
            <div key={group.title} {...stylex.props(s.tocGroup)}>
              <span {...stylex.props(s.tocTitle)}>{group.title}</span>
              <div {...stylex.props(s.tocLinks)}>
                {group.entries.map((entry) => (
                  <a
                    key={entry.id}
                    href={`#${entry.id}`}
                    {...stylex.props(s.tocLink)}
                  >
                    {entry.title}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </nav>
        {groups.map((group) => (
          <div key={group.title} {...stylex.props(s.group)}>
            {group.entries.map((entry) => (
              <ReviewSection key={entry.id} entry={entry} />
            ))}
          </div>
        ))}
      </div>
    </DemoRouter>
  );
}

const s = stylex.create({
  only: { padding: 16, minHeight: "100dvh" },
  page: {
    maxWidth: 1440,
    marginInline: "auto",
    paddingBlock: 40,
    paddingInline: { default: 32, "@media (max-width: 700px)": 16 },
    display: "flex",
    flexDirection: "column",
    gap: 40,
  },
  header: { display: "flex", flexDirection: "column", gap: 12 },
  h1: {
    fontSize: text.displaySize,
    lineHeight: text.displayLeading,
    fontWeight: 600,
  },
  lede: { maxWidth: 760, color: color.textSecondary },
  toc: {
    display: "flex",
    flexWrap: "wrap",
    gap: 24,
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: color.surfaceSunken,
  },
  tocGroup: { display: "flex", flexDirection: "column", gap: 6 },
  tocTitle: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  tocLinks: { display: "flex", flexWrap: "wrap", gap: 12 },
  tocLink: { color: color.textPrimary },
  group: { display: "flex", flexDirection: "column", gap: 64 },
});
