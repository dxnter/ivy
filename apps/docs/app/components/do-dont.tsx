import { Icon, LinkProvider } from "@dxnter/ui";
import { iconCheck, iconX } from "@dxnter/ui/icons";
import { color, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

const stayOnPage = () => {};

/** A pair of examples, the right way and the wrong, side by side. */
export function DoDont({ children }: { children: ReactNode }) {
  return <div {...stylex.props(s.pair)}>{children}</div>;
}

function Verdict({
  kind,
  caption,
  children,
}: {
  kind: "do" | "dont";
  caption: string;
  children: ReactNode;
}) {
  const good = kind === "do";
  return (
    <figure {...stylex.props(s.figure)}>
      <div {...stylex.props(s.stage, good ? s.doStage : s.dontStage)}>
        <LinkProvider navigate={stayOnPage}>
          <div {...stylex.props(s.content)}>{children}</div>
        </LinkProvider>
      </div>
      <figcaption {...stylex.props(s.caption)}>
        <span {...stylex.props(s.label, good ? s.doLabel : s.dontLabel)}>
          <Icon icon={good ? iconCheck : iconX} size="sm" />
          {good ? "Do" : "Don’t"}
        </span>
        <span>{caption}</span>
      </figcaption>
    </figure>
  );
}

/** The right way, with a caption that says why. */
export function Do(props: { caption: string; children: ReactNode }) {
  return <Verdict kind="do" {...props} />;
}

/** The wrong way, with a caption that says what to do instead. */
export function Dont(props: { caption: string; children: ReactNode }) {
  return <Verdict kind="dont" {...props} />;
}

const s = stylex.create({
  pair: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 720px)": "minmax(0, 1fr)",
    },
    gap: space[4],
    marginBlock: space[4],
  },
  figure: {
    display: "flex",
    flexDirection: "column",
    gap: space[2],
    margin: 0,
    minWidth: 0,
  },
  stage: {
    display: "flex",
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 140,
    padding: space[6],
    // A wide control scrolls in its own stage rather than widening the page.
    overflowX: "auto",
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderTopWidth: 3,
    color: color.textPrimary,
    backgroundColor: color.surfaceCanvas,
  },
  doStage: {
    borderColor: color.strokeSubtle,
    borderTopColor: color.successSolid,
  },
  dontStage: {
    borderColor: color.strokeSubtle,
    borderTopColor: color.dangerSolid,
  },
  content: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    // Safe, so a control wider than the stage starts at its edge and scrolls.
    justifyContent: "safe center",
    gap: space[3],
    width: "100%",
  },
  caption: {
    display: "flex",
    flexDirection: "column",
    gap: space[1],
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  label: {
    display: "inline-flex",
    alignItems: "center",
    gap: space[1],
    fontWeight: 600,
  },
  doLabel: { color: color.successText },
  dontLabel: { color: color.dangerText },
});
