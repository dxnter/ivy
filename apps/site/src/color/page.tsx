import {
  brands,
  type Choice,
  chosen,
  chosenElevation,
  contrastChecks,
  type DataPaletteName,
  dataPalettes,
  dataSeries,
  divergingPairs,
  elevationVars,
  hex,
  neutralScale,
  neutrals,
  palette,
  ratio,
  type Scale,
  semanticTokens,
  statuses,
  statusNames,
  stylesheet,
  type Theme,
} from "@dxnter/foundations";
import { ThemeScope } from "@dxnter/ui";
import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { differenceCiede2000 } from "culori";
import { useMemo } from "react";
import { Specimen } from "../specimen.tsx";
import { asVars } from "../vars.ts";
import {
  Option,
  Page,
  Pair,
  Picker,
  param,
  Section,
  useUrlState,
} from "../workbench.tsx";

const themes: readonly Theme[] = ["light", "dark"];
const deltaE = differenceCiede2000();

function readChoice(params: URLSearchParams): Choice {
  return {
    neutral: param(params, "neutral", neutrals, chosen.neutral),
    brand: param(params, "brand", brands, chosen.brand),
    status: param(params, "status", statuses, chosen.status),
    data: param(params, "data", dataPalettes, chosen.data),
    diverging: param(params, "diverging", divergingPairs, chosen.diverging),
  };
}

export function ColorPage() {
  const [state, update] = useUrlState(readChoice);

  // Elevation rides along so shadows tint with the neutral being judged.
  const tokens = useMemo(() => {
    const hue = neutrals[state.neutral].spec.hue;
    return {
      light: {
        ...semanticTokens(state, "light"),
        ...elevationVars(chosenElevation, "light", hue),
      },
      dark: {
        ...semanticTokens(state, "dark"),
        ...elevationVars(chosenElevation, "dark", hue),
      },
    };
  }, [state]);

  return (
    <>
      <style>{stylesheet(tokens.light, tokens.dark)}</style>
      <Page
        title="Color"
        lede="Candidate scales for Ivy, generated in OKLCH and solved for contrast. Pick a neutral, an orange and a status set; the specimen shows the result in light and dark. Every combination passes the contrast checks at the bottom of the page."
        pickers={
          <>
            <Picker
              label="Neutral"
              options={neutrals}
              value={state.neutral}
              onChange={(neutral) => update({ neutral })}
            />
            <Picker
              label="Orange"
              options={brands}
              value={state.brand}
              onChange={(brand) => update({ brand })}
            />
            <Picker
              label="Status"
              options={statuses}
              value={state.status}
              onChange={(status) => update({ status })}
            />
            <Picker
              label="Data"
              options={dataPalettes}
              value={state.data}
              onChange={(data) => update({ data })}
            />
          </>
        }
      >
        <Section
          title="Specimen"
          note="The current choice in use. Names and numbers are invented."
        >
          <Pair>
            {themes.map((theme) => (
              <div key={theme} style={asVars(tokens[theme])}>
                <ThemeScope>
                  <Specimen title={theme === "light" ? "Light" : "Dark"} />
                </ThemeScope>
              </div>
            ))}
          </Pair>
        </Section>

        <Section
          title="Neutral"
          note="Steps 1–7 are surfaces and quiet strokes; 8 is the 3:1 control border; 10–12 are muted, secondary and primary text."
        >
          {(Object.keys(neutrals) as Choice["neutral"][]).map((name) => (
            <Option
              key={name}
              label={neutrals[name].label}
              selected={state.neutral === name}
              onSelect={() => update({ neutral: name })}
            >
              {themes.map((theme) => (
                <Swatches
                  key={theme}
                  theme={theme}
                  scale={neutralScale(neutrals[name].spec, theme)}
                />
              ))}
            </Option>
          ))}
        </Section>

        <Section
          title="Orange"
          note="Step 9 is the fill, 3 the tinted surface, 11 the text. Each option is shown as a primary button and a tinted label in both themes."
        >
          {(Object.keys(brands) as Choice["brand"][]).map((name) => (
            <Option
              key={name}
              label={brands[name].label}
              selected={state.brand === name}
              onSelect={() => update({ brand: name })}
            >
              {themes.map((theme) => {
                const choice = { ...state, brand: name };
                return (
                  <div key={theme} {...stylex.props(s.optionRow)}>
                    <Swatches
                      theme={theme}
                      scale={palette(choice, theme).brand}
                    />
                    <BrandSample tokens={semanticTokens(choice, theme)} />
                  </div>
                );
              })}
            </Option>
          ))}
        </Section>

        <Section
          title="Status"
          note="The fills of orange, warning and danger side by side, with their perceptual distance (CIEDE2000; under about 20 reads as related)."
        >
          {(Object.keys(statuses) as Choice["status"][]).map((name) => {
            const choice = { ...state, status: name };
            return (
              <Option
                key={name}
                label={statuses[name].label}
                selected={state.status === name}
                onSelect={() => update({ status: name })}
              >
                {themes.map((theme) => {
                  const t = semanticTokens(choice, theme);
                  const p = palette(choice, theme);
                  return (
                    <div key={theme} {...stylex.props(s.statusBlock)}>
                      <Separation tokens={t} theme={theme} />
                      {statusNames.map((kind) => (
                        <Swatches
                          key={kind}
                          theme={theme}
                          scale={p.status[kind]}
                          label={kind}
                        />
                      ))}
                    </div>
                  );
                })}
              </Option>
            );
          })}
        </Section>

        <Section
          title="Data"
          note="Categorical series at one lightness and chroma per theme. Brand first spends the orange on series one; brand reserved keeps it for the interface."
        >
          {(Object.keys(dataPalettes) as DataPaletteName[]).map((name) => (
            <Option
              key={name}
              label={dataPalettes[name].label}
              selected={state.data === name}
              onSelect={() => update({ data: name })}
            >
              {themes.map((theme) => (
                <div key={theme} style={asVars(tokens[theme])}>
                  <DataSample hues={dataPalettes[name].hues} theme={theme} />
                </div>
              ))}
            </Option>
          ))}
        </Section>

        <Section
          title="Contrast"
          note="Every pairing Ivy promises, for the current choice. Minimums follow WCAG 2.2."
        >
          <ContrastTable choice={state} />
        </Section>
      </Page>
    </>
  );
}

function Swatches({
  scale,
  theme,
  label,
}: {
  scale: Scale;
  theme: Theme;
  label?: string;
}) {
  return (
    <div {...stylex.props(s.swatchRow)}>
      <span {...stylex.props(s.swatchLabel)}>{label ?? theme}</span>
      <div {...stylex.props(s.swatches)}>
        {scale.map((step, i) => (
          <div
            key={step + String(i)}
            title={`${i + 1}  ${step}`}
            {...stylex.props(s.swatch, swatch.fill(step))}
          >
            <span
              {...stylex.props(
                s.swatchStep,
                swatch.ink(
                  // biome-ignore lint/plugin: the color workbench draws raw scale steps
                  i < 8 ? (scale[11] ?? "#000") : (scale[0] ?? "#fff"),
                ),
              )}
            >
              {i + 1}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BrandSample({ tokens }: { tokens: Readonly<Record<string, string>> }) {
  return (
    <div style={asVars(tokens)} {...stylex.props(s.brandSample)}>
      <span {...stylex.props(s.sampleButton)}>New project</span>
      <span {...stylex.props(s.sampleTag)}>Recommended</span>
      <span {...stylex.props(s.sampleText)}>Accent text</span>
    </div>
  );
}

function Separation({
  tokens,
  theme,
}: {
  tokens: Readonly<Record<string, string>>;
  theme: Theme;
}) {
  const orange = tokens["accent-solid"] as string;
  const pairs = [
    ["Orange", orange, null],
    [
      "Warning",
      tokens["warning-solid"] as string,
      deltaE(orange, tokens["warning-solid"] as string),
    ],
    [
      "Danger",
      tokens["danger-solid"] as string,
      deltaE(orange, tokens["danger-solid"] as string),
    ],
  ] as const;
  return (
    <div style={asVars(tokens)} {...stylex.props(s.separation)}>
      <span {...stylex.props(s.swatchLabel)}>{theme}</span>
      {pairs.map(([name, fill, distance]) => (
        <div key={name} {...stylex.props(s.chip)}>
          <span {...stylex.props(s.chipFill, swatch.fill(fill))} />
          <span>{name}</span>
          {distance !== null && (
            <span {...stylex.props(s.chipNote)}>ΔE {distance.toFixed(0)}</span>
          )}
        </div>
      ))}
    </div>
  );
}

const regions = ["North", "South", "East", "West", "Online", "Other"] as const;
const values = [82, 64, 51, 43, 37, 22] as const;

function DataSample({
  hues,
  theme,
}: {
  hues: readonly number[];
  theme: Theme;
}) {
  const { l, c } = dataSeries[theme];
  return (
    <div {...stylex.props(s.dataSample)}>
      <span {...stylex.props(s.swatchLabel)}>{theme}</span>
      <div {...stylex.props(s.bars)}>
        {hues.map((hue, i) => (
          <div key={hue} {...stylex.props(s.barRow)}>
            <span {...stylex.props(s.barLabel)}>{regions[i]}</span>
            <span
              {...stylex.props(
                s.bar,
                swatch.fill(hex(l, c, hue)),
                swatch.width(values[i] ?? 0),
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function ContrastTable({ choice }: { choice: Choice }) {
  const light = semanticTokens(choice, "light");
  const dark = semanticTokens(choice, "dark");
  return (
    <table {...stylex.props(s.contrast)}>
      <thead>
        <tr>
          <th {...stylex.props(s.cth)}>Pairing</th>
          <th {...stylex.props(s.cth, s.num)}>Minimum</th>
          <th {...stylex.props(s.cth, s.num)}>Light</th>
          <th {...stylex.props(s.cth, s.num)}>Dark</th>
        </tr>
      </thead>
      <tbody>
        {contrastChecks().map((check) => {
          const l = ratio(light, check);
          const d = ratio(dark, check);
          return (
            <tr key={check.label}>
              <td {...stylex.props(s.ctd)}>{check.label}</td>
              <td {...stylex.props(s.ctd, s.num)}>{check.minimum}</td>
              <td {...stylex.props(s.ctd, s.num, l < check.minimum && s.fail)}>
                {l.toFixed(2)}
              </td>
              <td {...stylex.props(s.ctd, s.num, d < check.minimum && s.fail)}>
                {d.toFixed(2)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const swatch = stylex.create({
  fill: (value: string) => ({ backgroundColor: value }),
  ink: (value: string) => ({ color: value }),
  width: (percent: number) => ({ width: `${percent}%` }),
});

const s = stylex.create({
  optionRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
  },
  swatchRow: { display: "flex", alignItems: "center", gap: 12, minWidth: 0 },
  swatchLabel: {
    width: 56,
    flexShrink: 0,
    fontSize: 12,
    color: color.textMuted,
    textTransform: "capitalize",
  },
  swatches: {
    display: "grid",
    gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
    gap: 2,
    flexGrow: 1,
    maxWidth: 600,
    minWidth: 0,
  },
  swatch: {
    height: 32,
    borderRadius: 4,
    display: "flex",
    alignItems: "flex-end",
    padding: 3,
  },
  swatchStep: {
    fontSize: 10,
    lineHeight: "10px",
    fontVariantNumeric: "tabular-nums",
  },
  brandSample: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    paddingBlock: 6,
    paddingInline: 10,
    borderRadius: 8,
    backgroundColor: color.surfaceCanvas,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  sampleButton: {
    height: 28,
    display: "inline-flex",
    alignItems: "center",
    paddingInline: 10,
    borderRadius: 6,
    fontWeight: 500,
    backgroundColor: color.accentSolid,
    color: color.accentOnSolid,
  },
  sampleTag: {
    height: 20,
    display: "inline-flex",
    alignItems: "center",
    paddingInline: 7,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 500,
    backgroundColor: color.accentSubtle,
    color: color.accentText,
  },
  sampleText: { color: color.accentText, fontWeight: 500 },
  statusBlock: { display: "flex", flexDirection: "column", gap: 4 },
  separation: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    paddingBlock: 6,
    paddingInline: 10,
    marginBottom: 4,
    borderRadius: 8,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  chip: { display: "inline-flex", alignItems: "center", gap: 6 },
  chipFill: { width: 28, height: 20, borderRadius: 5 },
  chipNote: {
    color: color.textMuted,
    fontSize: 12,
    fontVariantNumeric: "tabular-nums",
  },
  dataSample: {
    display: "flex",
    gap: 12,
    padding: 10,
    borderRadius: 8,
    backgroundColor: color.surfaceCanvas,
    color: color.textSecondary,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  bars: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    flexGrow: 1,
    maxWidth: 520,
  },
  barRow: { display: "flex", alignItems: "center", gap: 8 },
  barLabel: { width: 48, fontSize: 12 },
  bar: { height: 12, borderRadius: 3 },
  contrast: { borderCollapse: "collapse", width: "100%", maxWidth: 720 },
  cth: {
    textAlign: "start",
    fontSize: 12,
    fontWeight: 500,
    color: color.textMuted,
    paddingBlock: 6,
    paddingInline: 8,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeDefault,
  },
  ctd: {
    paddingBlock: 4,
    paddingInline: 8,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  num: { textAlign: "end", fontVariantNumeric: "tabular-nums" },
  fail: { color: color.dangerText, fontWeight: 600 },
});
