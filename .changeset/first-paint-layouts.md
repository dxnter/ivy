---
"@dxnter/ui": patch
---

FilterBar, SplitView, CopyField and Card now draw their final layout in the first frame of a page rendered on a server, instead of changing it when the page hydrates. An app rendered in the browser alone sees no change.

- `platformScript` also sets `data-ivy-share` on `<html>` where the browser can open a share sheet. Keep it in your document's head, before the body, as for ShortcutKeys; an app that already has it needs nothing new.
- CopyField draws its Share button on the server and shows it where `data-ivy-share` is set, so on a phone it is there from the first frame. Without `platformScript`, it appears once the page has hydrated, as before.
- FilterBar draws both its phone and its wide layout until the page hydrates, and a media query under 640px wide, the width `useNarrow` reports, shows the one for the screen. After hydration it keeps only that one.
- SplitView stacks from the first frame with a container query when the view is under 640px wide, the default `stackBelow`. With another `stackBelow` it still lays out side by side until it is measured. The stored width from `storageKey` still applies after hydration.
- Card reads a `CardMedia` and a `CardHeader` among its own children while it renders, so a horizontal card keeps room for its picture, and an `article` or `section` has its name, in the server's HTML. Put `CardMedia` directly in the card; one inside a component of your own reaches the card only once it mounts.
