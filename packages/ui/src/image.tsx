"use client";

import * as stylex from "@stylexjs/stylex";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ComponentProps, ReactNode, SyntheticEvent } from "react";

import { iconImage } from "./icon-set.ts";
import { isIconDefinition, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius as radii } from "./tokens.stylex.ts";

// A picture in a frame that holds its size before it arrives, so nothing on
// the page moves when it does. While it loads the frame shows a placeholder;
// if it fails, or there is no picture, a quiet fallback. A picture that has
// to load fades in; one already in the cache is there from the first frame.
//
// Ivy does no optimizing of its own. Serve modern formats with `sources`
// (AVIF and WebP before a JPEG), sizes with `srcSet` and `sizes`, or hand
// the drawing to a framework's image component with `renderImage`:
//
//   renderImage={(props) => <NextImage {...props} fill />}

export type ImageStatus = "loading" | "loaded" | "error";

/** Draws the `<img>`, such as a framework's image component. */
export type RenderImage = (props: ComponentProps<"img">) => ReactNode;

export interface ImageSource {
  srcSet: string;
  /** The format, such as `image/avif` or `image/webp`. */
  type?: string;
  media?: string;
  sizes?: string;
}

export interface ImageProps extends Omit<
  ComponentProps<"img">,
  | "className"
  | "style"
  | "src"
  | "alt"
  | "width"
  | "height"
  | "children"
  | "placeholder"
> {
  /** The picture. Empty or null shows the fallback at once. */
  src?: string | null;
  /**
   * What the picture shows, read in its place. An empty string marks a
   * decorative picture, which assistive technology skips.
   */
  alt: string;
  /**
   * Alternative files, the first the browser supports winning, such as
   * `[{ srcSet: "/a.avif", type: "image/avif" }]` before `src` as a JPEG.
   */
  sources?: ReadonlyArray<ImageSource>;
  /**
   * The frame's width: a number of pixels or any length.
   * @default "100%"
   */
  width?: number | string;
  /** The frame's height. Leave it out and give `aspectRatio` instead. */
  height?: number | string;
  /** Width over height, such as `16 / 9` or `2 / 3`, so the frame holds its shape. */
  aspectRatio?: number | `${number} / ${number}`;
  /**
   * How the picture fills the frame.
   * @default "cover"
   */
  fit?: "cover" | "contain" | "fill" | "none" | "scale-down";
  /**
   * The picture's position in the frame, as `object-position`.
   * @default "center"
   */
  position?: string;
  /**
   * The frame's corners.
   * @default "none"
   */
  radius?: "none" | "control" | "card" | "frame" | "pill";
  /**
   * A faint edge inside the frame, so a picture with a pale or dark border
   * does not bleed into the surface around it.
   */
  outlined?: boolean;
  /**
   * What the frame shows while the picture loads: `skeleton`, a gentle pulse;
   * `empty`, the bare frame; or a tiny version of the picture (a data URL),
   * blurred.
   * @default "skeleton"
   */
  placeholder?: "skeleton" | "empty" | (string & {});
  /**
   * What the frame shows when the picture fails or is missing: an icon from
   * the set, or any element. Defaults to a picture icon.
   */
  fallback?: IconSlot | ReactNode;
  /** Called as the picture starts loading, arrives, or fails. */
  onStatusChange?: (status: ImageStatus) => void;
  /** Draws the `<img>` in place of a plain one, given its props and ref. */
  renderImage?: RenderImage;
  xstyle?: stylex.StyleXStyles;
}

/** A picture's state, read from an `<img>` this hook is handed by ref. */
function useImageElementStatus(
  src: string | null | undefined,
  onStatusChange?: (status: ImageStatus) => void,
) {
  const has = src != null && src !== "";
  const [state, setState] = useState<{
    src: string | null | undefined;
    status: ImageStatus;
    // Seen loading after mount, so it should fade in when it arrives.
    fade: boolean;
  }>({ src, status: has ? "loading" : "error", fade: false });
  const current =
    state.src === src
      ? state
      : {
          src,
          status: has ? ("loading" as const) : ("error" as const),
          fade: false,
        };
  if (current !== state) {
    setState(current);
  }

  const report = useEffectEvent((status: ImageStatus) =>
    onStatusChange?.(status),
  );
  const last = useRef<ImageStatus | null>(null);
  useEffect(() => {
    if (last.current === current.status) {
      return;
    }
    last.current = current.status;
    report(current.status);
  }, [current.status]);

  const ref = useRef<HTMLImageElement | null>(null);
  // A picture that finished before React attached its handlers, as a cached
  // one or one loaded before hydration does, never fires `load` for us.
  useLayoutEffect(() => {
    const img = ref.current;
    if (!has) {
      return;
    }
    // Drawn later by a renderImage of its own: it will arrive after mount.
    if (img === null) {
      setState((s) => (s.src === src ? { ...s, fade: true } : s));
      return;
    }
    if (img.complete && img.naturalWidth > 0) {
      setState({ src, status: "loaded", fade: false });
      return;
    }
    setState((s) => (s.src === src ? { ...s, fade: true } : s));
    // Finished with no size: broken, or an SVG drawn without one. Decoding
    // tells them apart.
    if (img.complete && typeof img.decode === "function") {
      let live = true;
      img.decode().then(
        () => live && setState({ src, status: "loaded", fade: false }),
        () => live && setState({ src, status: "error", fade: false }),
      );
      return () => {
        live = false;
      };
    }
  }, [src, has]);

  const onLoad = useCallback(
    () => setState((s) => ({ ...s, src, status: "loaded" })),
    [src],
  );
  const onError = useCallback(
    () => setState((s) => ({ ...s, src, status: "error" })),
    [src],
  );
  return { status: current.status, fade: current.fade, ref, onLoad, onError };
}

/**
 * Whether a picture at `src` can be shown, loading it off-screen. For a
 * picture drawn some other way, such as a CSS background.
 */
export function useImageStatus(src: string | null | undefined): ImageStatus {
  const has = src != null && src !== "";
  const [state, setState] = useState<{ src: typeof src; status: ImageStatus }>({
    src,
    status: has ? "loading" : "error",
  });
  useEffect(() => {
    // Without a source the status is "error" at once (below).
    if (!has) {
      return;
    }
    let live = true;
    const img = new window.Image();
    img.onload = () => live && setState({ src, status: "loaded" });
    img.onerror = () => live && setState({ src, status: "error" });
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      // oxlint-disable-next-line react/set-state-in-effect -- a cached picture is complete at once and never fires load
      setState({ src, status: "loaded" });
    }
    return () => {
      live = false;
    };
  }, [src, has]);
  if (state.src !== src) {
    return has ? "loading" : "error";
  }
  return state.status;
}

const plainImage: RenderImage = (props) => (
  // oxlint-disable-next-line jsx-a11y/alt-text -- alt arrives in props
  <img {...props} />
);

export function Image({
  src,
  alt,
  sources,
  width = "100%",
  height,
  aspectRatio,
  fit = "cover",
  position = "center",
  radius = "none",
  outlined = false,
  placeholder = "skeleton",
  fallback,
  onStatusChange,
  renderImage = plainImage,
  loading = "lazy",
  decoding = "async",
  onLoad,
  onError,
  xstyle,
  ...props
}: ImageProps) {
  const image = useImageElementStatus(src, onStatusChange);
  const { status } = image;
  const failed = status === "error";
  const blur =
    placeholder !== "skeleton" && placeholder !== "empty" ? placeholder : null;
  const drawn =
    src != null && src !== ""
      ? renderImage({
          ...props,
          ref: image.ref,
          src,
          alt,
          loading,
          decoding,
          // While it loads it is not yet the picture; once it fails it is
          // gone, and the frame carries its name.
          ...(status === "loaded" ? {} : { "aria-hidden": true }),
          onLoad: (event: SyntheticEvent<HTMLImageElement>) => {
            image.onLoad();
            onLoad?.(event);
          },
          onError: (event: SyntheticEvent<HTMLImageElement>) => {
            image.onError();
            onError?.(event);
          },
          ...stylex.props(
            s.img,
            s.fit(fit, position),
            status !== "loaded" && s.hidden,
            // Applied as it arrives, so the fade plays then and not unseen
            // while it loads.
            status === "loaded" && image.fade && s.fade,
          ),
        })
      : null;
  return (
    <span
      data-status={status}
      // A picture that failed keeps its name on the frame, so the page
      // still says what was meant to be there.
      {...(failed && alt !== "" ? { role: "img", "aria-label": alt } : {})}
      {...stylex.props(
        s.frame,
        s.size(width, height ?? "auto"),
        aspectRatio !== undefined && s.ratio(String(aspectRatio)),
        radii_[radius],
        outlined && s.outlined,
        xstyle,
      )}
    >
      {status === "loading" && placeholder === "skeleton" && (
        <span aria-hidden="true" {...stylex.props(s.layer, s.skeleton)} />
      )}
      {status === "loading" && blur !== null && (
        <span
          aria-hidden="true"
          {...stylex.props(s.layer, s.blur(`url("${blur}")`))}
        />
      )}
      {failed && (
        <span aria-hidden="true" {...stylex.props(s.layer, s.fallback)}>
          {fallback === undefined
            ? renderIcon(iconImage, "lg")
            : isIconDefinition(fallback)
              ? renderIcon(fallback, "lg")
              : fallback}
        </span>
      )}
      {drawn !== null &&
        (sources !== undefined && sources.length > 0 ? (
          <picture {...stylex.props(s.picture)}>
            {sources.map((source) => (
              <source
                key={`${source.type ?? ""}${source.media ?? ""}${source.srcSet}`}
                srcSet={source.srcSet}
                {...(source.type === undefined ? {} : { type: source.type })}
                {...(source.media === undefined ? {} : { media: source.media })}
                {...(source.sizes === undefined ? {} : { sizes: source.sizes })}
              />
            ))}
            {drawn}
          </picture>
        ) : (
          drawn
        ))}
    </span>
  );
}

const enter = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const pulse = stylex.keyframes({
  "0%": { opacity: 1 },
  "50%": { opacity: 0.55 },
  "100%": { opacity: 1 },
});

const s = stylex.create({
  frame: {
    position: "relative",
    display: "block",
    overflow: "hidden",
    flexShrink: 0,
    maxWidth: "100%",
    backgroundColor: color.surfaceSunken,
  },
  size: (width: number | string, height: number | string) => ({
    width,
    height,
  }),
  ratio: (ratio: string) => ({ aspectRatio: ratio }),
  outlined: {
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color.textPrimary} 10%, transparent)`,
      pointerEvents: "none",
    },
  },
  picture: { display: "contents" },
  img: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    maxWidth: "none",
    display: "block",
    borderRadius: "inherit",
    // A held picture is not lifted out to drag elsewhere, as iOS would.
    WebkitUserDrag: "none",
  },
  fit: (fit: string, position: string) => ({
    objectFit: fit,
    objectPosition: position,
  }),
  hidden: { opacity: 0 },
  fade: {
    animationName: { default: enter, [media.reducedMotion]: "none" },
    animationDuration: motion.panel,
    animationTimingFunction: "ease-out",
  },
  layer: { position: "absolute", inset: 0 },
  skeleton: {
    backgroundColor: color.surfaceSelected,
    animationName: { default: pulse, [media.reducedMotion]: "none" },
    animationDuration: "1.6s",
    animationIterationCount: "infinite",
    animationTimingFunction: "ease-in-out",
  },
  blur: (url: string) => ({
    backgroundImage: url,
    backgroundSize: "cover",
    backgroundPosition: "center",
    filter: "blur(12px)",
    transform: "scale(1.1)",
  }),
  fallback: {
    display: "grid",
    placeItems: "center",
    color: color.textMuted,
  },
});

const radii_ = stylex.create({
  none: {},
  control: { borderRadius: radii.control },
  card: { borderRadius: radii.card },
  frame: { borderRadius: radii.frame },
  pill: { borderRadius: radii.pill },
});
