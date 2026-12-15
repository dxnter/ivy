import { RuleTester } from "oxlint/plugins-dev";

import { xstyleNullDefault } from "./xstyle-null-default.ts";

const jsx = { languageOptions: { parserOptions: { lang: "tsx" } } } as const;

const narrow = '"@media (max-width: 639px)"';

new RuleTester().run("xstyle-null-default", xstyleNullDefault, {
  valid: [
    // Every value is set at rest.
    {
      ...jsx,
      code: `const s = stylex.create({ trigger: { paddingInline: { default: 12, [${narrow}]: 0 } } });
     const a = <Button xstyle={s.trigger} />;`,
    },
    // A null default on a style the file draws itself, not one it passes.
    {
      ...jsx,
      code: `const s = stylex.create({ label: { position: { default: null, [${narrow}]: "absolute" } } });
     const a = <span {...stylex.props(s.label)} />;`,
    },
    // A null default under a condition, as a guarded hover is written.
    {
      ...jsx,
      code: `const s = stylex.create({ row: { color: { default: c.text, ":hover": { default: null, [media.hover]: c.accent } } } });
     const a = <Button xstyle={s.row} />;`,
    },
    // Another file's styles: the rule cannot see them.
    { ...jsx, code: "const a = <Button xstyle={other.trigger} />;" },
  ],
  invalid: [
    {
      ...jsx,
      code: `const s = stylex.create({ trigger: { paddingInline: { default: null, [${narrow}]: 0 } } });
             const a = <Button xstyle={s.trigger} />;`,
      errors: [{ messageId: "remove" }],
    },
    {
      ...jsx,
      code: `const s = stylex.create({ a: { width: 1 }, b: { gap: { default: null, [${narrow}]: 4 }, margin: { default: null, [${narrow}]: 0 } } });
             const a = <Card xstyle={[s.a, open && s.b]} />;`,
      errors: [{ messageId: "remove" }, { messageId: "remove" }],
    },
    {
      ...jsx,
      code: `const a = <Card xstyle={wide ? s.wide : s["narrow"]} />;
             const s = stylex.create({ wide: {}, narrow: { padding: { default: null, [${narrow}]: 0 } } });`,
      errors: [{ messageId: "remove" }],
    },
  ],
});
