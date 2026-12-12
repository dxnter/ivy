---
"@dxnter/ui": minor
---

`FileList` accepts a queue with progress and batch actions. Handle `canceled` in exhaustive `FileStatus` switches. `retryFailed` skips canceled files and `cancelPending` keeps completed files. `CopyField` and `CodeBlock` hide values and block copying under a hidden `PrivacyProvider`. Clipboard failures leave selectable text.
