import { RuleTester } from "oxlint/plugins-dev";

import { transitionAll } from "./transition-all.ts";

new RuleTester().run("transition-all", transitionAll, {
  valid: [
    { code: 'const styles = { transition: "opacity 150ms" };' },
    { code: 'const styles = { transitionProperty: "background-color" };' },
    { code: 'const styles = { all: "unset" };' },
    {
      code: 'const styles = { transition: "opacity 150ms cubic-bezier(0.2, 0, 0, 1), transform 300ms" };',
    },
    {
      code: "const styles = { transition: `opacity ${duration}, transform ${duration}` };",
    },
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
    {
      code: 'const styles = { transition: "opacity 150ms, all 300ms" };',
      errors: [{ messageId: "transitionAll" }],
    },
    {
      code: 'const styles = { transitionProperty: "opacity, all" };',
      errors: [{ messageId: "transitionAll" }],
    },
    {
      code: "const styles = { transition: `opacity ${duration}, all ${duration}` };",
      errors: [{ messageId: "transitionAll" }],
    },
  ],
});
