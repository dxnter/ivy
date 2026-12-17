import { RuleTester } from "oxlint/plugins-dev";

import { noExportAll } from "./no-export-all.ts";

new RuleTester().run("no-export-all", noExportAll, {
  valid: [
    'export { Button, Card } from "@dxnter/ui";',
    'export { BarChart } from "@dxnter/charts";',
    'export * from "./components.ts";',
    'export * from "@dxnter/ui/icons";',
    'export * from "@dxnter/ui-extra";',
    'import { Button } from "@dxnter/ui";\nexport { Button };',
  ],
  invalid: [
    {
      code: 'export * from "@dxnter/ui";',
      errors: [{ messageId: "all", data: { source: "@dxnter/ui" } }],
    },
    {
      code: 'export * as charts from "@dxnter/charts";',
      errors: [{ messageId: "all", data: { source: "@dxnter/charts" } }],
    },
  ],
});
