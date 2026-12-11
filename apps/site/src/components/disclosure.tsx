import { Accordion, AccordionItem, Badge, Disclosure } from "@dxnter/ui";
import { color, font, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Section } from "../workbench.tsx";
import { Demo, Rules, Themes } from "./frame.tsx";

// Rows that open to show more beneath them. Every name is invented.

const tasks = [
  {
    value: "dough",
    name: "Mix the dough",
    took: "12 min",
    state: <Badge tone="success">Done</Badge>,
    steps: ["Weigh flour and water", "Autolyse", "Add salt and starter"],
  },
  {
    value: "proof",
    name: "Proof overnight",
    took: "9 h",
    state: <Badge tone="info">Proofing</Badge>,
    steps: ["Shape the loaves", "Cover and chill"],
  },
  {
    value: "bake",
    name: "Bake",
    took: "Not started",
    state: <Badge tone="neutral">Waiting</Badge>,
    steps: ["Preheat the deck oven", "Score", "Bake with steam"],
  },
];

export function DisclosureSections() {
  return (
    <>
      <Section
        title="Disclosure"
        note="One thing folded away until asked for, opened in place. It is a native details element, so the browser's find opens it to a match. sm is a caption under a chart or card, md a line among other content, and framed a bordered box whose whole width opens it, for the end of a sheet."
      >
        <Themes>
          <div {...stylex.props(s.disclosures)}>
            <Demo title="sm, under a chart">
              <Disclosure summary="View as table" size="sm">
                <p {...stylex.props(s.body)}>Monday 412 · Tuesday 388</p>
              </Disclosure>
            </Demo>
            <Demo title="md, among readings">
              <Disclosure summary="All current readings">
                <p {...stylex.props(s.body)}>
                  Walk-in 3.1°C · Chest freezer −18.4°C · Proofer 27.0°C
                </p>
              </Disclosure>
            </Demo>
            <Demo title="framed, at the end of a sheet">
              <Disclosure summary="Label printer" framed>
                <code {...stylex.props(s.code)}>
                  ZD421-203dpi · firmware V93.21.15Z
                </code>
              </Disclosure>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Say in the summary what opening it shows. A detail most people never need belongs here, not one they need to act.",
            "Use a disclosure for one thing. For a list whose rows each open, use an accordion.",
          ]}
        />
      </Section>
      <Section
        title="Accordion"
        note="Rows that each open to show more beneath them. The whole row is the button, so a finger can open it anywhere; one row opens at a time unless multiple is set."
      >
        <Themes>
          <Accordion defaultValue={["dough"]}>
            {tasks.map((task) => (
              <AccordionItem
                key={task.value}
                value={task.value}
                disabled={task.value === "bake"}
                title={
                  <span {...stylex.props(s.title)}>
                    <span {...stylex.props(s.name)}>{task.name}</span>
                    <span {...stylex.props(s.took)}>{task.took}</span>
                    {task.state}
                  </span>
                }
              >
                <ol {...stylex.props(s.steps)}>
                  {task.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </AccordionItem>
            ))}
          </Accordion>
        </Themes>
        <Rules
          rules={[
            "Put what opening the row will tell in its title: a duration, a state, a count. A closed row should still be worth reading.",
            "Use an accordion for a list whose details are a press away. For views of one thing, use tabs.",
          ]}
        />
      </Section>
    </>
  );
}

const s = stylex.create({
  disclosures: { display: "grid", gap: 16 },
  body: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  code: {
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    overflowWrap: "anywhere",
  },
  title: { display: "flex", alignItems: "center", gap: 12, minWidth: 0 },
  name: {
    flexGrow: 1,
    minWidth: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
  },
  took: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  steps: {
    margin: 0,
    paddingInlineStart: 20,
    display: "flex",
    flexDirection: "column",
    gap: 4,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
});
