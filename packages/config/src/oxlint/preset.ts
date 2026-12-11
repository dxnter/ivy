import type { OxlintConfig } from "oxlint";

type Spread = "env" | "ignorePatterns" | "jsPlugins" | "overrides" | "rules";

/**
 * A preset's settings, with the parts a repository spreads into its own
 * config always present.
 */
export type Preset = Omit<OxlintConfig, Spread> & {
  [Key in Spread]-?: NonNullable<OxlintConfig[Key]>;
};
