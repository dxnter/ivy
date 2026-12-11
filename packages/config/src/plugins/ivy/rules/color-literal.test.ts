import { RuleTester } from "oxlint/plugins-dev";

import { colorLiteral } from "./color-literal.ts";

new RuleTester().run("color-literal", colorLiteral, {
  valid: [
    { code: "const styles = { color: color.textPrimary };" },
    { code: 'const anchor = "#section";' },
    { code: 'const id = "item-#12";' },
    { code: 'import { a } from "./rgb(1).ts";' },
    { code: 'const anchor = "#add";' },
    { code: 'const anchor = "#cafe";' },
    {
      code: 'const node = <a href="#add">Add a member</a>;',
      filename: "a.tsx",
    },
    { code: 'const selector = "#add-row";' },
    { code: 'const label = "Order #1042";' },
    { code: 'const label = "Pick a color(s)";' },
    { code: 'const note = "The lab(s) open at nine.";' },
    { code: 'const fill = "url(#fade)";' },
    { code: "const literal = `Color(0x${hex})`;" },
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
    {
      code: 'const white = "#fff";',
      errors: [{ messageId: "colorLiteral" }],
    },
    {
      code: 'const black = "#000000";',
      errors: [{ messageId: "colorLiteral" }],
    },
    {
      code: 'const accent = "#2b6cb0";',
      errors: [{ messageId: "colorLiteral" }],
    },
    {
      code: 'const styles = { backgroundColor: { default: "#fec", ":hover": "#fdb" } };',
      errors: [{ messageId: "colorLiteral" }, { messageId: "colorLiteral" }],
    },
    {
      code: 'const node = <path fill="#ace" d="M0 0h4v4H0z" />;',
      filename: "a.tsx",
      errors: [{ messageId: "colorLiteral" }],
    },
    {
      code: 'const border = "1px solid #def";',
      errors: [{ messageId: "colorLiteral" }],
    },
    {
      code: 'const fill = "color(display-p3 1 0.5 0)";',
      errors: [{ messageId: "colorLiteral" }],
    },
  ],
});
