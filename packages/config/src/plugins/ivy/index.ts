// Ivy's interface rules, for apps built on @dxnter/ui. Each rule enforces a
// convention of the design system that a component cannot enforce itself.
import { definePlugin } from "@oxlint/plugins";

import { ampersand } from "./rules/ampersand.ts";
import { chartTimeZone } from "./rules/chart-time-zone.ts";
import { colorLiteral } from "./rules/color-literal.ts";
import { couldNot } from "./rules/could-not.ts";
import { ellipsis } from "./rules/ellipsis.ts";
import { hoverBehindMedia } from "./rules/hover-behind-media.ts";
import { imageSize } from "./rules/image-size.ts";
import { noDirectFont } from "./rules/no-direct-font.ts";
import { noDirectViewTransition } from "./rules/no-direct-view-transition.ts";
import { noExportAll } from "./rules/no-export-all.ts";
import { noRawElement } from "./rules/no-raw-element.ts";
import { transitionAll } from "./rules/transition-all.ts";
import { xstyleNullDefault } from "./rules/xstyle-null-default.ts";

export default definePlugin({
  meta: { name: "ivy" },
  rules: {
    "no-direct-font": noDirectFont,
    "no-direct-view-transition": noDirectViewTransition,
    "no-export-all": noExportAll,
    ampersand,
    "chart-time-zone": chartTimeZone,
    "color-literal": colorLiteral,
    "could-not": couldNot,
    ellipsis,
    "hover-behind-media": hoverBehindMedia,
    "image-size": imageSize,
    "no-raw-element": noRawElement,
    "transition-all": transitionAll,
    "xstyle-null-default": xstyleNullDefault,
  },
});
