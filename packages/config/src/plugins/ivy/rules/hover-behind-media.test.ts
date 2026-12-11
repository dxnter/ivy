import { RuleTester } from "oxlint/plugins-dev";

import { hoverBehindMedia } from "./hover-behind-media.ts";

new RuleTester().run("hover-behind-media", hoverBehindMedia, {
  valid: [
    {
      code: 'const s = { color: { default: c.text, ":hover": { default: null, [media.hover]: c.accent } } };',
    },
    {
      code: 'const s = { color: { default: c.text, [media.hover]: { default: null, ":hover": c.accent } } };',
    },
    {
      code: 'const s = { color: { default: c.text, ":hover": c.text } };',
    },
    {
      code: 'const s = { color: { [stylex.when.ancestor(":hover")]: { default: null, [m.hover]: c.accent } } };',
    },
  ],
  invalid: [
    {
      code: 'const s = { color: { default: c.text, ":hover": c.accent } };',
      errors: [{ messageId: "value" }],
    },
    {
      code: 'const s = { color: { ":hover": { default: null, "@media (min-width: 40rem)": c.accent } } };',
      errors: [{ messageId: "object" }],
    },
    {
      code: 'const s = { color: { [stylex.when.ancestor(":hover")]: c.accent } };',
      errors: [{ messageId: "value" }],
    },
  ],
});
