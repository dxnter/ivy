import "./code-block.css";
import { IconButton } from "@dxnter/ui";
import { iconCheck, iconCopy } from "@dxnter/ui/icons";
import { color, font, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { createContext, useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";

/** True inside a code block, where code is not drawn as inline code. */
export const InCodeBlock = createContext(false);

type CodeBlockProps = ComponentProps<"pre"> & {
  /** The language's icon, which Fumadocs passes as markup; not drawn. */
  icon?: string;
  /** A file name, from ```tsx title="app.tsx". */
  title?: string;
};

/** A code sample highlighted at build time, with a button to copy it. */
export function CodeBlock({
  icon: _icon,
  title,
  children,
  ...props
}: CodeBlockProps) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = (
    <IconButton
      size="sm"
      variant="ghost"
      label={copied ? "Copied" : "Copy code"}
      icon={copied ? iconCheck : iconCopy}
      onClick={() => {
        void navigator.clipboard
          .writeText(ref.current?.textContent ?? "")
          .then(() => setCopied(true));
      }}
      xstyle={title === undefined && s.floating}
    />
  );
  return (
    <div {...stylex.props(s.frame)}>
      {title !== undefined && (
        <div {...stylex.props(s.bar)}>
          <span>{title}</span>
          {copy}
        </div>
      )}
      <pre ref={ref} {...props} {...stylex.props(s.pre)}>
        <InCodeBlock value>{children}</InCodeBlock>
      </pre>
      {title === undefined && copy}
    </div>
  );
}

const s = stylex.create({
  frame: {
    position: "relative",
    marginBlock: space[4],
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: color.surfaceSunken,
  },
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingInlineStart: space[4],
    paddingInlineEnd: space[1],
    paddingBlock: space[1],
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    fontFamily: font.mono,
    fontSize: text.microSize,
    color: color.textMuted,
  },
  floating: {
    position: "absolute",
    insetBlockStart: space[2],
    insetInlineEnd: space[2],
  },
  pre: {
    margin: 0,
    padding: space[4],
    paddingInlineEnd: space[12],
    overflowX: "auto",
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
});
