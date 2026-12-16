---
"@dxnter/ui": minor
---

`AppShell` takes `collapsible`, a button at the foot of the sidebar that folds it into a rail of icons and back. Each item in the rail is named in a tooltip on hover and focus and keeps its label and count for screen readers; an item with no icon shows the first letter of its label, a count becomes a dot on the icon, section headings become rules, a `ShellBrand` shows its mark alone and `sidebarFooter` is left out. `collapsed`, `defaultCollapsed` and `onCollapsedChange` hold the choice, so an app can keep it between visits. A narrow shell keeps its sheet or tab bar.
