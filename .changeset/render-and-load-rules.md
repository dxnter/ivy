---
"@dxnter/config": minor
---

**Breaking:** new default rules, so an app sees new findings on upgrade. Run the `adopt-dxnter-config` skill's upgrade steps, then fix each finding as below or suppress its line with the reason it holds.

- `base` turns on `react/jsx-no-constructed-context-values`. It flags a context provider whose `value` is an object, array or function built in render, which re-renders every consumer whenever the provider renders. Wrap the value in `useMemo` on what it holds, and its functions in `useCallback`, or move a value that depends on nothing out of the component.
