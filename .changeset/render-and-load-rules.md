---
"@dxnter/config": minor
---

**Breaking:** new default rules, so an app sees new findings on upgrade. Run the `adopt-dxnter-config` skill's upgrade steps, then fix each finding as below or suppress its line with the reason it holds.

- `base` turns on `react/jsx-no-constructed-context-values`. It flags a context provider whose `value` is an object, array or function built in render, which re-renders every consumer whenever the provider renders. Wrap the value in `useMemo` on what it holds, and its functions in `useCallback`, or move a value that depends on nothing out of the component.
- `base` adds `dxnter/no-browser-state-in-render`. It flags a component or hook that reads `window`, `document`, `navigator`, `location`, `screen`, storage, `matchMedia()` or the window's size while it renders, in its body, in a `useState`, `useReducer`, `useMemo` or `useRef` initializer, or one call into a function of the same file; and `Date.now()`, `new Date()`, `Math.random()`, `performance.now()` or `crypto.randomUUID()` in those initializers. A prerendered or server-rendered page and the first render in the browser differ there. Read the value with `useSyncExternalStore` and a server snapshot, or in an effect, and use `useId` for an id. A `typeof window` check does not count as a fix. An app that never renders on a server, with no prerendering, turns the rule off in an override with the reason; a read that cannot change what renders takes a suppression on its line.
