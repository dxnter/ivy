import { RuleTester } from "oxlint/plugins-dev";

import { couldNot } from "./could-not.ts";

new RuleTester().run("could-not", couldNot, {
  valid: [
    { code: 'const message = "Could not load the table.";' },
    { code: "const node = <p>Could not save</p>;", filename: "a.tsx" },
    { code: 'const note = "The run failed because the disk was full.";' },
    { code: "const message = `Could not reach ${host}.`;" },
    { code: 'const message = "Could not send the invite.";' },
    { code: 'const note = "It could not be more different.";' },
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
    {
      code: 'const message = "Failed to save";',
      errors: [{ messageId: "failedTo" }],
    },
    {
      code: "const message = `Failed to load ${name}.`;",
      errors: [{ messageId: "failedTo" }],
    },
    {
      code: 'const message = "The invite could not be sent.";',
      errors: [{ messageId: "passive" }],
    },
    {
      code: 'const message = "The page could not be found.";',
      errors: [{ messageId: "passive" }],
    },
    {
      code: 'const message = "The file could not be read.";',
      errors: [{ messageId: "passive" }],
    },
    {
      code: 'const message = "The payment could not be made.";',
      errors: [{ messageId: "passive" }],
    },
    {
      code: 'const message = "The draft could not be rewritten.";',
      errors: [{ messageId: "passive" }],
    },
    {
      code: 'const title = "Upload failed!";',
      errors: [{ messageId: "failedTitle" }],
    },
  ],
});
