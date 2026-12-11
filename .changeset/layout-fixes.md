---
"@dxnter/ui": minor
---

Layout components behave as their docs say:

- The phone tab bar reads a tab's count after its name, "Inbox 3", as the bar and the sidebar do. It was drawn inside the icon, which assistive technology skips.
- A `StackPage` renders beside the shell, wherever it is opened from, so one inside a `ThemeScope`, a `PortalContainer` or a popup covers the shell instead of being pinned and hidden with it. It keeps the theme of the `ThemeScope` it was opened from.
- `Disclosure`'s summary tints on press as it does on hover.
- `Card`'s `bleed` goes by the width of the `AppShell` it is in, as the shell lays itself out, and by the window's width outside a shell.
- AppShell's header navigation keeps the current destination in view and fades an end while there is more beyond it, as a row of chips does.
- `NavSection`, `ShellBrand`, SplitView's `collapsed`, `defaultCollapsed`, `onCollapsedChange` and `onSizeChange`, `CardLink`'s `href`, the `children` of `CardBody` and `CardFooter`, and `AccordionItem`'s `disabled` have descriptions.

**Breaking:** outside a full-height `AppShell`, a `StackPage` renders where it is, as an ordinary page, rather than at the end of the body, where it covered nothing. Render it in place of the page it would have covered.
