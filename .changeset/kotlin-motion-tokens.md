---
"@dxnter/foundations": minor
"@dxnter/ui": minor
---

`kotlin/IvyTokens.kt` carries Ivy's motion as `IvyMotion`: `fast`, `enter` and `panel` in milliseconds for Compose's `tween`, and `ease` as a `CubicBezierEasing`. A Compose app now animates on the same steps and curve as the web instead of typing its own. The file imports `androidx.compose.animation.core.CubicBezierEasing`, which any Compose app already depends on.
