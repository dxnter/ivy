import {
  Button,
  CommandProvider,
  ShortcutsDialog,
  useRegisterCommands,
  useToast,
} from "@dxnter/ui";
import type { Command } from "@dxnter/ui";
import {
  iconCopy,
  iconFileText,
  iconInbox,
  iconMoon,
  iconPlus,
  iconSun,
} from "@dxnter/ui/icons";
import { useMemo, useState } from "react";

// ShortcutsDialog's examples live here, not in its page, so their commands
// are typed.

function useCommands(): ReadonlyArray<Command> {
  const toast = useToast();
  return useMemo(() => {
    const say = (title: string) => () => toast.add({ title });
    return [
      {
        id: "go-inbox",
        label: "Inbox",
        section: "Go to",
        icon: iconInbox,
        shortcut: "alt+shift+I",
        perform: say("Opened Inbox"),
      },
      {
        id: "go-reports",
        label: "Reports",
        section: "Go to",
        shortcut: "alt+shift+R",
        perform: say("Opened Reports"),
      },
      {
        id: "go-projects",
        label: "Projects",
        section: "Go to",
        href: "#projects",
      },
      {
        id: "new-project",
        label: "New project",
        section: "Create",
        icon: iconPlus,
        shortcut: "alt+shift+N",
        perform: say("New project"),
      },
      {
        id: "new-doc",
        label: "New document",
        section: "Create",
        icon: iconFileText,
        shortcut: "alt+shift+D",
        perform: say("New document"),
      },
      {
        id: "copy-link",
        label: "Copy link",
        section: "This project",
        icon: iconCopy,
        shortcut: "$mod+shift+C",
        perform: say("Link copied"),
      },
      {
        id: "archive",
        label: "Archive project",
        section: "This project",
        shortcut: "alt+shift+A",
        disabled: true,
      },
      {
        id: "theme",
        label: "Change theme",
        section: "Preferences",
        icon: iconSun,
      },
      {
        id: "theme-light",
        label: "Light",
        parent: "theme",
        icon: iconSun,
        shortcut: "alt+shift+L",
        perform: say("Theme: light"),
      },
      {
        id: "theme-dark",
        label: "Dark",
        parent: "theme",
        icon: iconMoon,
        shortcut: "alt+shift+K",
        perform: say("Theme: dark"),
      },
    ];
  }, [toast]);
}

function AppCommands() {
  useRegisterCommands(useCommands());
  return null;
}

/** The app's commands, and the dialog that lists their shortcuts on "?". */
export function Registered() {
  const [open, setOpen] = useState(false);
  return (
    <CommandProvider shortcut={false}>
      <AppCommands />
      <Button onClick={() => setOpen(true)}>Keyboard shortcuts</Button>
      <ShortcutsDialog open={open} onOpenChange={setOpen} />
    </CommandProvider>
  );
}

/** A provider with no shortcuts registered. */
export function Empty() {
  const [open, setOpen] = useState(false);
  return (
    <CommandProvider shortcut={false}>
      <Button onClick={() => setOpen(true)}>No shortcuts</Button>
      <ShortcutsDialog shortcut={false} open={open} onOpenChange={setOpen} />
    </CommandProvider>
  );
}
