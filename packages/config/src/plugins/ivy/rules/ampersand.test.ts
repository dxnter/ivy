import { RuleTester } from "oxlint/plugins-dev";

import { ampersand } from "./ampersand.ts";

new RuleTester().run("ampersand", ampersand, {
  valid: [
    { code: "const node = <p>Metrics and logs</p>;", filename: "a.tsx" },
    { code: "const node = <p>Q&A</p>;", filename: "a.tsx" },
    { code: 'const query = "a=1 & b=2";' },
    { code: 'const node = <a href="?a=1&b=2">Link</a>;', filename: "a.tsx" },
  ],
  invalid: [
    {
      code: "const node = <p>Metrics & logs</p>;",
      output: "const node = <p>Metrics and logs</p>;",
      filename: "a.tsx",
      errors: [{ messageId: "ampersand" }],
    },
    {
      code: 'const node = <button aria-label="Save & close" />;',
      output: 'const node = <button aria-label="Save and close" />;',
      filename: "a.tsx",
      errors: [{ messageId: "ampersand" }],
    },
    {
      code: 'const item = { label: "Tips & tricks" };',
      output: 'const item = { label: "Tips and tricks" };',
      errors: [{ messageId: "ampersand" }],
    },
    {
      code: "const node = <p title={`Rock & roll`} />;",
      output: "const node = <p title={`Rock and roll`} />;",
      filename: "a.tsx",
      errors: [{ messageId: "ampersand" }],
    },
  ],
});
