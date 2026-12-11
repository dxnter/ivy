import * as stylex from "@stylexjs/stylex";

// Marks a removable chip's remove button, so the circle drawn inside it can
// answer the button's hover, press and focus. StyleX markers live in a
// .stylex.ts file.
export const removeMark = stylex.defineMarker();
