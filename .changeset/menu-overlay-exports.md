---
"@dxnter/ui": minor
---

Menus, overlays and tables export what an app needs to type and style its own parts:

- `MenuLinkItem` goes through the nearest `LinkProvider`, as every other link Ivy draws does, so the app's router handles it, and takes its own `renderLink` for one link that differs. It closes the menu when chosen; `closeOnClick={false}` keeps it open.
- New prop types: `MenuGroupProps`, `MenuSeparatorProps`, `TooltipProviderProps`, `DialogCloseProps`, `TableHeaderProps`, `TableBodyProps` and `TableFooterProps`. `AvatarSize` is exported. `MenuGroup` and `MenuSeparator` pass their other props to the Base UI part beneath them.
- `focusRing` is Ivy's focus ring as a StyleX style, for an app's own focusable elements: `stylex.props(styles.row, focusRing)`.
- `iconCategories` lists each icon once: `iconPrinter` is only in Actions and `iconLightbulb` only in Status.
- `Menu`, `MenuRadioItem`, `MenuGroup`, `MenuSeparator`, `MenuSubmenu`, `Sheet`, `Popover`, `ToastOptions`, `Toaster` and `Command` document the props and methods that had no description.

**Breaking:** `MenuLinkItem` no longer takes `render`; the `LinkProvider` draws it, or its own `renderLink`. `PrivacyToggleProps` no longer lists `renderLink`, which the toggle never used, and now takes the props of a button-shaped `IconButton`.
