import { RuleTester } from "oxlint/plugins-dev";

import { ellipsis } from "./ellipsis.ts";

new RuleTester().run("ellipsis", ellipsis, {
  valid: [
    { code: 'const label = "Loading…";' },
    { code: 'import { a } from "../a";' },
    { code: "const list = [...items];" },
    { code: "const node = <p>Loading…</p>;", filename: "a.tsx" },
  ],
  invalid: [
    {
      code: 'const label = "Loading...";',
      output: 'const label = "Loading…";',
      errors: [{ messageId: "ellipsis" }],
    },
    {
      code: "const node = <p>Saving...</p>;",
      output: "const node = <p>Saving…</p>;",
      filename: "a.tsx",
      errors: [{ messageId: "ellipsis" }],
    },
    {
      code: "const label = `Loading ${count}...`;",
      output: "const label = `Loading ${count}…`;",
      errors: [{ messageId: "ellipsis" }],
    },
  ],
});
