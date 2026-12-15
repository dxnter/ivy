import { Field, Input, SwatchPicker } from "@dxnter/ui";
import type { SwatchSlot } from "@dxnter/ui";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

// SwatchPicker's examples live here, not in its page: the label it colors
// takes the chosen slot through StyleX, which compiles TypeScript modules
// and not MDX.

/**
 * A label being edited: its name, its color, and the label as it will show,
 * a dot in the chosen color before the name.
 */
export function LabelEditor() {
  const [name, setName] = useState("Design review");
  const [slot, setSlot] = useState<SwatchSlot>("data4");
  return (
    <div {...stylex.props(s.editor)}>
      <Field label="Name">
        <Input value={name} onValueChange={setName} />
      </Field>
      <Field label="Color">
        <SwatchPicker value={slot} onValueChange={setSlot} />
      </Field>
      <span {...stylex.props(s.label)}>
        <span aria-hidden="true" {...stylex.props(s.dot, dots[slot])} />
        {name.trim() === "" ? "Untitled label" : name}
      </span>
    </div>
  );
}

const s = stylex.create({
  editor: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 16,
    width: "100%",
    maxWidth: 320,
  },
  label: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    paddingBlock: 2,
    paddingInline: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
  },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
});

// The stored slot is a token's name: one style per slot draws that token.
const dots = stylex.create({
  data1: { backgroundColor: color.data1 },
  data2: { backgroundColor: color.data2 },
  data3: { backgroundColor: color.data3 },
  data4: { backgroundColor: color.data4 },
  data5: { backgroundColor: color.data5 },
  data6: { backgroundColor: color.data6 },
  dataOther: { backgroundColor: color.dataOther },
});
