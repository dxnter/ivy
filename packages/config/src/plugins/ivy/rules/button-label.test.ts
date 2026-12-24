import { RuleTester } from "oxlint/plugins-dev";

import { buttonLabel } from "./button-label.ts";

const jsx = { languageOptions: { parserOptions: { lang: "tsx" } } } as const;
const ui =
  'import { Badge, Button, Kbd, Pressable, ShortcutKeys } from "@dxnter/ui";\n';
const namespace = 'import * as UI from "@dxnter/ui";\n';

new RuleTester().run("button-label", buttonLabel, {
  valid: [
    {
      ...jsx,
      code:
        namespace +
        "function view(UI) { return <UI.Button><span>A</span><span>B</span></UI.Button> }",
    },
    {
      ...jsx,
      code:
        ui +
        "function view(Button) { return <Button><span>A</span><span>B</span></Button> }",
    },
    { ...jsx, code: ui + "const view = <Button>Save</Button>;" },
    {
      ...jsx,
      code: ui + "const view = <Button icon={iconPlus}>Add bed</Button>;",
    },
    {
      ...jsx,
      code: ui + "const view = <Button>Unread <Badge>4</Badge></Button>;",
    },
    {
      ...jsx,
      code: ui + "const view = <Button>{saving ? 'Saving…' : 'Save'}</Button>;",
    },
    {
      // A label and the keys that press it are one label.
      ...jsx,
      code:
        ui +
        "const view = <Button><span>Search</span><ShortcutKeys shortcut='$mod+K' /></Button>;",
    },
    {
      ...jsx,
      code:
        ui +
        "const view = <Button><span>Next bed</span><Kbd>J</Kbd><Badge>2</Badge></Button>;",
    },
    {
      ...jsx,
      code:
        namespace +
        "const view = <UI.Button><span>Next bed</span><UI.Kbd>J</UI.Kbd><UI.Badge>2</UI.Badge></UI.Button>;",
    },
    {
      ...jsx,
      code:
        ui +
        namespace +
        "const view = <Button><span>Next bed</span><UI.Kbd>J</UI.Kbd></Button>;",
    },
    {
      // A logo and a trailing icon are marks in the label's line.
      ...jsx,
      code:
        ui +
        "const view = <Button href={url}><img src={logo} alt='' />Seed catalog<Icon icon={iconExternalLink} /></Button>;",
    },
    {
      ...jsx,
      code:
        ui +
        "const view = <Pressable><span>9:41 AM</span><span>Watered the tomatoes</span></Pressable>;",
    },
    {
      ...jsx,
      code:
        'import * as UI from "other-kit";\n' +
        "const view = <UI.Button><span>9:41 AM</span><span>Watered</span></UI.Button>;",
    },
    {
      // Another library's Button is not Ivy's.
      ...jsx,
      code:
        'import { Button } from "other-kit";\n' +
        "const view = <Button><span>9:41 AM</span><span>Watered</span></Button>;",
    },
  ],
  invalid: [
    {
      ...jsx,
      code:
        namespace +
        "const view = <UI.Button><span>9:41 AM</span><span>Watered</span><UI.Badge>Late</UI.Badge></UI.Button>;",
      errors: [{ messageId: "parts", data: { count: "2" } }],
    },
    {
      ...jsx,
      code:
        ui +
        "const view = <Button><span>9:41 AM</span><span>Watered the tomatoes</span></Button>;",
      errors: [{ messageId: "parts", data: { count: "2" } }],
    },
    {
      ...jsx,
      code:
        'import { Button as Action } from "@dxnter/ui";\n' +
        "const view = <Action><Avatar /><span>Ada</span><span>Owner</span></Action>;",
      errors: [{ messageId: "parts", data: { count: "2" } }],
    },
    {
      // A count beside the parts is not a part, but the parts still are.
      ...jsx,
      code:
        ui +
        "const view = <Button><span>9:41 AM</span><span>Watered</span><Badge>Late</Badge></Button>;",
      errors: [{ messageId: "parts", data: { count: "2" } }],
    },
    {
      ...jsx,
      code:
        ui +
        "const view = <Button><><span>Bed 3</span></><span>Tomatoes</span></Button>;",
      errors: [{ messageId: "parts", data: { count: "2" } }],
    },
  ],
});
