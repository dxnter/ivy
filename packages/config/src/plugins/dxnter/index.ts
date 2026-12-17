// Rules for any TypeScript repository that the presets this package builds on
// do not cover.
import { definePlugin } from "@oxlint/plugins";

import { noBrowserStateInRender } from "./rules/no-browser-state-in-render.ts";
import { noTestSleep } from "./rules/no-test-sleep.ts";
import { requireFetchSignal } from "./rules/require-fetch-signal.ts";
import { requireSuppressionReason } from "./rules/require-suppression-reason.ts";
import { restrictedRuntimeImports } from "./rules/restricted-runtime-imports.ts";

export default definePlugin({
  meta: { name: "dxnter" },
  rules: {
    "no-browser-state-in-render": noBrowserStateInRender,
    "no-test-sleep": noTestSleep,
    "restricted-runtime-imports": restrictedRuntimeImports,
    "require-fetch-signal": requireFetchSignal,
    "require-suppression-reason": requireSuppressionReason,
  },
});
