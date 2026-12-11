import {
  Button,
  Checkbox,
  Chip,
  ChipGroup,
  Combobox,
  Field,
  Form,
  Input,
  Radio,
  RadioGroup,
  Select,
  Switch,
  Textarea,
} from "@dxnter/ui";
import type { ButtonProps } from "@dxnter/ui";
import { iconBan, iconFileText, iconStar, iconZap } from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Section } from "../workbench.tsx";
import { AccountSections } from "./accounts.tsx";
import { ChipSections } from "./chips.tsx";
import { ControlSections } from "./controls.tsx";
import { DateSections } from "./dates.tsx";
import { DisclosureSections } from "./disclosure.tsx";
import { DisplaySections } from "./display.tsx";
import { people } from "./fixtures.tsx";
import { Demo, Rules, Themes } from "./frame.tsx";
import { IconSections } from "./icons.tsx";
import { OverlaySections } from "./overlays.tsx";
import { PickerSections } from "./pickers.tsx";
import { TouchSections } from "./touch.tsx";

// Ivy's components in every variant, size and state, in light and dark.
// Every name on this page is invented.

const variants: ReadonlyArray<NonNullable<ButtonProps["variant"]>> = [
  "primary",
  "secondary",
  "ghost",
  "danger",
];
const sizes: ReadonlyArray<NonNullable<ButtonProps["size"]>> = [
  "sm",
  "md",
  "lg",
];
const regions = [
  { value: "north", label: "North" },
  { value: "south", label: "South" },
  { value: "east", label: "East" },
  { value: "west", label: "West" },
];

export function ComponentsPage() {
  return (
    <div {...stylex.props(s.page)}>
      <header {...stylex.props(s.header)}>
        <h1 {...stylex.props(s.h1)}>Components</h1>
        <p {...stylex.props(s.lede)}>
          Ivy’s components from <code>@dxnter/ui</code>, in light and dark.
          Static states are shown side by side; hover, press and keyboard focus
          are live, so point at them and tab through.
        </p>
      </header>

      <Section
        title="Button"
        note="Variants by size, then disabled and loading. Loading keeps focus and width and blocks activation; disabled leaves the tab order."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <table {...stylex.props(s.grid)}>
              <thead>
                <tr>
                  <th />
                  {sizes.map((size) => (
                    <th key={size} {...stylex.props(s.colHead)}>
                      {size}
                    </th>
                  ))}
                  <th {...stylex.props(s.colHead)}>disabled</th>
                  <th {...stylex.props(s.colHead)}>loading</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((variant) => (
                  <tr key={variant}>
                    <th {...stylex.props(s.rowHead)}>{variant}</th>
                    {sizes.map((size) => (
                      <td key={size} {...stylex.props(s.cell)}>
                        <Button variant={variant} size={size}>
                          {variant === "danger" ? "Delete" : "Save"}
                        </Button>
                      </td>
                    ))}
                    <td {...stylex.props(s.cell)}>
                      <Button variant={variant} disabled>
                        {variant === "danger" ? "Delete" : "Save"}
                      </Button>
                    </td>
                    <td {...stylex.props(s.cell)}>
                      <Button variant={variant} loading>
                        {variant === "danger" ? "Delete" : "Save"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div {...stylex.props(s.row)}>
              <LoadingDemo />
              <span {...stylex.props(s.hint)}>
                Click to see loading in use.
              </span>
            </div>
          </div>
        </Themes>
        <Rules
          rules={[
            "One primary button per view, for the action the view exists for.",
            "Secondary for every other action; ghost for quiet ones beside others, such as Cancel.",
            "Danger only for actions that destroy something, and only once the person has chosen to.",
            "Label with a verb, in sentence case: Save, Export report, Delete project.",
            "A link that goes somewhere is a link, not a button.",
          ]}
        />
      </Section>

      <Section
        title="Field and input"
        note="A label, the control, then help and error text. The field passes its label, description, error and disabled state to the input."
      >
        <Themes>
          <div {...stylex.props(s.fields)}>
            <Field label="Project name">
              <Input placeholder="e.g. Quarterly report" />
            </Field>
            <Field
              label="Owner"
              description="Gets the alerts for this project."
            >
              <Input defaultValue="Mara Quill" />
            </Field>
            <Field
              label="Slug"
              error="Use lowercase letters, numbers and dashes."
            >
              <Input defaultValue="Quarterly Report" />
            </Field>
            <Field
              label="Region"
              description="Set when the project was created."
              disabled
            >
              <Input defaultValue="North" />
            </Field>
          </div>
        </Themes>
        <Rules
          rules={[
            "Every input has a visible label; a placeholder is an example, never the label.",
            "Description for what helps before typing: format, limits, where the value shows.",
            "Errors say what to do, in a sentence: Use lowercase letters, numbers and dashes.",
            "Disable a field only when the reason is visible nearby.",
          ]}
        />
      </Section>

      <Section
        title="Textarea"
        note="Multi-line text in a field. It starts at three lines and the person can drag it taller."
      >
        <Themes>
          <div {...stylex.props(s.fields)}>
            <Field
              label="Notes"
              description="Shown to everyone on the project."
            >
              <Textarea placeholder="What changed and why" />
            </Field>
            <Field
              label="Summary"
              error="Keep the summary under 280 characters."
            >
              <Textarea defaultValue="Moved the quarterly report to the north region and updated the owners." />
            </Field>
            <Field label="Archived notes" disabled>
              <Textarea defaultValue="Closed after the spring review." />
            </Field>
          </div>
        </Themes>
      </Section>

      <ControlSections />
      <PickerSections />
      <DateSections />
      <DisplaySections />
      <DisclosureSections />
      <OverlaySections />
      <TouchSections />
      <AccountSections />
      <IconSections />

      <Section
        title="Checkbox, radio and switch"
        note="Checkbox for an independent yes or no, radio for one of a few, switch for a setting that applies the moment it changes."
      >
        <Themes>
          <div {...stylex.props(s.fields)}>
            <div {...stylex.props(s.choices)}>
              <Checkbox label="Send a weekly digest" />
              <Checkbox label="Include archived projects" defaultChecked />
              <Checkbox label="Select all" indeterminate />
              <Checkbox
                label="Share with the team"
                description="Everyone on the team can view and comment."
                defaultChecked
              />
              <Checkbox label="Export raw data" disabled />
              <Checkbox label="Keep history" disabled defaultChecked />
            </div>
            <div {...stylex.props(s.choices)}>
              <RadioGroup label="Storage" defaultValue="ssd">
                <Radio value="ssd" label="SSD" />
                <Radio
                  value="hdd"
                  label="HDD"
                  description="Cheaper, slower to restore."
                />
                <Radio value="tape" label="Tape" disabled />
              </RadioGroup>
              <RadioGroup
                label="Retention"
                error="Choose how long to keep backups."
              >
                <Radio value="30" label="30 days" />
                <Radio value="90" label="90 days" />
              </RadioGroup>
            </div>
            <div {...stylex.props(s.choices)}>
              <Switch label="Email alerts" defaultChecked />
              <Switch
                label="Compact rows"
                description="Fits more rows on screen."
              />
              <Switch label="Two-step sign-in" disabled defaultChecked />
              <Switch label="Beta features" disabled />
            </div>
          </div>
        </Themes>
        <Rules
          rules={[
            "Label states the thing that is on when checked: Send a weekly digest, not Don't send.",
            "A switch acts at once; if nothing happens until Save, use a checkbox.",
            "A radio group always has a label and, unless empty is a real answer, a default.",
          ]}
        />
      </Section>

      <Section
        title="Chips"
        note="Toggle buttons in a row, for filtering a list in place. One at a time, or any number; the list changes the moment a chip is pressed."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="One at a time, one always chosen">
              <ChipGroup label="Show" defaultValue="all" required>
                <Chip value="all">All</Chip>
                <Chip value="open">Open</Chip>
                <Chip value="mine">Assigned to me</Chip>
                <Chip value="closed">Closed</Chip>
              </ChipGroup>
            </Demo>
            <Demo title="Any number, with icons">
              <ChipGroup
                label="Labels"
                multiple
                defaultValue={["design", "urgent"]}
              >
                <Chip value="design" icon={iconStar}>
                  Design
                </Chip>
                <Chip value="urgent" icon={iconZap}>
                  Urgent
                </Chip>
                <Chip value="docs" icon={iconFileText}>
                  Docs
                </Chip>
                <Chip value="blocked" icon={iconBan} disabled>
                  Blocked
                </Chip>
              </ChipGroup>
            </Demo>
            <Demo title="Small, scrolling in one line">
              <ChipGroup
                label="Region"
                size="sm"
                overflow="scroll"
                defaultValue="north"
                xstyle={s.chipScroll}
              >
                {regions.map((region) => (
                  <Chip key={region.value} value={region.value}>
                    {region.label}
                  </Chip>
                ))}
                <Chip value="central">Central</Chip>
                <Chip value="coastal">Coastal</Chip>
                <Chip value="highlands">Highlands</Chip>
              </ChipGroup>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Chips filter what is on screen now; a choice that is submitted later is a radio group or a checkbox.",
            "Name each group, and keep labels to a word or two.",
            "Require a choice when the list has no sensible empty state, and make the first chip All.",
            "Scroll on a phone when the row would otherwise wrap onto three lines.",
          ]}
        />
      </Section>

      <ChipSections />

      <Section
        title="Form"
        note="Submit with the required fields empty: each shows its message and the first takes focus. Nothing is sent anywhere."
      >
        <Themes>
          <FormDemo />
        </Themes>
      </Section>
    </div>
  );
}

function LoadingDemo() {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="primary"
      loading={loading}
      onClick={() => {
        setLoading(true);
        setTimeout(() => setLoading(false), 1600);
      }}
    >
      Export report
    </Button>
  );
}

function FormDemo() {
  const [sent, setSent] = useState(false);
  return (
    <Form onFormSubmit={() => setSent(true)} xstyle={s.form}>
      <Field
        label="Project name"
        messages={{ valueMissing: "Enter a project name." }}
      >
        <Input name="project" required />
      </Field>
      <Field
        label="Contact email"
        description="Gets the weekly digest."
        messages={{
          valueMissing: "Enter an email for the digest.",
          typeMismatch: "Enter an email address, like name@example.com.",
        }}
      >
        <Input name="email" type="email" required />
      </Field>
      <Field
        label="Owner"
        messages={{ valueMissing: "Choose who owns the project." }}
      >
        <Combobox
          name="owner"
          items={people}
          required
          placeholder="Find a person"
        />
      </Field>
      <Field label="Region">
        <Select name="region" items={regions} defaultValue="north" />
      </Field>
      <Checkbox name="notify" label="Notify the team" />
      <div {...stylex.props(s.row)}>
        <Button type="submit" variant="primary">
          Create project
        </Button>
        {sent && (
          <span {...stylex.props(s.hint)}>Valid. Nothing was sent.</span>
        )}
      </div>
    </Form>
  );
}

const s = stylex.create({
  chipScroll: { maxWidth: 320 },
  page: {
    maxWidth: 1440,
    marginInline: "auto",
    paddingBlock: 40,
    paddingInline: { default: 32, "@media (max-width: 700px)": 16 },
    display: "flex",
    flexDirection: "column",
    gap: 48,
  },
  header: { display: "flex", flexDirection: "column", gap: 12 },
  h1: { fontSize: 28, lineHeight: "36px", fontWeight: 600 },
  lede: { maxWidth: 720, color: color.textSecondary },
  panel: {
    padding: 20,
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    minWidth: 0,
    overflowX: "auto",
  },
  stack: { display: "flex", flexDirection: "column", gap: 20 },
  grid: { borderCollapse: "collapse" },
  colHead: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textAlign: "start",
    paddingInline: 8,
    paddingBottom: 8,
  },
  rowHead: {
    fontSize: text.captionSize,
    fontWeight: 500,
    color: color.textMuted,
    textAlign: "start",
    paddingInlineEnd: 16,
  },
  cell: { paddingInline: 8, paddingBlock: 6, verticalAlign: "middle" },
  row: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  hint: { color: color.textMuted, fontSize: text.smallSize },
  fields: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
    gap: 20,
    alignItems: "start",
  },
  choices: { display: "flex", flexDirection: "column", gap: 12 },
  form: { maxWidth: 360 },
  rules: {
    margin: 0,
    paddingInlineStart: 20,
    maxWidth: 760,
    color: color.textSecondary,
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
});
