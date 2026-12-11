// Rules for any TypeScript repository that the presets this package builds on
// do not cover.
import { definePlugin } from "@oxlint/plugins";

import { requireSuppressionReason } from "./rules/require-suppression-reason.ts";

export default definePlugin({
  meta: { name: "dxnter" },
  rules: {
    "require-suppression-reason": requireSuppressionReason,
  },
});
