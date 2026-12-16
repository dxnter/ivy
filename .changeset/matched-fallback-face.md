---
"@dxnter/ui": patch
"@dxnter/foundations": patch
---

Text no longer moves when IBM Plex Sans finishes loading. `@dxnter/ui/fonts` declares an `IBM Plex Sans Fallback` face, Arial resized to Plex's width, ascent and descent, and `--ivy-font-sans` lists it after Plex, so labels, buttons and lines keep their place when the face swaps in.
