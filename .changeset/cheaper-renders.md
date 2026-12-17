---
"@dxnter/ui": patch
---

Less work on each render, with the same output. `FileList` and `formatFileSize` reuse one number format per locale and unit instead of building one per row on every upload progress event, and `Pagination` builds its format once per locale. `CommandPalette` and `matchText` compile the search for a query once, not once for each command's label, keywords and subtitle, and keep each text's words between keystrokes. `SegmentedControl` measures the chosen option before it moves the thumb, so the browser lays the page out once instead of once per property.
