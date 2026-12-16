---
"@dxnter/config": minor
---

Add `ivy/no-direct-font` to `recommended`. It flags a side-effect import of a `@fontsource` package, which adds a face without the fallback `@dxnter/ui/fonts` pairs with it. Import `@dxnter/ui/fonts` instead.
