import { recommended } from "@dxnter/config/oxlint";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [recommended],
  env: recommended.env,
  ignorePatterns: [...recommended.ignorePatterns, ".audit/**"],
  rules: {
    // Source imports name their .ts and .tsx files, and the build rewrites
    // them to .js, so the published packages resolve without a bundler
    // (decision 0020).
    "import/extensions": ["error", "always", { ignorePackages: true }],
  },
  overrides: [
    {
      // The components are built from the elements they replace.
      files: ["packages/ui/**", "packages/charts/**"],
      rules: { "ivy/no-raw-element": "off" },
    },
    {
      // Ivy's fonts module loads the faces, and the workbench compares
      // faces Ivy does not ship.
      files: ["packages/ui/src/fonts.ts", "apps/site/**"],
      rules: { "ivy/no-direct-font": "off" },
    },
    {
      // The interface rules and their tests hold the patterns they look
      // for as data, and an autofix would rewrite them.
      files: ["packages/config/src/plugins/ivy/**"],
      rules: {
        "ivy/ampersand": "off",
        "ivy/color-literal": "off",
        "ivy/could-not": "off",
        "ivy/ellipsis": "off",
        "ivy/hover-behind-media": "off",
        "ivy/no-raw-element": "off",
        "ivy/transition-all": "off",
      },
    },
  ],
});
