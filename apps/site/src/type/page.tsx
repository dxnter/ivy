import {
  chosenTypeAndShape,
  coarsePointerVars,
  densities,
  faces,
  monos,
  radii,
  ramps,
  roles,
  roleUse,
  spacing,
  type TypeAndShape,
  typeAndShapeVars,
} from "@dxnter/foundations";
import { ThemeScope } from "@dxnter/ui";
import {
  color,
  font,
  radius,
  shadow,
  size,
  text,
} from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { Specimen } from "../specimen.tsx";
import { asVars, rootRule } from "../vars.ts";
import {
  Option,
  Page,
  Pair,
  Picker,
  param,
  Section,
  useUrlState,
} from "../workbench.tsx";

// Every name and number on this page is invented.

function readTypeAndShape(params: URLSearchParams): TypeAndShape {
  return {
    face: param(params, "face", faces, chosenTypeAndShape.face),
    mono: param(params, "mono", monos, chosenTypeAndShape.mono),
    ramp: param(params, "ramp", ramps, chosenTypeAndShape.ramp),
    density: param(params, "density", densities, chosenTypeAndShape.density),
    radius: param(params, "radius", radii, chosenTypeAndShape.radius),
  };
}

const keys = <K extends string>(options: Record<K, unknown>) =>
  Object.keys(options) as K[];

export function TypePage() {
  const [state, update] = useUrlState(readTypeAndShape);

  /** A preview of one candidate: the current choice with one value changed. */
  const preview = (patch: Partial<TypeAndShape>, children: ReactNode) => (
    <div style={asVars(typeAndShapeVars({ ...state, ...patch }))}>
      {children}
    </div>
  );

  return (
    <>
      <style>
        {`${rootRule(typeAndShapeVars(state))}@media (pointer: coarse){${rootRule(coarsePointerVars)}}`}
      </style>
      <Page
        title="Type and shape"
        lede="Candidate faces, a type ramp, control sizes and corner radii for Ivy, on the colors already chosen. Body text stays at 14/20 and spacing on a 4px base; everything else here is a choice. The whole page, this text included, follows the current pick."
        pickers={
          <>
            <Picker
              label="Face"
              options={faces}
              value={state.face}
              onChange={(face) => update({ face })}
            />
            <Picker
              label="Mono"
              options={monos}
              value={state.mono}
              onChange={(mono) => update({ mono })}
            />
            <Picker
              label="Ramp"
              options={ramps}
              value={state.ramp}
              onChange={(ramp) => update({ ramp })}
            />
            <Picker
              label="Density"
              options={densities}
              value={state.density}
              onChange={(density) => update({ density })}
            />
            <Picker
              label="Radius"
              options={radii}
              value={state.radius}
              onChange={(radius) => update({ radius })}
            />
          </>
        }
      >
        <Section
          title="Specimen"
          note="The current choice on the same invented screen, in light and dark. Dark text renders heavier, so judge the face in both."
        >
          <Pair>
            <ThemeScope theme="light">
              <Specimen title="Light" />
            </ThemeScope>
            <ThemeScope theme="dark">
              <Specimen title="Dark" />
            </ThemeScope>
          </Pair>
        </Section>

        <Section
          title="Face"
          note="One family for the whole interface, in weights 400, 500 and 600. Look at the numerals: tabular figures must line up in columns, and the proportional ones should not look loose in prose."
        >
          {keys(faces).map((face) => (
            <Option
              key={face}
              label={faces[face].label}
              selected={state.face === face}
              onSelect={() => update({ face })}
            >
              {preview({ face }, <FaceSample />)}
            </Option>
          ))}
        </Section>

        <Section
          title="Mono"
          note="For identifiers, hashes, commands and code. It sits next to the interface face, so judge it inline as well as on its own."
        >
          {keys(monos).map((mono) => (
            <Option
              key={mono}
              label={monos[mono].label}
              selected={state.mono === mono}
              onSelect={() => update({ mono })}
            >
              {preview({ mono }, <MonoSample />)}
            </Option>
          ))}
        </Section>

        <Section
          title="Ramp"
          note="Sizes and line heights by role. Body is 14/20 in all three; they differ in how far titles, page headings and headline numbers step up."
        >
          {keys(ramps).map((ramp) => (
            <Option
              key={ramp}
              label={ramps[ramp].label}
              selected={state.ramp === ramp}
              onSelect={() => update({ ramp })}
            >
              {preview({ ramp }, <RampSample ramp={ramp} />)}
            </Option>
          ))}
        </Section>

        <Section
          title="Density"
          note="Control heights for a mouse or trackpad, small to large, and the table row that goes with them. On touch screens every control reaches 44px whichever is chosen."
        >
          {keys(densities).map((density) => (
            <Option
              key={density}
              label={densities[density].label}
              selected={state.density === density}
              onSelect={() => update({ density })}
            >
              {preview({ density }, <DensitySample density={density} />)}
            </Option>
          ))}
        </Section>

        <Section
          title="Radius"
          note="Corners by role: controls, cards, and frames such as dialogs. A card inside a frame keeps the gap even by taking the frame's radius minus the padding between them. Badges are always pills."
        >
          {keys(radii).map((r) => (
            <Option
              key={r}
              label={radii[r].label}
              selected={state.radius === r}
              onSelect={() => update({ radius: r })}
            >
              {preview({ radius: r }, <RadiusSample />)}
            </Option>
          ))}
        </Section>

        <Section
          title="Space"
          note="Not a choice: a 4px base, as the notes set out. Steps are numbered by multiples of four, so space 3 is 12px."
        >
          <div {...stylex.props(s.panel, s.spaceList)}>
            {spacing.map((px) => (
              <div key={px} {...stylex.props(s.spaceRow)}>
                <span {...stylex.props(s.spaceName)}>space {px / 4}</span>
                <span {...stylex.props(s.spaceValue)}>{px}px</span>
                <span {...stylex.props(s.spaceBar, bar.width(px))} />
              </div>
            ))}
          </div>
        </Section>
      </Page>
    </>
  );
}

const amounts = ["1,111.11", "8,808.80", "24,560.07", "307.19"] as const;

function FaceSample() {
  return (
    <div {...stylex.props(s.panel, s.faceGrid)}>
      <div {...stylex.props(s.stack)}>
        <p {...stylex.props(s.heading)}>Quarterly overview</p>
        <p {...stylex.props(s.reading)}>
          Exports pause between 2 and 3 am while the archive is copied to cold
          storage. Nothing needs doing; jobs that were queued resume on their
          own and keep their place.
        </p>
        <p {...stylex.props(s.weights)}>
          <span {...stylex.props(s.w400)}>Regular 400</span>
          <span {...stylex.props(s.w500)}>Medium 500</span>
          <span {...stylex.props(s.w600)}>Semibold 600</span>
        </p>
        {/* biome-ignore lint/plugin: the glyph sample shows the ampersand itself */}
        <p {...stylex.props(s.glyphs)}>Il1 O0 rn m 5S 8B @ & ? {"{ }"}</p>
      </div>
      <table {...stylex.props(s.numerals)}>
        <thead>
          <tr>
            <th {...stylex.props(s.numHead)}>Tabular</th>
            <th {...stylex.props(s.numHead)}>Proportional</th>
          </tr>
        </thead>
        <tbody>
          {amounts.map((amount) => (
            <tr key={amount}>
              <td {...stylex.props(s.num, s.tabular)}>{amount}</td>
              <td {...stylex.props(s.num)}>{amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MonoSample() {
  return (
    <div {...stylex.props(s.panel, s.stack)}>
      <pre {...stylex.props(s.code)}>
        {[
          "job_7f3a2c  exited 0 in 1.84s",
          "sha 9e1c0b4  main  +128 −37",
          "curl -s https://example.com/api/v1/jobs?limit=25",
          "0O Il1 {}[]() => != === <= >=",
        ].join("\n")}
      </pre>
      <p>
        Run <code {...stylex.props(s.inlineCode)}>pnpm site</code> to start the
        workbench, then open job{" "}
        <code {...stylex.props(s.inlineCode)}>job_19be04</code> from the list.
      </p>
    </div>
  );
}

function RampSample({ ramp }: { ramp: keyof typeof ramps }) {
  return (
    <div {...stylex.props(s.panel, s.rampList)}>
      {roles.map((role) => {
        const [px, leading] = ramps[ramp].sizes[role];
        return (
          <div key={role} {...stylex.props(s.rampRow)}>
            <div {...stylex.props(s.rampMeta)}>
              <span {...stylex.props(s.rampRole)}>{role}</span>
              <span {...stylex.props(s.rampSize)}>
                {px}/{leading}
              </span>
            </div>
            <span {...stylex.props(s.role, roleStyle[role])}>
              {role === "display" ? "18,330" : roleUse[role]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function DensitySample({ density }: { density: keyof typeof densities }) {
  const d = densities[density];
  return (
    <div {...stylex.props(s.panel, s.stack)}>
      <div {...stylex.props(s.controls)}>
        <button type="button" {...stylex.props(s.button, s.sm)}>
          Small {d.sm}
        </button>
        <button type="button" {...stylex.props(s.button, s.md)}>
          Medium {d.md}
        </button>
        <button type="button" {...stylex.props(s.button, s.lg)}>
          Large {d.lg}
        </button>
        <input
          aria-label="Search"
          placeholder="Search jobs"
          {...stylex.props(s.input)}
        />
      </div>
      <table {...stylex.props(s.rows)}>
        <tbody>
          {["Atlas migration", "Search index", "Image cache"].map((job, i) => (
            <tr key={job}>
              <td {...stylex.props(s.rowCell)}>{job}</td>
              <td {...stylex.props(s.rowCell, s.secondary)}>
                {["Mara Quill", "Theo Brandt", "Ines Varga"][i]}
              </td>
              <td {...stylex.props(s.rowCell, s.tabular, s.end)}>
                {["1,204", "18,330", "642"][i]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <span {...stylex.props(s.caption)}>Rows are {d.row}px.</span>
    </div>
  );
}

function RadiusSample() {
  return (
    <div {...stylex.props(s.radiusRow)}>
      <div {...stylex.props(s.controls)}>
        <button type="button" {...stylex.props(s.button, s.md, s.primary)}>
          Save
        </button>
        <input
          aria-label="Name"
          placeholder="Name"
          {...stylex.props(s.input)}
        />
        <span {...stylex.props(s.badge)}>Healthy</span>
      </div>
      <div {...stylex.props(s.frame)}>
        <p {...stylex.props(s.frameTitle)}>Rename project</p>
        <div {...stylex.props(s.nested)}>
          Cards inside a frame take its radius minus the padding.
        </div>
      </div>
    </div>
  );
}

const bar = stylex.create({
  width: (px: number) => ({ width: px }),
});

const roleStyle = stylex.create({
  caption: { fontSize: text.captionSize, lineHeight: text.captionLeading },
  small: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  body: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
  reading: { fontSize: text.readingSize, lineHeight: text.readingLeading },
  title: {
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
  },
  heading: {
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
  },
  display: {
    fontSize: text.displaySize,
    lineHeight: text.displayLeading,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    fontVariantNumeric: "tabular-nums",
  },
});

const s = stylex.create({
  panel: {
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: color.surfaceCanvas,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    fontFamily: font.sans,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    minWidth: 0,
  },
  stack: { display: "flex", flexDirection: "column", gap: 12 },
  faceGrid: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr) auto",
      "@media (max-width: 700px)": "1fr",
    },
    gap: 24,
  },
  heading: {
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
  },
  reading: {
    fontSize: text.readingSize,
    lineHeight: text.readingLeading,
    maxWidth: 620,
    color: color.textSecondary,
  },
  weights: { display: "flex", flexWrap: "wrap", gap: 16 },
  w400: { fontWeight: 400 },
  w500: { fontWeight: 500 },
  w600: { fontWeight: 600 },
  glyphs: { fontSize: 20, lineHeight: "28px", color: color.textSecondary },
  numerals: { borderCollapse: "collapse", alignSelf: "start" },
  numHead: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textAlign: "end",
    paddingInline: 12,
    paddingBottom: 4,
  },
  num: { textAlign: "end", paddingInline: 12, paddingBlock: 2 },
  tabular: { fontVariantNumeric: "tabular-nums" },
  end: { textAlign: "end" },
  code: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    padding: 12,
    borderRadius: radius.control,
    backgroundColor: color.surfaceSunken,
    overflowX: "auto",
  },
  inlineCode: {
    fontFamily: font.mono,
    fontSize: "0.92em",
    paddingInline: 4,
    paddingBlock: 1,
    borderRadius: 4,
    backgroundColor: color.surfaceSunken,
  },
  rampList: { display: "flex", flexDirection: "column", gap: 10 },
  rampRow: {
    display: "grid",
    gridTemplateColumns: "120px minmax(0, 1fr)",
    alignItems: "baseline",
    gap: 16,
  },
  rampMeta: { display: "flex", gap: 8, alignItems: "baseline" },
  rampRole: {
    fontSize: text.captionSize,
    color: color.textSecondary,
    width: 56,
  },
  rampSize: {
    fontSize: text.captionSize,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  role: { minWidth: 0 },
  controls: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  button: {
    paddingInline: 12,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceRaised,
    color: color.textPrimary,
    fontWeight: 500,
    cursor: "pointer",
  },
  sm: { height: size.controlSm, paddingInline: 8, fontSize: text.smallSize },
  md: { height: size.controlMd },
  lg: { height: size.controlLg, paddingInline: 16 },
  primary: {
    backgroundColor: color.accentSolid,
    borderColor: "transparent",
    color: color.accentOnSolid,
  },
  input: {
    height: size.controlMd,
    width: 180,
    paddingInline: 10,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    font: "inherit",
    "::placeholder": { color: color.textMuted },
  },
  rows: { borderCollapse: "collapse", width: "100%", maxWidth: 520 },
  rowCell: {
    height: size.row,
    paddingInline: 12,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  secondary: { color: color.textSecondary },
  caption: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  radiusRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 24,
    fontFamily: font.sans,
  },
  badge: {
    display: "inline-flex",
    alignItems: "center",
    height: 20,
    paddingInline: 7,
    borderRadius: radius.pill,
    fontSize: text.captionSize,
    fontWeight: 500,
    backgroundColor: color.successSubtle,
    color: color.successText,
  },
  frame: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    width: 280,
    padding: 8,
    borderRadius: radius.frame,
    backgroundColor: color.surfaceOverlay,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    boxShadow: shadow.modal,
  },
  frameTitle: {
    paddingInline: 8,
    paddingTop: 4,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
  },
  nested: {
    padding: 12,
    borderRadius: `calc(${radius.frame} - 8px)`,
    backgroundColor: color.surfaceSunken,
    color: color.textSecondary,
  },
  spaceList: { display: "flex", flexDirection: "column", gap: 6 },
  spaceRow: {
    display: "grid",
    gridTemplateColumns: "72px 48px 1fr",
    alignItems: "center",
    gap: 12,
  },
  spaceName: { color: color.textSecondary },
  spaceValue: {
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  spaceBar: {
    height: 12,
    borderRadius: 2,
    backgroundColor: color.accentSubtle,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.accentStroke,
  },
});
