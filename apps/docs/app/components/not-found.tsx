import { Button, EmptyState, focusRing } from "@dxnter/ui";
import {
  iconArrowLeft,
  iconCompass,
  iconRotateCw,
  iconTriangleAlert,
} from "@dxnter/ui/icons";
import { color, font, radius, space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useSyncExternalStore } from "react";

import { ThemeToggle } from "./theme-toggle.tsx";

const noChange = () => () => undefined;

/** The address that missed. A prerendered shell cannot know it, so it reads
 * it once the page is in the browser. */
function usePathname() {
  return useSyncExternalStore(
    noChange,
    () => window.location.pathname,
    () => null,
  );
}

/**
 * What the site shows in place of a page: an address with no page, or a
 * page that failed to draw.
 */
export function RouteError({ notFound }: { notFound: boolean }) {
  const pathname = usePathname();
  const back = (
    <Button icon={iconArrowLeft} onClick={() => window.history.back()}>
      Go back
    </Button>
  );
  const home = (
    <Button variant="primary" href="/">
      Go to the introduction
    </Button>
  );
  const address =
    pathname === null ? (
      "this address"
    ) : (
      <code {...stylex.props(s.address)}>{pathname}</code>
    );
  return (
    <div {...stylex.props(s.page, s.dotted)}>
      <title>
        {notFound ? "Page not found · Ivy" : "Could not show this page · Ivy"}
      </title>
      <header {...stylex.props(s.header)}>
        <a href="/" {...stylex.props(s.brand, focusRing)}>
          <img src="/mark.svg" alt="" width={24} height={24} />
          Ivy
        </a>
        <ThemeToggle />
      </header>
      <main {...stylex.props(s.main)}>
        {!notFound ? (
          <EmptyState
            size="lg"
            tone="danger"
            icon={iconTriangleAlert}
            titleAs="h1"
            title="Could not show this page"
            description="Something went wrong while drawing it. Reloading usually brings it back."
            actions={
              <>
                <Button
                  variant="primary"
                  icon={iconRotateCw}
                  onClick={() => window.location.reload()}
                >
                  Reload
                </Button>
                <Button href="/">Go to the introduction</Button>
              </>
            }
          />
        ) : (
          <EmptyState
            size="lg"
            icon={iconCompass}
            titleAs="h1"
            title="This page does not exist"
            description={
              <>
                Nothing lives at {address}. It may have moved, or the address
                may have a typo.
              </>
            }
            actions={
              <>
                {back}
                {home}
              </>
            }
          />
        )}
      </main>
    </div>
  );
}

const s = stylex.create({
  page: {
    display: "flex",
    flexDirection: "column",
    minHeight: "100dvh",
    backgroundColor: color.surfaceCanvas,
  },
  // A grid of dots that fades out toward the edges, behind the message.
  dotted: {
    position: "relative",
    isolation: "isolate",
    "::before": {
      content: "''",
      position: "absolute",
      inset: 0,
      zIndex: -1,
      backgroundImage: `radial-gradient(${color.strokeDefault} 1px, transparent 1.5px)`,
      backgroundSize: "20px 20px",
      backgroundPosition: "center",
      maskImage:
        "radial-gradient(ellipse 60% 55% at 50% 50%, black, transparent)",
    },
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBlock: space[4],
    paddingInline: space[5],
  },
  brand: {
    display: "inline-flex",
    alignItems: "center",
    gap: space[2],
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    color: color.textPrimary,
    textDecoration: "none",
  },
  main: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
    width: "100%",
    maxWidth: "36rem",
    marginInline: "auto",
    paddingBlockEnd: space[16],
    paddingInline: space[5],
    boxSizing: "border-box",
  },
  address: {
    fontFamily: font.mono,
    fontSize: "0.875em",
    paddingInline: space[1],
    borderRadius: radius.control,
    backgroundColor: color.surfaceSunken,
    color: color.textPrimary,
    overflowWrap: "anywhere",
  },
});
