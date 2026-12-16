---
"@dxnter/ui": minor
---

Add `copyable`, `copyValue` and `masked` to `DescriptionItem`. A copyable item has a copy button beside its value that copies the value's text, or `copyValue` when given. A masked item hides its value behind six dots, leaving it out of the page, with a toggle button that shows it. An item that is both, such as an API key, copies the real value without showing it. Inside a `PrivacyProvider` that hides values, a masked item stays hidden and its buttons are disabled. A copyable item needs a `ToastProvider`.
