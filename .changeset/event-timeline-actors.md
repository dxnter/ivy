---
"@dxnter/ui": minor
---

`EventTimeline` events take an `actor`, `{ name, src }`: their avatar takes the mark's place and their name starts the row, with `title` as what they did. The new `TimelineObject` sets what the action was done to, "moved **ATL-12** to **Done**", in the name's weight, and the sentence wraps rather than being cut off. `quote` sets a comment under the row, and `version` marks a saved version, "Version 4", in a tag before the title, with a Restore button in `action`.
