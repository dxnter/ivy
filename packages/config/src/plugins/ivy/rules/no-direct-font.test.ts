import { RuleTester } from "oxlint/plugins-dev";

import { noDirectFont } from "./no-direct-font.ts";

new RuleTester().run("no-direct-font", noDirectFont, {
  valid: [
    'import "@dxnter/ui/fonts";',
    'import plex from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff?inline";',
    'import "./fonts.css";',
    'import "fontsource-like";',
  ],
  invalid: [
    'import "@fontsource-variable/ibm-plex-sans";',
    'import "@fontsource/ibm-plex-mono/400.css";',
  ].map((code) => ({ code, errors: [{ messageId: "font" }] })),
});
