---
"@dxnter/ui": minor
---

Add `LogView`, a console of log lines, each with its time in the reader's locale, its level and its message. It has level filters with counts, a search that highlights matches and steps through them, a wrap toggle, and buttons that copy the current line or the lines in view. It draws only the rows in view, so ten thousand lines scroll smoothly. With `follow` it keeps the newest line in view. Scrolling up pauses following and shows a "Jump to latest" button with a count of the new lines.
