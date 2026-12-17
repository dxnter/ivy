---
"@dxnter/ui": patch
---

Menus and sheets that start closed load when they are first wanted, so a page that draws them ships less JavaScript before it renders. AppShell's phone navigation sheet, the More menu of `ActionGroup` and `TabList`, the menu and phone sheet of `AccountMenu`, and the menu of `AppSwitcher` each load once the page is idle, or at once on the trigger's first press, focus or key. A press, click or arrow key made before the module arrives opens the menu or sheet as soon as it does. Each trigger renders the same markup as before, except that its `id` no longer starts with `base-ui-`, and nothing changes in how the components are used.

Each icon in `@dxnter/ui/icons` is now a module of its own, so a bundler can place an icon in the chunk of the page that draws it rather than in a shared one. The import path and the names it exports are unchanged.
