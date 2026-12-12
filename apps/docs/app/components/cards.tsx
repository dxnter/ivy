import { CardHeader, CardLink, Card as IvyCard } from "@dxnter/ui";
import { space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

/** Links to where a reader goes next, side by side. */
export function Cards({ children }: { children: ReactNode }) {
  return <div {...stylex.props(s.cards)}>{children}</div>;
}

export function Card({
  title,
  href,
  description,
}: {
  title: string;
  href: string;
  description: string;
}) {
  return (
    <IvyCard>
      <CardHeader
        level={2}
        title={<CardLink href={href}>{title}</CardLink>}
        description={description}
      />
    </IvyCard>
  );
}

const s = stylex.create({
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))",
    gap: space[3],
    marginBlock: space[6],
  },
});
