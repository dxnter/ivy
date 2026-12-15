---
"@dxnter/ui": minor
---

**Breaking:** on a phone, a coarse pointer on a screen under 640px wide, `Menu` now opens as a sheet from the bottom of the screen, as the date pickers' calendars do. The sheet holds the same items in 48px rows over a scrim and ends with a Cancel item; it is still a menu to the keyboard and a screen reader. `presentation="popover"` keeps the old popover on phones, and `presentation="sheet"` opens a sheet everywhere. A submenu still opens as a popover beside its item. `ContextMenu` is unchanged.
