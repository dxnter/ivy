---
"@dxnter/ui": minor
---

`AppShell`'s sidebar is one navigation landmark, named by `navLabel`, holding the brand, the links and `sidebarFooter`. It was an unnamed `<aside>` around a `<nav>`, so a page with another `<aside>` had two complementary landmarks a screen reader could not tell apart, and the brand sat outside the navigation. A test that found the sidebar by the `complementary` role finds it by `navigation` now.
