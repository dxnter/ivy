import {
  chosen,
  chosenElevation,
  elevations,
  elevationVars,
  levelUse,
  neutrals,
} from "@dxnter/foundations";
import type { ElevationName, Theme } from "@dxnter/foundations";
import { Button, Field, Select, ThemeScope } from "@dxnter/ui";
import { color, radius, shadow, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { asVars } from "../vars.ts";
import {
  Option,
  Page,
  Pair,
  keysOf,
  Picker,
  param,
  Section,
  useUrlState,
} from "../workbench.tsx";

// Every name on this page is invented.

const hue = neutrals[chosen.neutral].spec.hue;
const themes: ReadonlyArray<Theme> = ["light", "dark"];

const sorts = [
  { value: "updated", label: "Last updated" },
  { value: "created", label: "Date created" },
  { value: "name", label: "Name" },
  { value: "owner", label: "Owner" },
];

function readElevation(params: URLSearchParams) {
  return {
    elevation: param(params, "elevation", elevations, chosenElevation),
  };
}

export function ElevationPage() {
  const [state, update] = useUrlState(readElevation);
  return (
    <Page
      title="Elevation"
      lede="How far raised cards, overlays and dialogs stand off the page. Every level keeps its border, so shadow is the only thing that changes here. Light shadows take the neutral's hue; dark ones are black and stronger, and the overlay surface is lighter than the page in dark, which does much of the work there."
      pickers={
        <Picker
          label="Elevation"
          options={elevations}
          value={state.elevation}
          onChange={(elevation) => update({ elevation })}
        />
      }
    >
      <Section
        title="Specimen"
        note="The current choice in light and dark. The select at the top is live: open it to see a real overlay over the page."
      >
        <Pair>
          {themes.map((theme) => (
            <Themed key={theme} theme={theme} name={state.elevation}>
              <Scene live />
            </Themed>
          ))}
        </Pair>
      </Section>

      <Section
        title="Options"
        note="Flat leaves overlays to their border and surface; Crisp keeps shadows tight to the edge; Soft spreads them in layers; Deep lets them fall further, as desktop apps do."
      >
        {keysOf(elevations).map((name) => (
          <Option
            key={name}
            label={elevations[name].label}
            selected={state.elevation === name}
            onSelect={() => update({ elevation: name })}
          >
            {themes.map((theme) => (
              <Themed key={theme} theme={theme} name={name}>
                <Scene />
              </Themed>
            ))}
          </Option>
        ))}
      </Section>
    </Page>
  );
}

/** A theme with one elevation candidate's shadows in place of the tokens. */
function Themed({
  theme,
  name,
  children,
}: {
  theme: Theme;
  name: ElevationName;
  children: ReactNode;
}) {
  return (
    <div data-theme={theme} style={asVars(elevationVars(name, theme, hue))}>
      <ThemeScope>{children}</ThemeScope>
    </div>
  );
}

function Scene({ live = false }: { live?: boolean }) {
  return (
    <div {...stylex.props(s.scene)}>
      {live && (
        <Field label="Sort projects by" xstyle={s.live}>
          <Select items={sorts} defaultValue="updated" />
        </Field>
      )}
      <div {...stylex.props(s.levels)}>
        <figure {...stylex.props(s.level)}>
          <div {...stylex.props(s.board)}>
            <div {...stylex.props(s.card)}>Atlas migration</div>
            <div {...stylex.props(s.card, s.lifted)}>Search index</div>
            <div {...stylex.props(s.card)}>Image cache</div>
          </div>
          <figcaption {...stylex.props(s.caption)}>
            <strong {...stylex.props(s.levelName)}>Raised.</strong>{" "}
            {levelUse.raised}.
          </figcaption>
        </figure>

        <figure {...stylex.props(s.level)}>
          <div {...stylex.props(s.content)}>
            <Button variant="secondary" size="sm">
              Last updated
            </Button>
            <div {...stylex.props(s.lines)}>
              <span {...stylex.props(s.line)}>Weekly digest</span>
              <span {...stylex.props(s.line)}>Billing export</span>
              <span {...stylex.props(s.line)}>Image cache</span>
              <span {...stylex.props(s.line)}>Atlas migration</span>
            </div>
            <div {...stylex.props(s.overlay)} aria-hidden="true">
              {sorts.map((sort, i) => (
                <span
                  key={sort.value}
                  {...stylex.props(s.item, i === 1 && s.itemOn)}
                >
                  {sort.label}
                </span>
              ))}
            </div>
          </div>
          <figcaption {...stylex.props(s.caption)}>
            <strong {...stylex.props(s.levelName)}>Overlay.</strong>{" "}
            {levelUse.overlay}.
          </figcaption>
        </figure>

        <figure {...stylex.props(s.level)}>
          <div {...stylex.props(s.content, s.modalStage)}>
            <div {...stylex.props(s.lines)}>
              <span {...stylex.props(s.line)}>Weekly digest</span>
              <span {...stylex.props(s.line)}>Billing export</span>
              <span {...stylex.props(s.line)}>Image cache</span>
              <span {...stylex.props(s.line)}>Atlas migration</span>
            </div>
            <div {...stylex.props(s.scrim)} />
            <div {...stylex.props(s.dialog)}>
              <strong {...stylex.props(s.dialogTitle)}>Archive project?</strong>
              <span {...stylex.props(s.dialogText)}>
                It leaves the list but keeps its history.
              </span>
              <div {...stylex.props(s.dialogActions)}>
                <Button variant="ghost" size="sm">
                  Cancel
                </Button>
                <Button variant="primary" size="sm">
                  Archive
                </Button>
              </div>
            </div>
          </div>
          <figcaption {...stylex.props(s.caption)}>
            <strong {...stylex.props(s.levelName)}>Modal.</strong>{" "}
            {levelUse.modal}.
          </figcaption>
        </figure>
      </div>
    </div>
  );
}

const s = stylex.create({
  scene: {
    display: "flex",
    flexDirection: "column",
    gap: 20,
    padding: 20,
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    minWidth: 0,
  },
  live: { maxWidth: 240 },
  levels: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 20,
  },
  level: { margin: 0, display: "flex", flexDirection: "column", gap: 10 },
  caption: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  levelName: { fontWeight: 500, color: color.textSecondary },
  board: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    height: 196,
    padding: 10,
    borderRadius: radius.card,
    backgroundColor: color.surfaceSunken,
  },
  card: {
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  lifted: {
    transform: "translateY(-2px) rotate(-1deg)",
    borderColor: color.strokeDefault,
    boxShadow: shadow.raised,
  },
  content: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
    height: 196,
    padding: 10,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceCanvas,
  },
  lines: { display: "flex", flexDirection: "column", gap: 0, width: "100%" },
  line: {
    paddingBlock: 8,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  overlay: {
    position: "absolute",
    top: 44,
    insetInlineStart: 10,
    width: 160,
    display: "flex",
    flexDirection: "column",
    padding: 4,
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    boxShadow: shadow.overlay,
  },
  item: {
    paddingBlock: 6,
    paddingInline: 8,
    borderRadius: `calc(${radius.frame} - 4px)`,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  itemOn: { backgroundColor: color.surfaceHover },
  // The scrim stands in for a whole screen, so the dialog's shadow stops at it.
  modalStage: { overflow: "hidden" },
  scrim: {
    position: "absolute",
    inset: 0,
    backgroundColor: color.scrim,
  },
  dialog: {
    position: "absolute",
    insetInline: 16,
    top: "50%",
    transform: "translateY(-50%)",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    padding: 14,
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    boxShadow: shadow.modal,
  },
  dialogTitle: { fontWeight: 600 },
  dialogText: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  dialogActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 6,
    marginTop: 8,
  },
});
