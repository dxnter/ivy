import { Icon, focusRing, useToast } from "@dxnter/ui";
import { iconLink } from "@dxnter/ui/icons";
import { media } from "@dxnter/ui/media.stylex";
import { color, radius, space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Children, isValidElement } from "react";
import type { ComponentProps, ReactNode } from "react";

/** The text a heading reads as, for the link's name. */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  return Children.toArray(node)
    .map((child) =>
      isValidElement<{ children?: ReactNode }>(child)
        ? textOf(child.props.children)
        : typeof child === "string"
          ? child
          : "",
    )
    .join("");
}

/**
 * A section heading with a link to itself beside it, shown while the
 * pointer is over the heading or the link has focus. Following the link
 * copies the section's address and puts it in the address bar.
 */
export function Heading({
  as: Tag,
  id,
  children,
  xstyle,
  ...props
}: ComponentProps<"h2"> & {
  as: "h2" | "h3";
  xstyle: stylex.StyleXStyles;
}) {
  const toast = useToast();
  if (id === undefined) {
    return (
      <Tag {...props} {...stylex.props(xstyle)}>
        {children}
      </Tag>
    );
  }
  const copy = async () => {
    const url = new URL(`#${id}`, window.location.href).href;
    history.replaceState(history.state, "", `#${id}`);
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    try {
      await navigator.clipboard.writeText(url);
      toast.add({ title: "Link copied", tone: "success" });
    } catch {
      toast.add({
        title: "Could not copy the link",
        description: "Copy it from the address bar instead.",
        tone: "danger",
      });
    }
  };
  return (
    <Tag
      id={id}
      {...props}
      {...stylex.props(xstyle, s.heading, stylex.defaultMarker())}
    >
      {children}
      {/* oxlint-disable-next-line ivy/no-raw-element -- a heading's own anchor: a real link to the section that copies its address on click, drawn as a quiet icon rather than Link's text styles */}
      <a
        href={`#${id}`}
        aria-label={`Copy link to “${textOf(children)}”`}
        onClick={(event) => {
          event.preventDefault();
          void copy();
        }}
        {...stylex.props(s.anchor, focusRing)}
      >
        <Icon icon={iconLink} size="sm" />
      </a>
    </Tag>
  );
}

const s = stylex.create({
  heading: { scrollMarginTop: space[16] },
  anchor: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    // Where `middle` puts it with IBM Plex Sans, whose x-height is 0.516em,
    // written as a length so the heading keeps its height while the
    // fallback face, with a taller x-height, is showing.
    verticalAlign: "calc(0.258em - 12px)",
    width: 24,
    height: 24,
    marginInlineStart: space[2],
    borderRadius: radius.control,
    color: {
      default: color.textMuted,
      ":hover": { default: null, [media.hover]: color.textPrimary },
    },
    // Out of sight until the heading is hovered, and always when it has
    // focus or the device cannot hover.
    opacity: {
      default: 0,
      [stylex.when.ancestor(":hover")]: { default: null, [media.hover]: 1 },
      ":focus-visible": 1,
      [media.coarse]: 1,
    },
    transitionProperty: "opacity",
    transitionDuration: { default: "120ms", [media.reducedMotion]: "0s" },
  },
});
