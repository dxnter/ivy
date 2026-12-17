---
"@dxnter/ui": patch
---

A `PrivacyProvider` or `SplitView` with a `storageKey` now hydrates a server-rendered or prerendered page without a mismatch. Each read localStorage in its first render, which a server cannot do, so the page the browser received and the first render in the browser differed. Now a `PrivacyProvider` with a `storageKey` renders values hidden on the server and while the page hydrates, then shows them if the stored choice says so, so a value someone hid is never painted. A `SplitView` lays out at `defaultSize` and `defaultCollapsed` on the server and while the page hydrates, then takes the stored width and folding. Either one mounted after hydration, as on a client-side navigation, reads the stored choice in its first render, as before.
