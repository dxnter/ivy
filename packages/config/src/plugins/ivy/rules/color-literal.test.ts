import { RuleTester } from "oxlint/plugins-dev";

import { colorLiteral } from "./color-literal.ts";

new RuleTester().run("color-literal", colorLiteral, {
  valid: [
    { code: "const styles = { color: color.textPrimary };" },
    { code: 'const anchor = "#section";' },
    { code: 'const id = "item-#12";' },
    { code: 'import { a } from "./rgb(1).ts";' },
  ],
  invalid: [
    {
      code: 'const styles = { color: "#fff" };',
      errors: [{ messageId: "colorLiteral" }],
    },
    {
      code: 'const shadow = "0 1px 2px rgba(0, 0, 0, 0.2)";',
      errors: [{ messageId: "colorLiteral" }],
    },
    {
      code: "const fill = `oklch(${l} 0.1 40)`;",
      errors: [{ messageId: "colorLiteral" }],
    },
  ],
});
