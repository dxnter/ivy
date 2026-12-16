"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { writeClipboard } from "./copy-button.tsx";
import { focus } from "./focus.ts";
import {
  iconCheck,
  iconCode,
  iconCopy,
  iconFileText,
  iconTerminal,
} from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import type { IconDefinition } from "./icon.tsx";
import { Masked, usePrivacy } from "./privacy.tsx";
import { color, font, radius, space, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

export interface CodeBlockProps extends Omit<
  ComponentProps<"pre">,
  "className" | "style" | "title"
> {
  /**
   * The code: plain text, or the markup a highlighter wrote for it. Shiki
   * with `syntaxTheme` colors it from Ivy's syntax tokens.
   */
  children: ReactNode;
  /** A file name, shown in a bar above the code. */
  title?: string;
  /**
   * The code's language, such as `tsx` or `sh`. It picks the icon beside
   * the title: a terminal for shell commands, a page for data and prose,
   * brackets for code.
   */
  language?: string;
  /** @default true */
  copyable?: boolean;
  /** @default "Copy code" */
  copyLabel?: string;
  xstyle?: stylex.StyleXStyles;
}

const shells = new Set(["sh", "bash", "shell", "zsh", "console", "npm"]);
const documents = new Set([
  "json",
  "jsonc",
  "md",
  "mdx",
  "yaml",
  "yml",
  "toml",
  "txt",
  "plaintext",
]);

/** The icon for a language: a terminal, a page or brackets. */
export function languageIcon(language: string | undefined): IconDefinition {
  if (language !== undefined && shells.has(language)) {
    return iconTerminal;
  }
  return language !== undefined && documents.has(language)
    ? iconFileText
    : iconCode;
}

/**
 * A block of code on the sunken surface, in the mono face, with a button
 * that copies it. A `title` names the file in a bar above it. Highlight it
 * with Shiki and `syntaxTheme`, or pass plain text; long lines scroll.
 */
export function CodeBlock({
  children,
  title,
  language,
  copyable = true,
  copyLabel = "Copy code",
  xstyle,
  ...props
}: CodeBlockProps) {
  const { hidden } = usePrivacy();
  const [manual, setManual] = useState(false);
  const [pending, setPending] = useState(false);
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = copyable && !hidden && (
    <IconButton
      size="sm"
      variant="ghost"
      loading={pending}
      label={copied ? "Copied" : copyLabel}
      icon={copied ? iconCheck : iconCopy}
      onClick={() => {
        setPending(true);
        void writeClipboard(ref.current?.textContent ?? "").then(
          () => {
            setPending(false);
            setManual(false);
            setCopied(true);
          },
          () => {
            setPending(false);
            setManual(true);
            setCopied(false);
            const code = ref.current;
            if (code) {
              code.focus();
              window.getSelection()?.selectAllChildren(code);
            }
          },
        );
      }}
      xstyle={title === undefined && s.floating}
    />
  );
  return (
    <div {...stylex.props(s.frame, xstyle)}>
      {title !== undefined && (
        <div {...stylex.props(s.bar)}>
          <span {...stylex.props(s.title)}>
            <Icon icon={languageIcon(language)} size="sm" />
            {title}
          </span>
          {copy}
        </div>
      )}
      <pre
        ref={ref}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a long line scrolls the code sideways, and a box that scrolls takes focus so a keyboard can scroll it (WCAG 2.1.1)
        tabIndex={0}
        {...props}
        {...stylex.props(
          s.pre,
          copyable && title === undefined && s.clearCopy,
          focus.ring,
          s.ringInside,
        )}
      >
        <Masked>{children}</Masked>
      </pre>
      {copyable && !hidden && (
        <span
          role="status"
          {...stylex.props(manual ? s.manual : visuallyHidden.text)}
        >
          {manual
            ? "Could not copy. Select the code and copy it manually."
            : copied
              ? "Copied"
              : ""}
        </span>
      )}
      {title === undefined && copy}
    </div>
  );
}

const s = stylex.create({
  manual: {
    display: "block",
    padding: 12,
    color: color.dangerText,
    fontSize: text.smallSize,
  },
  frame: {
    position: "relative",
    minWidth: 0,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
    color: color.textPrimary,
    backgroundColor: color.surfaceSunken,
  },
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[2],
    minHeight: space[10],
    paddingInlineStart: space[4],
    paddingInlineEnd: space[1],
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    fontFamily: font.mono,
    fontSize: text.microSize,
    color: color.textMuted,
    backgroundColor: color.surfaceCanvas,
  },
  title: {
    display: "inline-flex",
    alignItems: "center",
    gap: space[2],
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  floating: {
    position: "absolute",
    insetBlockStart: space[2],
    insetInlineEnd: space[2],
  },
  pre: {
    margin: 0,
    paddingBlock: space[4],
    paddingInline: space[4],
    overflowX: "auto",
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    tabSize: 2,
  },
  clearCopy: { paddingInlineEnd: space[12] },
  // The frame clips what is outside it, so the ring is drawn inside.
  ringInside: { outlineOffset: -2 },
});
