import type { OxfmtConfig } from "oxfmt";

/**
 * Formatting for any repository: Oxfmt's defaults, which match Prettier's,
 * with lines wrapped at 80 columns and imports sorted. Oxfmt also reads the
 * repository's `.gitignore`. It leaves alone the changelogs Changesets
 * writes, whose spacing Oxfmt would otherwise rewrite after each release.
 */
export const format = {
  printWidth: 80,
  sortImports: true,
  ignorePatterns: [
    "**/.agents/**",
    "**/.claude/**",
    "**/.codex/**",
    "**/.cursor/**",
    "**/CHANGELOG.md",
  ],
} satisfies OxfmtConfig;
