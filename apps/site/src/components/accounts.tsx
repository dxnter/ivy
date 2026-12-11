import {
  Badge,
  Button,
  CodeField,
  CopyField,
  Field,
  IconButton,
  InlineEdit,
  List,
  ListRow,
  Menu,
  MenuItem,
  useConfirm,
} from "@dxnter/ui";
import {
  iconEllipsis,
  iconKeyRound,
  iconLaptop,
  iconLogOut,
  iconPencil,
  iconSmartphone,
  iconTrash2,
  iconTv,
} from "@dxnter/ui/icons";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Section } from "../workbench.tsx";
import { Demo, Rules, Themes } from "./frame.tsx";

// Account screens: a code a screen shows, a list of signed-in devices with
// inline rename and a confirmed sign-out, and a one-time link to copy. Every
// name, code and link is invented.

const signedIn = [
  {
    id: "laptop",
    name: "Work laptop",
    icon: iconLaptop,
    detail: "Browser 142 · Desktop",
    active: "Active now",
    current: true,
  },
  {
    id: "phone",
    name: "Pocket phone",
    icon: iconSmartphone,
    detail: "Browser 26 · Mobile",
    active: "2 h ago",
    current: false,
  },
  {
    id: "tv",
    name: "Den screen",
    icon: iconTv,
    detail: "Television app",
    active: "Mar 3",
    current: false,
  },
];

export function AccountSections() {
  return (
    <>
      <Section
        title="Code field"
        note="One box per character for a short code a person reads off another screen. Typing moves on, Backspace moves back, and a pasted code fills every box. Phones get the number pad."
      >
        <Themes>
          <CodeDemo />
        </Themes>
        <Rules
          rules={[
            "Group long codes the way the other screen shows them: groups={[3, 3, 3]} puts a gap after every third box.",
            "onValueComplete fires on the last character, so a typed code sends itself; keep a submit button for a pasted or prefilled one.",
            'inputMode="numeric" and autocomplete="one-time-code" are the defaults for numeric codes.',
            "Mark the whole field invalid after a refusal and say why under it; the next edit clears it.",
          ]}
        />
      </Section>

      <Section
        title="Device list and inline rename"
        note="A row answers a press across its whole width when it opens something; its own buttons sit above that press. Rename happens in place, saving on Enter and putting the old name back on Escape."
      >
        <Themes>
          <DeviceDemo />
        </Themes>
        <Rules
          rules={[
            "ListRow lays out icon, title, badges, description, meta and actions; under 480px the meta moves under the title.",
            "InlineEdit keeps busy while onSave's promise runs and shows its rejection under the field.",
            "Open the rename from a menu with editing and onEditingChange, and give the menu finalFocus so focus lands in the field.",
            "useConfirm puts one AlertDialog on the page; await confirm(…) before anything that cannot be undone.",
          ]}
        />
      </Section>

      <Section
        title="Copy a link"
        note="A one-time link in a code face with its copy button. Copying says so twice: the button reads Copied for a moment and a toast confirms it."
      >
        <Themes>
          <Demo title="Invite link">
            <CopyField
              value="https://example.com/welcome#a1b2c3d4e5f6"
              label="invite link"
              toast="Link copied"
              shareTitle="Join the workspace"
            >
              example.com/welcome#a1b2c3d4e5f6
            </CopyField>
          </Demo>
        </Themes>
        <Rules
          rules={[
            "Share appears beside Copy where the browser has a share sheet.",
            "The label is a noun phrase: it names both buttons, Copy invite link and Share invite link.",
          ]}
        />
      </Section>
    </>
  );
}

function CodeDemo() {
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "wrong" | "done">("idle");
  const send = (value: string) =>
    setState(value === "123456789" ? "done" : "wrong");
  return (
    <div {...stylex.props(s.code)}>
      <Field
        label="Code"
        description={
          state === "done" ? "Signed in." : "Try 123456789, or anything else."
        }
        error={state === "wrong" ? "That code didn’t match." : undefined}
      >
        <CodeField
          length={9}
          groups={[3, 3, 3]}
          size="lg"
          value={code}
          invalid={state === "wrong"}
          onValueChange={(value) => {
            setCode(value);
            setState("idle");
          }}
          onValueComplete={send}
        />
      </Field>
      <Button
        variant="primary"
        disabled={code.length < 9}
        onClick={() => send(code)}
      >
        Sign in
      </Button>
    </div>
  );
}

function DeviceDemo() {
  const [devices, setDevices] = useState(signedIn);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirm, dialog] = useConfirm();
  const rename = (id: string, name: string) =>
    new Promise<void>((resolve) => {
      setTimeout(() => {
        setDevices((all) => all.map((d) => (d.id === id ? { ...d, name } : d)));
        resolve();
      }, 400);
    });
  return (
    <>
      <List>
        {devices.map((device) => (
          <ListRow
            key={device.id}
            icon={device.icon}
            title={
              <InlineEdit
                value={device.name}
                label="Device name"
                maxLength={40}
                editButton={false}
                editing={renaming === device.id}
                onEditingChange={(editing) =>
                  setRenaming(editing ? device.id : null)
                }
                onSave={(name) => rename(device.id, name)}
              />
            }
            badges={
              device.current ? <Badge tone="success">This device</Badge> : null
            }
            description={device.detail}
            meta={device.active}
            actions={
              <Menu
                align="end"
                trigger={
                  <IconButton
                    label={`${device.name} actions`}
                    icon={iconEllipsis}
                  />
                }
                finalFocus={() => renaming !== device.id}
              >
                <MenuItem
                  icon={iconPencil}
                  onClick={() => setRenaming(device.id)}
                >
                  Rename
                </MenuItem>
                <MenuItem
                  icon={device.current ? iconLogOut : iconTrash2}
                  tone="danger"
                  disabled={device.current}
                  onClick={async () => {
                    const yes = await confirm({
                      title: `Sign out ${device.name}?`,
                      description: "It needs a passkey to come back.",
                      confirmLabel: "Sign out",
                      tone: "danger",
                    });
                    if (yes) {
                      setDevices((all) =>
                        all.filter((d) => d.id !== device.id),
                      );
                    }
                  }}
                >
                  Sign out
                </MenuItem>
              </Menu>
            }
          />
        ))}
      </List>
      {devices.length < signedIn.length && (
        <Button
          icon={iconKeyRound}
          xstyle={s.reset}
          onClick={() => setDevices(signedIn)}
        >
          Bring the devices back
        </Button>
      )}
      {dialog}
    </>
  );
}

const s = stylex.create({
  code: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    maxWidth: 400,
  },
  reset: { marginTop: 12 },
});
