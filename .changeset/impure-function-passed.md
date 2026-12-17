---
"@dxnter/config": patch
---

`dxnter/no-browser-state-in-render` reports `Date.now`, `Math.random`, `performance.now` and `crypto.randomUUID` handed uncalled to a hook that calls them during render, as `useState(Date.now)`, `useReducer(reduce, null, Math.random)` or `useMemo(crypto.randomUUID, [])`. Like `useState(() => Date.now())`, which it already reported, each makes a prerendered page differ from the first client render. An app may see new findings on upgrade; fix them as the rule's page describes.
