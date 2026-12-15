import {
  Button,
  CopyField,
  Section,
  Segment,
  SegmentedControl,
  Select,
  SettingRow,
  Switch,
  useToast,
} from "@dxnter/ui";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

// SettingRow's examples live here, not in its page: the Select takes a
// width through xstyle, which StyleX compiles in TypeScript modules and not
// in MDX.

const languages = [
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
];

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** A section of settings: a Select, a Switch, a value to copy and a Button. */
export function Workspace() {
  const toast = useToast();
  const [rotating, setRotating] = useState(false);
  return (
    <Section
      title="Northwind workspace"
      description="These apply to everyone in the workspace."
      xstyle={s.page}
    >
      <SettingRow
        label="Language"
        description="Used for emails, invoices and receipts."
      >
        <Select items={languages} defaultValue="en-US" xstyle={s.select} />
      </SettingRow>
      <Switch
        label="Two-step sign-in"
        description="Asks for a code from an authenticator app on a new device."
        defaultChecked
      />
      <SettingRow
        label="Workspace ID"
        description="Give it to support, or use it to set up the API."
      >
        <CopyField label="workspace ID" value="ws_northwind_4F8K2Q" size="sm" />
      </SettingRow>
      <SettingRow
        label="Import key"
        description="Signs in the nightly import. Rotating it stops the old key at once."
      >
        <Button
          loading={rotating}
          onClick={async () => {
            setRotating(true);
            await wait(800);
            setRotating(false);
            toast.add({ title: "Import key rotated", tone: "success" });
          }}
        >
          Rotate key
        </Button>
      </SettingRow>
    </Section>
  );
}

/** A SegmentedControl, which wraps under its text on a phone. */
export function Density() {
  return (
    <SettingRow
      label="Row density"
      description="How much room each row of a table takes."
      xstyle={s.page}
    >
      <SegmentedControl label="Row density" defaultValue="regular">
        <Segment value="compact">Compact</Segment>
        <Segment value="regular">Regular</Segment>
        <Segment value="relaxed">Relaxed</Segment>
      </SegmentedControl>
    </SettingRow>
  );
}

/** A disabled row, a read-only one, and a Button that is saving. */
export function States() {
  return (
    <div {...stylex.props(s.page, s.rows)}>
      <SettingRow
        label="Language"
        description="Your workspace sets the language for everyone."
        disabled
      >
        <Select items={languages} defaultValue="en-US" xstyle={s.select} />
      </SettingRow>
      <SettingRow
        label="Billing currency"
        description="Set when the workspace was created."
      >
        <Select
          items={[{ value: "usd", label: "US dollar" }]}
          defaultValue="usd"
          readOnly
          xstyle={s.select}
        />
      </SettingRow>
      <SettingRow label="Import key" description="Signs in the nightly import.">
        <Button loading>Rotate key</Button>
      </SettingRow>
    </div>
  );
}

const s = stylex.create({
  // A settings page's width, as in the Settings pattern.
  page: { maxWidth: 560 },
  rows: { display: "flex", flexDirection: "column", gap: 16 },
  // A fixed width, so choosing a longer option does not move the row.
  select: { width: 160 },
});
