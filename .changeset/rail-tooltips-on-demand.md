---
"@dxnter/ui": patch
---

AppShell loads the tooltips of its icon rail when they are first wanted. The tooltips that name the rail's items and the button that folds the sidebar load once the page is idle, or at once on the first hover or keyboard focus of one, so a page with an AppShell ships about 27 KiB less gzipped JavaScript before it renders. A rail item focused from the keyboard before the module arrives shows its tooltip as soon as it does, and one the mouse rests on shows it after the usual delay. The tooltips look, sit and behave as before, and the rail renders the same markup, except that the `id` of each item and of the fold button no longer starts with `base-ui-`.

Menu no longer imports Sheet to learn whether it is on a phone. An app split into chunks no longer loads Base UI's drawer with every menu, and an app's stylesheet no longer holds Sheet's rules because it draws a Menu, Breadcrumbs, ListRow or another component built on one.
