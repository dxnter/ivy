import {
  AppShell,
  Avatar,
  ContextMenu,
  IconButton,
  MenuItem,
  MenuSeparator,
  PullStretch,
  StackPage,
  startNavigation,
  useScrollMemory,
  useToast,
} from "@dxnter/ui";
import type { IconDefinition, NavItem } from "@dxnter/ui";
import {
  iconBell,
  iconBookmark,
  iconChevronLeft,
  iconCompass,
  iconEllipsis,
  iconEyeOff,
  iconHouse,
  iconSearch,
  iconShare,
} from "@dxnter/ui/icons";
import { media } from "@dxnter/ui/media.stylex";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { flushSync } from "react-dom";

import { isKeyOf, keysOf } from "../workbench.tsx";

// A whole phone app on Ivy, to try its touch behavior on a phone or in a
// phone-sized window: the glass tab bar and its lens, a page pushed over
// the tabs and popped back, the header artwork stretching on a pull, and a
// long press for a card's actions. Every place here is invented.

type Tab = "home" | "explore" | "saved" | "activity" | "search";

interface Place {
  id: string;
  name: string;
  region: string;
  hue: number;
  length: string;
}

const places: ReadonlyArray<Place> = [
  {
    id: "harbor",
    name: "Harbor Lights",
    region: "Coast",
    hue: 210,
    length: "4.2 km",
  },
  {
    id: "cedar",
    name: "Cedar Hollow",
    region: "Forest",
    hue: 150,
    length: "6.8 km",
  },
  {
    id: "glass",
    name: "Glass Lake",
    region: "Uplands",
    hue: 190,
    length: "3.1 km",
  },
  {
    id: "northgate",
    name: "Northgate Steps",
    region: "Old town",
    hue: 30,
    length: "1.4 km",
  },
  {
    id: "saltmarsh",
    name: "Saltmarsh Walk",
    region: "Coast",
    hue: 95,
    length: "5.5 km",
  },
  {
    id: "quarry",
    name: "Quarry Ridge",
    region: "Uplands",
    hue: 15,
    length: "9.0 km",
  },
  {
    id: "willow",
    name: "Willow Ferry",
    region: "River",
    hue: 260,
    length: "2.7 km",
  },
  {
    id: "copper",
    name: "Copper Dunes",
    region: "Coast",
    hue: 45,
    length: "7.3 km",
  },
];

const tabs: Record<Tab, { label: string; icon: IconDefinition }> = {
  home: { label: "Home", icon: iconHouse },
  explore: { label: "Explore", icon: iconCompass },
  saved: { label: "Saved", icon: iconBookmark },
  activity: { label: "Activity", icon: iconBell },
  search: { label: "Search", icon: iconSearch },
};

const read = () => {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  return {
    tab: isKeyOf(tabs, tab) ? tab : "home",
    place: params.get("place"),
  };
};
const address = (tab: Tab, place?: string) =>
  `/phone?tab=${tab}${place ? `&place=${place}` : ""}`;

// A `history.back()` under way, whose own transition draws its popstate.
let leaving = false;

/** Pops the page over the tabs, drawing the transition itself. */
function back() {
  void startNavigation(
    "pop",
    () =>
      new Promise<void>((resolve) => {
        leaving = true;
        addEventListener("popstate", () => resolve(), { once: true });
        history.back();
      }),
  );
}

export function PhonePage() {
  const [here, setHere] = useState(read);
  const toast = useToast();

  useEffect(() => {
    const popped = (event: PopStateEvent) => {
      const before = here;
      const next = read();
      if (leaving) {
        leaving = false;
        flushSync(() => setHere(next));
        return;
      }
      void startNavigation(
        before.place && !next.place ? "pop" : "push",
        () => setHere(next),
        { event },
      );
    };
    addEventListener("popstate", popped);
    return () => removeEventListener("popstate", popped);
  }, [here]);

  // Each tab opens where it was left.
  useScrollMemory(here.tab);

  const switchTab = (tab: Tab) => {
    history.replaceState(null, "", address(tab));
    setHere({ tab, place: null });
  };
  const open = (place: string) =>
    void startNavigation("push", () => {
      history.pushState(null, "", address(here.tab, place));
      setHere(read());
    });

  const nav: Array<NavItem> = keysOf(tabs).map((tab) => ({
    label: tabs[tab].label,
    href: address(tab),
    icon: tabs[tab].icon,
    current: tab === here.tab,
    ...(tab === "saved" ? { count: 3 } : {}),
    ...(tab === "search" ? { apart: true } : {}),
  }));
  const place = places.find((each) => each.id === here.place);
  const act = (what: string, name: string) =>
    toast.add({ title: `${what} ${name}` });

  return (
    <AppShell
      brand={{ mark: <WayfareMark />, name: "Wayfare" }}
      nav={nav}
      phoneNav="tabs"
      // On a phone, no bar: the mark and the account over the page's own
      // large title, scrolling away with it.
      phoneHeader="plain"
      actions={<Avatar name="Robin Vale" size="md" />}
      renderLink={({ href, onClick, children, ...props }) => (
        <a
          href={href}
          {...props}
          onClick={(event: MouseEvent<HTMLAnchorElement>) => {
            onClick?.(event);
            if (event.defaultPrevented || event.metaKey || event.ctrlKey) {
              return;
            }
            event.preventDefault();
            const tab = new URLSearchParams(href?.split("?")[1]).get("tab");
            if (isKeyOf(tabs, tab)) {
              switchTab(tab);
            }
          }}
        >
          {children}
        </a>
      )}
    >
      <TabContent tab={here.tab} onOpen={open} onAct={act} />
      {place && (
        <StackPage label={place.name}>
          <PlaceView place={place} onBack={back} onOpen={open} />
        </StackPage>
      )}
    </AppShell>
  );
}

function TabContent({
  tab,
  onOpen,
  onAct,
}: {
  tab: Tab;
  onOpen: (id: string) => void;
  onAct: (what: string, name: string) => void;
}) {
  const shown =
    tab === "saved"
      ? places.slice(2, 5)
      : tab === "explore"
        ? [...places].reverse()
        : places;
  return (
    <div {...stylex.props(s.content)}>
      <h1 {...stylex.props(s.title)}>{tabs[tab].label}</h1>
      <p {...stylex.props(s.lede)}>
        Hold a card for its actions. Tap one to open it, then swipe or tap back.
        Hold the tab bar and slide along it.
      </p>
      <div {...stylex.props(s.grid)}>
        {[...shown, ...shown].map((place, index) => (
          <PlaceCard
            // oxlint-disable-next-line react/no-array-index-key -- the list repeats to make the page long enough to scroll
            key={`${place.id}-${index}`}
            place={place}
            onOpen={onOpen}
            onAct={onAct}
          />
        ))}
      </div>
    </div>
  );
}

function PlaceCard({
  place,
  onOpen,
  onAct,
}: {
  place: Place;
  onOpen: (id: string) => void;
  onAct: (what: string, name: string) => void;
}) {
  return (
    <ContextMenu
      xstyle={s.cardBox}
      trigger={
        <IconButton
          label={`More for ${place.name}`}
          icon={iconEllipsis}
          variant="secondary"
          size="sm"
          xstyle={s.more}
        />
      }
      items={
        <>
          <MenuItem
            icon={iconBookmark}
            onClick={() => onAct("Saved", place.name)}
          >
            Save
          </MenuItem>
          <MenuItem
            icon={iconShare}
            onClick={() => onAct("Shared", place.name)}
          >
            Share
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            icon={iconEyeOff}
            tone="danger"
            onClick={() => onAct("Hid", place.name)}
          >
            Hide
          </MenuItem>
        </>
      }
    >
      <a
        href={address("home", place.id)}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey) {
            return;
          }
          event.preventDefault();
          onOpen(place.id);
        }}
        {...stylex.props(s.card)}
      >
        <span
          aria-hidden="true"
          {...stylex.props(s.art)}
          style={{ backgroundImage: artwork(place.hue) }}
        />
        <span {...stylex.props(s.cardName)}>{place.name}</span>
        <span {...stylex.props(s.cardMeta)}>
          {place.region} · {place.length}
        </span>
      </a>
    </ContextMenu>
  );
}

function PlaceView({
  place,
  onBack,
  onOpen,
}: {
  place: Place;
  onBack: () => void;
  onOpen: (id: string) => void;
}) {
  const nearby = places.filter((each) => each.id !== place.id).slice(0, 4);
  return (
    <article>
      <div {...stylex.props(s.hero)}>
        <PullStretch>
          <span
            {...stylex.props(s.heroArt)}
            style={{ backgroundImage: artwork(place.hue) }}
          />
        </PullStretch>
        <IconButton
          label="Back"
          icon={iconChevronLeft}
          variant="secondary"
          onClick={onBack}
          xstyle={s.back}
        />
      </div>
      <div {...stylex.props(s.content)}>
        <h1 {...stylex.props(s.title)}>{place.name}</h1>
        <p {...stylex.props(s.lede)}>
          {place.region} · {place.length} · Pull the page down past its top and
          the artwork stretches to fill the space.
        </p>
        {Array.from({ length: 4 }, (_, index) => (
          <p key={index} {...stylex.props(s.paragraph)}>
            The path leaves the car park by a gate and follows the water for
            most of its length, with two benches and a small shelter halfway. It
            is level and firm in all weather, and busiest on weekend mornings.
          </p>
        ))}
        <h2 {...stylex.props(s.subtitle)}>Nearby</h2>
        <div {...stylex.props(s.grid)}>
          {nearby.map((each) => (
            <button
              key={each.id}
              type="button"
              onClick={() => onOpen(each.id)}
              {...stylex.props(s.card, s.cardButton)}
            >
              <span
                aria-hidden="true"
                {...stylex.props(s.art)}
                style={{ backgroundImage: artwork(each.hue) }}
              />
              <span {...stylex.props(s.cardName)}>{each.name}</span>
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

/** An invented app's mark: a compass point on a rounded tile. */
function WayfareMark() {
  return (
    <svg width={32} height={32} viewBox="0 0 32 32" aria-hidden="true">
      {/* oxlint-disable-next-line ivy/color-literal -- an invented app's brand mark, fixture artwork, not interface color */}
      <rect width={32} height={32} rx={8} fill="oklch(0.62 0.14 200)" />
      <path d="M16 6 L20 16 L16 26 L12 16 Z" fill="white" />
      {/* oxlint-disable-next-line ivy/color-literal -- an invented app's brand mark, fixture artwork, not interface color */}
      <circle cx={16} cy={16} r={2} fill="oklch(0.62 0.14 200)" />
    </svg>
  );
}

const artwork = (hue: number) =>
  // oxlint-disable-next-line ivy/color-literal -- fixture artwork, not interface color
  `radial-gradient(120% 90% at 20% 10%, oklch(0.82 0.12 ${hue}), transparent 60%), linear-gradient(160deg, oklch(0.55 0.14 ${hue}), oklch(0.3 0.08 ${(hue + 40) % 360}))`;

const s = stylex.create({
  content: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    paddingBlock: 16,
    paddingInline: "max(16px, env(safe-area-inset-left))",
    maxWidth: 960,
    marginInline: "auto",
  },
  title: {
    fontSize: text.displaySize,
    lineHeight: text.displayLeading,
    fontWeight: 650,
  },
  subtitle: {
    marginTop: 12,
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
  },
  lede: { color: color.textSecondary },
  paragraph: {
    color: color.textSecondary,
    fontSize: text.readingSize,
    lineHeight: text.readingLeading,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
    gap: 12,
  },
  cardBox: { minWidth: 0 },
  card: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    color: color.textPrimary,
    textDecoration: "none",
    transitionProperty: "transform",
    transitionDuration: { default: "120ms", [media.reducedMotion]: "0s" },
    transform: { default: null, ":active": "scale(0.98)" },
    borderRadius: radius.card,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  cardButton: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    textAlign: "start",
    font: "inherit",
    cursor: "pointer",
  },
  art: {
    display: "block",
    aspectRatio: "4 / 3",
    borderRadius: radius.card,
  },
  cardName: { fontWeight: 600 },
  cardMeta: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  // A mouse finds the card's menu on hover, a keyboard by focus; a finger
  // holds the card instead.
  more: {
    position: "absolute",
    top: 8,
    insetInlineEnd: 8,
    opacity: {
      default: 0,
      [stylex.when.ancestor(":hover")]: { default: null, [media.hover]: 1 },
      ":focus-visible": 1,
    },
  },
  hero: {
    position: "relative",
    height: "calc(clamp(260px, 70vw, 420px) + env(safe-area-inset-top))",
  },
  heroArt: { position: "absolute", inset: 0 },
  back: {
    position: "absolute",
    top: "calc(8px + env(safe-area-inset-top))",
    insetInlineStart: "max(12px, env(safe-area-inset-left))",
    borderRadius: radius.pill,
  },
});
