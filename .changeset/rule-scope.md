---
"@dxnter/config": patch
---

`base` stops flagging code that is right as written. `jsx-a11y/prefer-tag-over-role` is off: what it flags is a live region, an SVG mark or a composite widget, where the element it names is the wrong one; delete its suppressions. In `.tsx`, where TypeScript checks every prop and rejects a bare `>` or `}`, `react/no-unknown-property` and `react/no-unescaped-entities` are off. `no-console` is off for command-line programs: `scripts/`, `bin/`, `cli.ts` and `*-cli.ts`. A test directory (`test/`, `tests/`, `e2e/`) now counts as tests, with Cloudflare's test relaxations, and tests may call a fixture's `use` without `react/rules-of-hooks`.
