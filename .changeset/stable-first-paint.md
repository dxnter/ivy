---
"@dxnter/ui": minor
"@dxnter/foundations": patch
---

Pages built on Ivy no longer move or change their text after the first paint.

- `ShortcutKeys` draws a shortcut such as `"$mod+K"` in Kbd keys, ⌘ K on Apple devices and Ctrl K elsewhere, correct from the first frame of a server-rendered page. It needs `platformScript`, a new export to run in the document's head before the body, which marks `<html>` with `data-ivy-platform`. CommentThread's send hint uses it. `formatShortcut` and `ariaShortcut` are unchanged, and now also read the platform from `navigator.userAgentData`.
- `@dxnter/ui/fonts` declares fallback faces for Geist Mono (Menlo or DejaVu Sans Mono, Consolas, Courier New or Liberation Mono) and adds Roboto, DejaVu Sans and Liberation Sans for IBM Plex Sans, which is now matched by weight, so text keeps its place when either web face loads. `--ivy-font-sans` and `--ivy-font-mono` name them.
- `@dxnter/ui/fonts/ibm-plex-sans-latin.woff2` and `@dxnter/ui/fonts/geist-mono-latin.woff2` export the Latin files of the web faces, for preloading. The README's fonts section shows how.
- AppShell's sidebar under a top bar starts at the bar's height instead of jumping there, and the current sidebar link is scrolled into view before the page paints.

To pick this up, an app adds to its root:

```tsx
import { platformScript } from "@dxnter/ui";
import plexLatin from "@dxnter/ui/fonts/ibm-plex-sans-latin.woff2?url";

<html lang="en" suppressHydrationWarning>
  <head>
    <script dangerouslySetInnerHTML={{ __html: platformScript }} />
    <link rel="preload" href={plexLatin} as="font" type="font/woff2" crossOrigin="" />
  </head>
```

and preloads `geist-mono-latin.woff2` the same way on pages that show code. A server-rendered shortcut hint that calls `formatShortcut` without its second argument moves to `ShortcutKeys`.
