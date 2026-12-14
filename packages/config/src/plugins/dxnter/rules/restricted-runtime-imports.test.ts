import { RuleTester } from "oxlint/plugins-dev";

import { restrictedRuntimeImports } from "./restricted-runtime-imports.ts";

const modules = { "sample-io": "Use the adapter." };
const options = [{ modules }];
new RuleTester().run("restricted-runtime-imports", restrictedRuntimeImports, {
  valid: [
    'import "sample-io";',
    ...[
      'import type { Input } from "sample-io";',
      'import { type Input } from "sample-io";',
      'export type * from "sample-io";',
      'export { type Input } from "sample-io";',
      'import "sample-io/format";',
      'function read(require) { return require("sample-io"); }',
      "import(source);",
    ].map((code) => ({ code, options, filename: "example.ts" })),
  ],
  invalid: [
    ...[
      'import type { Input } from "sample-io";',
      'export { type Input } from "sample-io";',
      'export type * from "sample-io";',
    ].map((code) => ({
      code,
      filename: "example.ts",
      options: [{ modules, allowTypeImports: false }],
      errors: [{ messageId: "restricted" }],
    })),
    ...[
      'import "sample-io";',
      'import { type Input, read } from "sample-io";',
      'export * from "sample-io";',
      'export { read } from "sample-io";',
      'await import("sample-io");',
      "await import(`sample-io`);",
      'require("sample-io");',
    ].map((code) => ({
      code,
      options,
      filename: "example.ts",
      errors: [
        {
          messageId: "restricted",
          data: { name: "sample-io", reason: "Use the adapter." },
        },
      ],
    })),
  ],
});
