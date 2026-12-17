"use client";

import * as stylex from "@stylexjs/stylex";
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import type { ComponentProps, HTMLAttributes, ReactNode } from "react";

import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, font, radius, shadow, text } from "./tokens.stylex.ts";

// A surface that holds one thing: a record, a setting, a summary. Its parts
// (header, media, body, footer) share the card's padding, so their edges
// line up. A card that opens something puts a CardLink in its title: the
// link's area stretches over the whole card while buttons in the header's
// actions and the footer stay pressable on top of it (the block link of
// Inclusive Components), so the link's name is the title alone and the
// actions are not nested inside an `<a>`.

type Padding = "sm" | "md" | "lg";

interface CardContextValue {
  padding: Padding;
  horizontal: boolean;
  disabled: boolean;
  titleId: string;
  setTitled: (titled: boolean) => void;
  setLinked: (linked: boolean) => void;
  setRing: (ring: boolean) => void;
  setMedia: (media: MediaRoom | null) => void;
}

interface MediaRoom {
  width: number;
  inset: boolean;
}

const CardContext = createContext<CardContextValue | null>(null);

/** CardMedia's width on a horizontal card when it sets none. */
const mediaWidth = 112;

interface Parts {
  media: MediaRoom | null;
  titled: boolean;
}

/**
 * What a card's own children say about it before they render: a CardMedia's
 * room and whether a CardHeader names the card. Read while rendering, so a
 * page rendered on a server has them in its first frame. A part inside a
 * component of the app's own is not seen here; it tells the card once it
 * mounts.
 */
function partsAmong(
  children: ReactNode,
  found: Parts = { media: null, titled: false },
): Parts {
  Children.forEach(children, (child) => {
    // A fragment's props are its children; CardMedia's are its own.
    if (!isValidElement<Partial<CardMediaProps>>(child)) {
      return;
    }
    if (child.type === Fragment) {
      partsAmong(child.props.children, found);
    } else if (child.type === CardMedia && found.media === null) {
      const { width = mediaWidth, inset = false } = child.props;
      found.media = { width, inset };
    } else if (child.type === CardHeader) {
      found.titled = true;
    }
  });
  return found;
}

function useCard(part: string): CardContextValue {
  const card = useContext(CardContext);
  if (card === null) {
    throw new Error(`${part} must be inside a Card`);
  }
  return card;
}

export interface CardProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "className" | "style"
> {
  /**
   * The element: `article` for a record that stands on its own, `li` in a list
   * of cards, `section` for a part of a page. An article or a section is named
   * by its CardHeader's title.
   * @default "div"
   */
  as?: "div" | "article" | "section" | "li";
  /**
   * `outline` is a raised surface with an edge; `raised` lifts it with a
   * shadow; `sunken` sets it into the page, for a group inside another card.
   * @default "outline"
   */
  variant?: "outline" | "raised" | "sunken";
  /**
   * Padding of every part. sm 12, md 16, lg 24.
   * @default "md"
   */
  padding?: Padding;
  /**
   * `horizontal` puts CardMedia at the start, spanning the card's height, as a
   * list of items with thumbnails does.
   * @default "vertical"
   */
  orientation?: "vertical" | "horizontal";
  /**
   * Draws the card as chosen. It is only a look: the control that chose it,
   * a checkbox or radio inside, carries the state for assistive technology.
   */
  selected?: boolean;
  /** Dims the card and leaves its CardLink inert. */
  disabled?: boolean;
  /**
   * Squares the corners and drops the side edges while the AppShell it is
   * in is under 640px wide, or the window outside a shell, for a card that
   * runs edge to edge across a phone with no gutter. Like the shell, it
   * goes by the shell's width, so a shell in a narrow panel bleeds too.
   */
  bleed?: boolean;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

export function Card({
  as: Element = "div",
  variant = "outline",
  padding = "md",
  orientation = "vertical",
  selected = false,
  disabled = false,
  bleed = false,
  xstyle,
  children,
  ...props
}: CardProps) {
  const titleId = `${useId()}-title`;
  const [titled, setTitled] = useState(false);
  const [linked, setLinked] = useState(false);
  const [ring, setRing] = useState(false);
  const [media, setMedia] = useState<MediaRoom | null>(null);
  const horizontal = orientation === "horizontal";
  const context = useMemo<CardContextValue>(
    () => ({
      padding,
      horizontal,
      disabled,
      titleId,
      setTitled,
      setLinked,
      setRing,
      setMedia,
    }),
    [padding, horizontal, disabled, titleId],
  );
  const seen = partsAmong(children);
  const named =
    (seen.titled || titled) && (Element === "article" || Element === "section")
      ? { "aria-labelledby": titleId }
      : {};
  // A horizontal card keeps room at its start for the media, which is
  // drawn there at the card's full height.
  const shown = seen.media ?? media;
  const room =
    horizontal && shown !== null
      ? s.mediaRoom(
          shown.inset ? shown.width + pad[padding] : shown.width,
          shown.inset ? shown.width + 2 * pad[padding] : shown.width,
        )
      : null;
  return (
    <CardContext.Provider value={context}>
      <Element
        {...named}
        {...props}
        {...stylex.props(
          s.card,
          s.stack,
          paddings[padding],
          room,
          variants[variant],
          linked && !disabled && [s.linked, linkedHover[variant]],
          selected && s.selected,
          disabled && s.disabled,
          ring && s.ring,
          bleed && s.bleed,
          xstyle,
        )}
      >
        {children}
      </Element>
    </CardContext.Provider>
  );
}

export interface CardHeaderProps extends Omit<
  ComponentProps<"div">,
  "className" | "style" | "title"
> {
  /** The card's name. Put a CardLink here when the card opens something. */
  title: ReactNode;
  /**
   * The title's heading level. Keep it the same across a set of cards.
   * @default 3
   */
  level?: 2 | 3 | 4 | 5 | 6;
  /** A line under the title. */
  description?: ReactNode;
  /** Before the title: an Avatar or an IconTile. */
  leading?: ReactNode;
  /** At the end: a Badge, or buttons such as a menu. They stay pressable over a CardLink. */
  actions?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export function CardHeader({
  title,
  level = 3,
  description,
  leading,
  actions,
  xstyle,
  ...props
}: CardHeaderProps) {
  const card = useCard("CardHeader");
  const { setTitled } = card;
  useEffect(() => {
    setTitled(true);
    return () => setTitled(false);
  }, [setTitled]);
  const Heading = `h${level}` as const;
  return (
    <div {...props} {...stylex.props(partLook(card), s.header, xstyle)}>
      {leading != null && <div {...stylex.props(s.leading)}>{leading}</div>}
      <div {...stylex.props(s.heading)}>
        <Heading id={card.titleId} {...stylex.props(s.title)}>
          {title}
        </Heading>
        {description != null && (
          <p {...stylex.props(s.description)}>{description}</p>
        )}
      </div>
      {actions != null && (
        <div {...stylex.props(s.actions, s.above)}>{actions}</div>
      )}
    </div>
  );
}

export interface CardLinkProps extends Omit<
  ComponentProps<"a">,
  "className" | "style" | "href"
> {
  /** Where the card leads. Left off while the card is disabled. */
  href: string;
  /** Draws this link in place of the LinkProvider's. */
  renderLink?: RenderLink;
  children: ReactNode;
}

/**
 * The card's title as a link whose area covers the whole card. Middle click,
 * a modifier and the context menu work anywhere on the card, as on any link.
 */
export function CardLink({
  href,
  renderLink,
  children,
  onFocus,
  onBlur,
  ...props
}: CardLinkProps) {
  const card = useCard("CardLink");
  const draw = useRenderLink(renderLink);
  const { setLinked, setRing } = card;
  useEffect(() => {
    setLinked(true);
    return () => setLinked(false);
  }, [setLinked]);
  return draw({
    ...props,
    ...(card.disabled
      ? { role: "link", "aria-disabled": true }
      : { href, draggable: false }),
    // The card draws the ring, around itself, for a link only as big as
    // its title but answering across the card.
    onFocus: (event) => {
      setRing(event.currentTarget.matches(":focus-visible"));
      onFocus?.(event);
    },
    onBlur: (event) => {
      setRing(false);
      onBlur?.(event);
    },
    ...stylex.props(s.link, card.disabled && s.linkDisabled),
    children,
  });
}

export interface CardMediaProps {
  /** An Image, or any picture or artwork. It fills the frame. */
  children: ReactNode;
  /**
   * Width over height on a vertical card, such as `16 / 9`. A horizontal card's
   * media fills the card's height instead.
   * @default "16 / 9"
   */
  aspectRatio?: number | `${number} / ${number}`;
  /**
   * The media's width on a horizontal card, in pixels.
   * @default 112
   */
  width?: number;
  /**
   * Sets the media inside the card's padding with its own corners, rather
   * than running to the card's edges.
   */
  inset?: boolean;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A picture for the card. It is drawn first, at the top or the start,
 * wherever it sits among the parts, so the title can come first in reading
 * order and the picture still leads the eye.
 */
export function CardMedia({
  children,
  aspectRatio = "16 / 9",
  width = mediaWidth,
  inset = false,
  xstyle,
}: CardMediaProps) {
  const card = useCard("CardMedia");
  const { horizontal, setMedia } = card;
  // The card leaves room at its start and draws the media there.
  useEffect(() => {
    if (!horizontal) {
      return;
    }
    setMedia({ width, inset });
    return () => setMedia(null);
  }, [horizontal, setMedia, width, inset]);
  return (
    <div
      {...stylex.props(
        s.media,
        horizontal
          ? [
              s.mediaStart(width),
              inset
                ? mediaStartInset[card.padding]
                : [s.mediaStartBleed, s.mediaStartEdge],
            ]
          : [
              s.mediaTop(String(aspectRatio)),
              inset
                ? mediaTopInset[card.padding]
                : [s.mediaTopBleed, mediaTopBleed[card.padding]],
            ],
        inset && s.mediaInset,
        xstyle,
      )}
    >
      {children}
    </div>
  );
}

export interface CardBodyProps extends Omit<
  ComponentProps<"div">,
  "className" | "style"
> {
  xstyle?: stylex.StyleXStyles;
  /** The card's content, in small secondary text unless it sets its own. */
  children: ReactNode;
}

/** The card's content. A link or button in it sits under a CardLink's area; put actions in the header or footer. */
export function CardBody({ xstyle, children, ...props }: CardBodyProps) {
  const card = useCard("CardBody");
  return (
    <div {...props} {...stylex.props(partLook(card), s.body, xstyle)}>
      {children}
    </div>
  );
}

export interface CardFooterProps extends Omit<
  ComponentProps<"div">,
  "className" | "style"
> {
  /** A line above the footer. */
  divider?: boolean;
  /**
   * Where the footer's items sit. `end` lines them up as a dialog's buttons do.
   * @default "end"
   */
  justify?: "start" | "end" | "between";
  xstyle?: stylex.StyleXStyles;
  /** Buttons, or a line such as a total, in a row that wraps. */
  children: ReactNode;
}

/** Actions or a summary under the card's content. Its buttons stay pressable over a CardLink. */
export function CardFooter({
  divider = false,
  justify = "end",
  xstyle,
  children,
  ...props
}: CardFooterProps) {
  const card = useCard("CardFooter");
  return (
    <div
      {...props}
      {...stylex.props(
        partLook(card),
        s.footer,
        justifies[justify],
        divider && s.footerDivider,
        divider && footerPaddings[card.padding],
        s.above,
        xstyle,
      )}
    >
      {children}
    </div>
  );
}

const pad = { sm: 12, md: 16, lg: 24 } as const;

const narrowShell = "@container ivy-shell (max-width: 639px)";
const narrowWindow = "@media (max-width: 639px)";

const s = stylex.create({
  card: {
    // The CardLink's area is drawn against the card.
    position: "relative",
    boxSizing: "border-box",
    minWidth: 0,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    color: color.textPrimary,
    transitionProperty: "background-color, border-color, box-shadow",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  stack: { display: "flex", flexDirection: "column" },
  // Room at the start for a horizontal card's media, and at least its
  // height, so a short card still shows a square picture.
  // The parts sit centered beside the picture when they are shorter.
  mediaRoom: (start: number, height: number) => ({
    paddingInlineStart: start,
    minHeight: height,
    justifyContent: "center",
  }),
  linked: { cursor: "pointer" },
  // Two pixels of accent without moving anything: the border, and a hairline
  // inside it.
  selected: {
    borderColor: color.accentSolid,
    boxShadow: `inset 0 0 0 1px ${color.accentSolid}`,
  },
  // Set into the page, as a disabled control is, with its text a step
  // quieter but still readable: a disabled card is often one to come back
  // to, such as a closed season.
  disabled: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeSubtle,
    boxShadow: "none",
    color: color.textSecondary,
    cursor: "not-allowed",
  },
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  // Narrow by the shell's own width, as the shell decides its phone layout;
  // outside a shell the container query matches nothing, and the window's
  // width decides. Inside one the window is never the narrower.
  bleed: {
    borderRadius: {
      default: radius.card,
      [narrowWindow]: 0,
      [narrowShell]: 0,
    },
    borderInlineWidth: {
      default: null,
      [narrowWindow]: 0,
      [narrowShell]: 0,
    },
  },
  part: { minWidth: 0 },
  header: { display: "flex", alignItems: "flex-start", gap: 12 },
  leading: { flexShrink: 0, display: "flex" },
  heading: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    flexGrow: 1,
    minWidth: 0,
  },
  title: {
    margin: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    overflowWrap: "anywhere",
  },
  description: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  actions: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
    marginBlock: -4,
  },
  // Lifted over the CardLink's area so it keeps its own presses.
  above: { position: "relative", zIndex: 1 },
  body: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  footer: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  footerDivider: {
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  link: {
    color: "inherit",
    textDecorationLine: "none",
    outlineStyle: "none",
    WebkitTapHighlightColor: "transparent",
    WebkitUserDrag: "none",
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: radius.card,
    },
  },
  linkDisabled: { cursor: "not-allowed" },
  media: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: color.surfaceSunken,
    display: "grid",
    // An Image or any child fills the frame.
    gridTemplate: "100% / 100%",
  },
  // Drawn first whatever its place among the parts.
  mediaTop: (ratio: string) => ({ order: -1, aspectRatio: ratio }),
  // At the start, the card's full height, whatever the parts beside it.
  mediaStart: (width: number) => ({
    position: "absolute",
    insetInlineStart: 0,
    insetBlock: 0,
    width,
  }),
  mediaStartEdge: { insetBlock: 0 },
  // Nested inside the card's padding: the card's radius less that padding,
  // never below a control's.
  mediaInset: { borderRadius: radius.control },
  // Running to the card's edges, inside its border.
  mediaTopBleed: {
    borderTopLeftRadius: `calc(${radius.card} - 1px)`,
    borderTopRightRadius: `calc(${radius.card} - 1px)`,
  },
  mediaStartBleed: {
    borderStartStartRadius: `calc(${radius.card} - 1px)`,
    borderEndStartRadius: `calc(${radius.card} - 1px)`,
  },
});

function partLook(card: CardContextValue) {
  return [s.part, partInline[card.padding]] as const;
}

const partInline = stylex.create({
  sm: { paddingInline: pad.sm },
  md: { paddingInline: pad.md },
  lg: { paddingInline: pad.lg },
});

// A bleeding picture reaches past the card's block padding to its edge.
const mediaTopBleed = stylex.create({
  sm: { marginTop: -pad.sm },
  md: { marginTop: -pad.md },
  lg: { marginTop: -pad.lg },
});

const mediaTopInset = stylex.create({
  sm: { marginInline: pad.sm },
  md: { marginInline: pad.md },
  lg: { marginInline: pad.lg },
});

const mediaStartInset = stylex.create({
  sm: { insetInlineStart: pad.sm, insetBlock: pad.sm },
  md: { insetInlineStart: pad.md, insetBlock: pad.md },
  lg: { insetInlineStart: pad.lg, insetBlock: pad.lg },
});

// Under a card's CardLink, a tap tints the whole card at once and a mouse
// tints it on hover, from the variant's own surface.
const linkedHover = stylex.create({
  outline: {
    backgroundColor: {
      default: color.surfaceRaised,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
  },
  raised: {
    backgroundColor: {
      default: color.surfaceRaised,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
  },
  sunken: {
    backgroundColor: {
      default: color.surfaceSunken,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
  },
});

// The card pads its block ends; each part pads its own sides, so a bleeding
// media can run to the edges while text keeps its inset.
const paddings = stylex.create({
  sm: { paddingBlock: pad.sm, rowGap: 8, columnGap: 0 },
  md: { paddingBlock: pad.md, rowGap: 12, columnGap: 0 },
  lg: { paddingBlock: pad.lg, rowGap: 16, columnGap: 0 },
});

const variants = stylex.create({
  outline: {
    backgroundColor: color.surfaceRaised,
    borderColor: color.strokeDefault,
  },
  raised: {
    backgroundColor: color.surfaceRaised,
    borderColor: color.strokeSubtle,
    boxShadow: shadow.raised,
  },
  sunken: {
    backgroundColor: color.surfaceSunken,
    borderColor: "transparent",
  },
});

const footerPaddings = stylex.create({
  sm: { paddingTop: pad.sm },
  md: { paddingTop: pad.md },
  lg: { paddingTop: pad.lg },
});

const justifies = stylex.create({
  start: { justifyContent: "flex-start" },
  end: { justifyContent: "flex-end" },
  between: { justifyContent: "space-between" },
});
