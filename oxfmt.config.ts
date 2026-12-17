import { format } from "@dxnter/config/oxfmt";
import { defineConfig } from "oxfmt";

export default defineConfig({
  ...format,
  ignorePatterns: [
    ...format.ignorePatterns,
    ".audit/**",
    // Changesets writes these in its own format; format skips the changelogs.
    ".changeset/*.md",
    // Generated from the color engine by `pnpm --filter @dxnter/ui tokens`.
    "packages/ui/src/tokens.css",
    // Generated from font metrics by `node scripts/fonts.ts` in packages/ui.
    "packages/ui/src/fonts.css",
  ],
});
