import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dxnter/ui";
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
 * table scrolls sideways, and its box takes focus for a keyboard to scroll
 * it.
 */
export function ToneMatrix() {
  return (
    <Table aria-label="Tones by role" density="relaxed">
      <TableHeader>
        <TableRow>
          <TableHead xstyle={s.head}>tone</TableHead>
          {roles.map((role) => (
            <TableHead key={role} xstyle={s.head}>
              {role.charAt(0).toLowerCase() + role.slice(1)}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {tones.map((tone) => (
          <TableRow key={tone}>
            <TableHead scope="row" xstyle={[s.head, s.rowHead]}>
              {tone}
            </TableHead>
            {roles.map((role) => {
              // Only the accent has a hover for its subtle fill.
              const token: ColorToken | null =
                role === "SubtleHover"
                  ? tone === "accent"
                    ? "accentSubtleHover"
                    : null
                  : (`${tone}${role}` as const);
              return (
                <TableCell key={role}>
                  {token !== null ? (
                    <span
                      title={`--ivy-${cssName(token)}`}
                      {...stylex.props(s.cellChip, s.fill(cssVar(token)))}
                    />
                  ) : (
                    <span {...stylex.props(s.none)}>–</span>
                  )}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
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
  head: { fontFamily: font.mono, fontWeight: 400 },
  rowHead: { color: color.textSecondary },
  cellChip: {
    display: "block",
    minWidth: space[12],
    height: space[8],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  none: { color: color.textDisabled },
});
