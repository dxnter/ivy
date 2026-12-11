import { RuleTester } from "oxlint/plugins-dev";

import { couldNot } from "./could-not.ts";

new RuleTester().run("could-not", couldNot, {
  valid: [
    { code: 'const message = "Could not load the table.";' },
    { code: "const node = <p>Could not save</p>;", filename: "a.tsx" },
    { code: 'const note = "The run failed because the disk was full.";' },
    { code: "const message = `Could not reach ${host}.`;" },
  ],
  invalid: [
    {
      code: 'const message = "Unable to load the table.";',
      errors: [{ messageId: "unableOrCannot" }],
    },
    {
      code: "const node = <p>Cannot save</p>;",
      filename: "a.tsx",
      errors: [{ messageId: "unableOrCannot" }],
    },
    {
      code: 'const message = "The file could not be uploaded.";',
      errors: [{ messageId: "passive" }],
    },
    {
      code: 'const title = "Upload failed";',
      errors: [{ messageId: "failedTitle" }],
    },
    {
      code: "const message = `Cannot reach ${host}.`;",
      errors: [{ messageId: "unableOrCannot" }],
    },
  ],
});
