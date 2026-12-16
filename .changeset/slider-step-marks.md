---
"@dxnter/ui": minor
---

`Slider` takes `step="marks"`, which makes its marks the only values: a drag or a tap lands on the nearest mark, the arrow and Page keys move to the next one, and Home and End go to the first and last. A mark's text label becomes the value's text above the thumb and for assistive technology, the chosen mark's label is drawn in the text color, and labels that would collide, as on a phone, are hidden except the ends and the chosen one. In a range, `minStepsBetweenValues` counts marks. A slider without it keeps its numeric step.
