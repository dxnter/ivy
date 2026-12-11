import { focusRing } from "@dxnter/ui";
import { color, font, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

/** A color token's name in `color` from `@dxnter/ui/tokens.stylex`. */
export type ColorToken = keyof typeof color;

/** `surfaceSunken` is `surface-sunken`, `dataRamp1` is `data-ramp-1`. */
const cssName = (token: ColorToken) =>
  token.replaceAll(/[A-Z]|\d+/g, (part) => `-${part.toLowerCase()}`);

/**
 * The color a token names, as its custom property. Decision 0007 keeps
 * these names stable so code outside StyleX can reach them this way.
 */
const cssVar = (token: ColorToken) => `var(--ivy-${cssName(token)})`;

/**
 * Color tokens as swatches, each with its StyleX name and its custom
 * property. `as="text"` sets a sample in the color on the canvas instead of
 * filling the swatch, for text tokens.
 */
export function Swatches({
  tokens: names,
  as = "fill",
}: {
  tokens: ReadonlyArray<ColorToken>;
  as?: "fill" | "text";
}) {
  return (
    <ul {...stylex.props(s.grid)}>
      {names.map((token) => (
        <li key={token} {...stylex.props(s.item)}>
          {as === "fill" ? (
            <span {...stylex.props(s.chip, s.fill(cssVar(token)))} />
          ) : (
            <span {...stylex.props(s.chip, s.sample, s.ink(cssVar(token)))}>
              Aa
            </span>
          )}
          <span {...stylex.props(s.names)}>
            <code {...stylex.props(s.token)}>{token}</code>
            <code {...stylex.props(s.property)}>--ivy-{cssName(token)}</code>
          </span>
        </li>
      ))}
    </ul>
  );
}

const tones = ["accent", "success", "warning", "danger", "info"] as const;
const roles = [
  "Solid",
  "SolidHover",
  "OnSolid",
  "Subtle",
  "SubtleHover",
  "Stroke",
  "Text",
] as const;

/**
 * The accent and the four statuses side by side: one row per tone, one
 * column per role, so the same role reads across every tone. On a phone the
 * table scrolls sideways, so its box takes focus, as Ivy's Table does, for a
 * keyboard to scroll it.
 */
export function ToneMatrix() {
  return (
    <div
      role="region"
      aria-label="Tones by role"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls takes focus so a keyboard can scroll it (WCAG 2.1.1)
      tabIndex={0}
      {...stylex.props(s.scroll, focusRing)}
    >
      <table {...stylex.props(s.matrix)}>
        <thead>
          <tr>
            <td />
            {roles.map((role) => (
              <th key={role} scope="col" {...stylex.props(s.head)}>
                {role.charAt(0).toLowerCase() + role.slice(1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tones.map((tone) => (
            <tr key={tone}>
              <th scope="row" {...stylex.props(s.head, s.rowHead)}>
                {tone}
              </th>
              {roles.map((role) => {
                // Only the accent has a hover for its subtle fill.
                const token: ColorToken | null =
                  role === "SubtleHover"
                    ? tone === "accent"
                      ? "accentSubtleHover"
                      : null
                    : (`${tone}${role}` as const);
                return (
                  <td key={role} {...stylex.props(s.cell)}>
                    {token !== null ? (
                      <span
                        title={`--ivy-${cssName(token)}`}
                        {...stylex.props(s.cellChip, s.fill(cssVar(token)))}
                      />
                    ) : (
                      <span {...stylex.props(s.none)}>–</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const s = stylex.create({
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(10.5rem, 1fr))",
    gap: space[4],
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  item: {
    display: "flex",
    flexDirection: "column",
    gap: space[2],
    minWidth: 0,
  },
  chip: {
    height: space[12],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  fill: (value: string) => ({ backgroundColor: value }),
  ink: (value: string) => ({ color: value }),
  sample: {
    display: "flex",
    alignItems: "center",
    paddingInline: space[3],
    backgroundColor: color.surfaceCanvas,
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
  },
  names: { display: "flex", flexDirection: "column", minWidth: 0 },
  token: {
    overflow: "hidden",
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  property: {
    overflow: "hidden",
    fontFamily: font.mono,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  scroll: { overflowX: "auto" },
  matrix: {
    width: "100%",
    minWidth: "30rem",
    borderCollapse: "separate",
    borderSpacing: space[1],
  },
  head: {
    paddingBlock: space[1],
    fontFamily: font.mono,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 400,
    color: color.textMuted,
    textAlign: "start",
  },
  rowHead: { paddingInlineEnd: space[2], color: color.textSecondary },
  cell: { padding: 0 },
  cellChip: {
    display: "block",
    height: space[8],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  none: { color: color.textDisabled, paddingInlineStart: space[2] },
});
