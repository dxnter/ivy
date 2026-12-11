import { defineRule } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";

export const requireSuppressionReason = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "A comment that turns a rule off says why after `--`, so the exception can be judged later.",
      url: docsUrl("dxnter", "require-suppression-reason"),
    },
    messages: {
      missingReason:
        "Say why this rule is off: `// oxlint-disable-next-line <rule> -- <reason>`.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        const { directives } = context.sourceCode.getDisableDirectives();
        for (const directive of directives) {
          if (directive.type === "enable") {
            continue;
          }
          if (directive.justification.trim() === "") {
            context.report({
              node: directive.node,
              messageId: "missingReason",
            });
          }
        }
      },
    };
  },
});
