---
"@dxnter/ui": patch
---

`Table`, `SplitView`, `SegmentedControl`, `Tabs`, `ChipList` and `DescriptionList` hand their parts the same context value from one render to the next until something in it changes. Before, each render built a new one, so every cell of a `Table` re-rendered whenever the table did, and everything reading `useSplitView` re-rendered whenever the view did, as when a drag started or its container resized. `useSplitView`'s `setSize` and `setCollapsed` now keep their identity across renders and always act on the latest state.
