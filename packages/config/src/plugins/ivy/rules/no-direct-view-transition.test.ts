import { RuleTester } from "oxlint/plugins-dev";

import { noDirectViewTransition } from "./no-direct-view-transition.ts";

new RuleTester().run("no-direct-view-transition", noDirectViewTransition, {
  valid: [
    'startNavigation("push", update);',
    'const supported = typeof document.startViewTransition === "function";',
    "controller.startViewTransition(update);",
    "function swap(document) { document.startViewTransition(update); }",
    "document.startViewTransition = mock;",
  ],
  invalid: [
    "document.startViewTransition(update);",
    "window.document.startViewTransition?.(update);",
    'document["startViewTransition"](update);',
    "const start = document.startViewTransition.bind(document);",
  ].map((code) => ({ code, errors: [{ messageId: "navigation" }] })),
});
