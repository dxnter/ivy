import { format } from "@dxnter/config/oxfmt";
import { defineConfig } from "oxfmt";

export default defineConfig({
  ...format,
  ignorePatterns: [
    ...format.ignorePatterns,
    ".audit/**",
    // Changesets writes these files and the changelogs in its own format.
    ".changeset/*.md",
    "**/CHANGELOG.md",
    // Generated from the color engine by `pnpm --filter @dxnter/ui tokens`.
    "packages/ui/src/tokens.css",
    // Generated from font metrics by `node scripts/fonts.ts` in packages/ui.
    "packages/ui/src/fonts.css",
  ],
});
