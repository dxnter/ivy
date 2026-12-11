import { RuleTester } from "oxlint/plugins-dev";

import { requireSuppressionReason } from "./require-suppression-reason.ts";

new RuleTester().run("require-suppression-reason", requireSuppressionReason, {
  valid: [
    {
      code: "// oxlint-disable-next-line no-console -- logs the build summary\nconsole.log(1);",
    },
    {
      code: "/* eslint-disable no-console -- a command-line script */\nconsole.log(1);",
    },
    { code: "// A comment that disables nothing.\nconst a = 1;" },
  ],
  invalid: [
    {
      code: "// oxlint-disable-next-line no-console\nconsole.log(1);",
      errors: [{ messageId: "missingReason" }],
    },
    {
      code: "/* oxlint-disable no-console */\nconsole.log(1);",
      errors: [{ messageId: "missingReason" }],
    },
    {
      code: "console.log(1); // eslint-disable-line no-console --   ",
      errors: [{ messageId: "missingReason" }],
    },
  ],
});
