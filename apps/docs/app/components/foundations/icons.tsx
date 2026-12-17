import { Icon } from "@dxnter/ui";
import type { IconDefinition } from "@dxnter/ui";
// A second copy of the icon module, by its own address, so that the bundler
// keeps it apart from the one every page loads for the icons it draws. That
// one sits in the chunk all pages share, and a module is placed whole: were
// this the same module, iconCategories would put all of the set in front of
// every page instead of this one.
import { iconCategories } from "@dxnter/ui/icons?catalog";
import { color, font, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// Every icon in @dxnter/ui/icons, grouped as iconCategories groups them and
// labeled with its export name. iconCategories brings in the whole set, which
// a catalog wants and an app drawing a few icons does not.

/** `trash-2` is exported as `iconTrash2`. */
const exportName = (icon: IconDefinition) =>
  `icon${icon.name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("")}`;

export function IconGrid() {
  return (
    <div {...stylex.props(s.groups)}>
      {Object.entries(iconCategories).map(([category, icons]) => (
        <section key={category} aria-label={category}>
          <h3 {...stylex.props(s.heading)}>{category}</h3>
          <ul {...stylex.props(s.grid)}>
            {icons.map((icon) => (
              <li key={icon.name} {...stylex.props(s.cell)}>
                <Icon icon={icon} size="lg" />
                <code title={exportName(icon)} {...stylex.props(s.name)}>
                  {exportName(icon)}
                </code>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const s = stylex.create({
  groups: { display: "flex", flexDirection: "column", gap: space[6] },
  heading: {
    marginBlock: `0 ${space[2]}`,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 600,
    color: color.textSecondary,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(7.5rem, 1fr))",
    gap: space[2],
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  cell: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: space[2],
    minWidth: 0,
    paddingBlock: space[3],
    paddingInline: space[2],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    color: color.textPrimary,
  },
  name: {
    maxWidth: "100%",
    overflow: "hidden",
    fontFamily: font.mono,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});
