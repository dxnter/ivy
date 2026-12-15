---
"@dxnter/charts": minor
---

Add `parts` and `bands` to `Meter`. `parts` splits the fill into consecutive runs by category, each in a data slot, with a key under the track that names each part and its value; their total is the reading, and pointing at a run brings its part forward in the key. The warning and critical levels tone the written reading and leave the parts in their slots. `bands` shades qualitative ranges such as poor, fair and good behind the track, and the range the reading falls in is named after the reading and in its `aria-valuetext`.
