import { Avatar, Link, PreviewCard } from "@dxnter/ui";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// PreviewCard's examples live here, not in its page: they lay out the card's
// content with StyleX, which compiles TypeScript modules and not MDX.

/** A person's card: their picture, name, role and a line of detail. */
export function PersonCard() {
  return (
    <div {...stylex.props(s.person)}>
      <Avatar name="Theo Park" size="lg" decorative />
      <div {...stylex.props(s.text)}>
        <span {...stylex.props(s.name)}>Theo Park</span>
        <span {...stylex.props(s.role)}>Field lead, Northwind</span>
        <span {...stylex.props(s.detail)}>
          Runs the spring planting and the seed orders for the east beds.
        </span>
      </div>
    </div>
  );
}

/** A sentence with a person's name that previews them. */
export function Person() {
  return (
    <p {...stylex.props(s.sentence)}>
      The seed order is with{" "}
      <PreviewCard trigger={<Link href="/people/theo-park">Theo Park</Link>}>
        <PersonCard />
      </PreviewCard>{" "}
      until Friday.
    </p>
  );
}

const s = stylex.create({
  sentence: { margin: 0 },
  person: {
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    width: 260,
    maxWidth: "100%",
  },
  text: { display: "flex", flexDirection: "column", gap: 2, minWidth: 0 },
  name: { fontWeight: 600 },
  role: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  detail: {
    marginTop: 4,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
});
