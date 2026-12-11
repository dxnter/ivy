import { RuleTester } from "oxlint/plugins-dev";

import { transitionAll } from "./transition-all.ts";

new RuleTester().run("transition-all", transitionAll, {
  valid: [
    { code: 'const styles = { transition: "opacity 150ms" };' },
    { code: 'const styles = { transitionProperty: "background-color" };' },
    { code: 'const styles = { all: "unset" };' },
  ],
  invalid: [
    {
      code: 'const styles = { transition: "all 150ms" };',
      errors: [{ messageId: "transitionAll" }],
    },
    {
      code: 'const styles = { transitionProperty: "all" };',
      errors: [{ messageId: "transitionAll" }],
    },
    {
      code: "const styles = { transition: `all ${duration}` };",
      errors: [{ messageId: "transitionAll" }],
    },
  ],
});
