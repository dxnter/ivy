---
"@dxnter/config": patch
---

The Oxfmt preset `format` skips every `CHANGELOG.md`. Changesets writes an entry of more than one paragraph with spacing Oxfmt rewrites, so `oxfmt --check` failed on the release commit of a repository that formats with the preset. A repository that listed `**/CHANGELOG.md` in its own `ignorePatterns` can drop it.
