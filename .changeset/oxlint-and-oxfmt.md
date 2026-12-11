---
"@dxnter/config": minor
---

**Breaking:** the Biome configs are gone. `@dxnter/config` now ships Oxlint presets (`base` and `recommended` from `@dxnter/config/oxlint`) built on Cloudflare's preset, an Oxfmt preset (`format` from `@dxnter/config/oxfmt`), and the interface rules as an Oxlint plugin with fixes. Every rule is an error, type-aware rules run on `tsrs`, and a suppression needs a reason after `--`. New rules: `ivy/could-not` and `ivy/hover-behind-media`. Install `oxlint`, `oxfmt` and `tsrs` beside it, and follow the `adopt-dxnter-config` skill in the package to move a repository over.
