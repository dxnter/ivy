"use client";

import { Avatar as BaseAvatar } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { media } from "./media.stylex.ts";
import { motion, radius } from "./tokens.stylex.ts";
import { subtle } from "./tone.ts";
import type { Tone } from "./tone.ts";

// A person, or an account, at a glance: their photo, or their initials on a
// quiet tile while the photo loads, when it fails, or when there is none.
// A photo that has to load fades in over the initials; one already in the
// cache is there from the first frame, with nothing to fade.

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface AvatarProps {
  /** Whose avatar it is: the photo's alternative text, and the initials. */
  name: string;
  src?: string | null;
  /**
   * xs 20, sm 24, md 32, lg 40, xl 56, or any size in pixels. It is the width;
   * a portrait is half as tall again.
   * @default "md"
   */
  size?: AvatarSize | number;
  /**
   * Square suits an organization or a service. Portrait is a 2:3 photo of a
   * person, for a credit or a profile where the face is the subject and the
   * avatar is large.
   * @default "circle"
   */
  shape?: "circle" | "square" | "portrait";
  /**
   * The initials' tone.
   * @default "neutral"
   */
  tone?: Tone;
  /**
   * Hides the avatar from assistive technology, for one beside the name it
   * shows, so the name is not read twice.
   */
  decorative?: boolean;
  xstyle?: stylex.StyleXStyles;
}

/** Each named size's width in pixels. */
export const avatarSizes: Readonly<Record<AvatarSize, number>> = {
  xs: 20,
  sm: 24,
  md: 32,
  lg: 40,
  xl: 56,
};

/** The first letters of the first and last words: "Mara Quill" is MQ. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (first === undefined) {
    return "";
  }
  const last = words.length > 1 ? words.at(-1) : undefined;
  return firstLetter(first) + (last === undefined ? "" : firstLetter(last));
}

function firstLetter(word: string): string {
  return Array.from(word)[0]?.toUpperCase() ?? "";
}

export function Avatar({
  name,
  src,
  size = "md",
  shape = "circle",
  tone = "neutral",
  decorative = false,
  xstyle,
}: AvatarProps) {
  const px = typeof size === "number" ? size : avatarSizes[size];
  // The photo that was seen loading, so only it fades in. A cached photo
  // goes straight to loaded and never reports loading.
  const [loading, setLoading] = useState<string | null>(null);
  const fade = Boolean(src) && loading === src;
  const named = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": name };
  return (
    <BaseAvatar.Root
      {...named}
      {...stylex.props(
        s.root,
        s.size(px),
        shape === "square" && s.square(px),
        shape === "portrait" && s.portrait(px),
        subtle[tone],
        xstyle,
      )}
    >
      {src ? (
        <BaseAvatar.Image
          src={src}
          alt=""
          onLoadingStatusChange={(status) => {
            if (status === "loading") {
              setLoading(src);
            }
          }}
          className={(state) => look(fade, state.transitionStatus).className}
          style={(state) => look(fade, state.transitionStatus).style}
        />
      ) : null}
      <BaseAvatar.Fallback {...stylex.props(s.initials)}>
        {initials(name)}
      </BaseAvatar.Fallback>
    </BaseAvatar.Root>
  );
}

const look = (fade: boolean, status: string | undefined) =>
  stylex.props(
    s.image,
    fade && s.fade,
    fade && status === "starting" && s.hidden,
  );

const s = stylex.create({
  root: {
    position: "relative",
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    overflow: "hidden",
    borderRadius: radius.pill,
    borderWidth: 0,
    userSelect: "none",
    verticalAlign: "middle",
  },
  size: (px: number) => ({
    width: px,
    height: px,
    fontSize: Math.max(9, Math.round(px * 0.38)),
  }),
  // A square keeps its corners in proportion: 4px at 20, 12px at 56.
  square: (px: number) => ({ borderRadius: Math.round(px * 0.22) }),
  // A portrait's corners grow more slowly, up to a card's at 100px wide.
  portrait: (px: number) => ({
    height: Math.round(px * 1.5),
    borderRadius: Math.min(10, Math.max(4, Math.round(px * 0.1))),
  }),
  image: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  fade: {
    transitionProperty: "opacity",
    transitionDuration: { default: motion.enter, [media.reducedMotion]: "0s" },
    transitionTimingFunction: motion.ease,
  },
  hidden: { opacity: 0 },
  initials: {
    fontWeight: 600,
    lineHeight: 1,
    letterSpacing: "0.02em",
    color: "inherit",
  },
});
