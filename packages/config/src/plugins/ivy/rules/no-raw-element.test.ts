import { RuleTester } from "oxlint/plugins-dev";

import { noRawElement } from "./no-raw-element.ts";

const jsx = { languageOptions: { parserOptions: { lang: "tsx" } } } as const;

new RuleTester().run("no-raw-element", noRawElement, {
  valid: [
    { ...jsx, code: "const view = <Button>Save</Button>;" },
    { ...jsx, code: "const view = <Link href='/beds'>Beds</Link>;" },
    { ...jsx, code: "const view = <div><span>Plain</span><p>Text</p></div>;" },
    {
      ...jsx,
      code: "const view = <input type='hidden' name='id' value='4' />;",
    },
    { ...jsx, code: "const view = <ui.button>Namespaced</ui.button>;" },
  ],
  invalid: [
    {
      ...jsx,
      code: "const view = <button type='submit'>Save</button>;",
      errors: [
        {
          messageId: "raw",
          data: { element: "button", component: "Button or Pressable" },
        },
      ],
    },
    {
      ...jsx,
      code: "const view = <a href='/beds'>Beds</a>;",
      errors: [{ messageId: "raw", data: { element: "a", component: "Link" } }],
    },
    {
      ...jsx,
      code: "const view = <input type='checkbox' />;",
      errors: [
        { messageId: "raw", data: { element: "input", component: "Checkbox" } },
      ],
    },
    {
      ...jsx,
      code: "const view = <input value={name} />;",
      errors: [
        { messageId: "raw", data: { element: "input", component: "Input" } },
      ],
    },
    {
      ...jsx,
      code: "const view = <input type={kind} />;",
      errors: [
        { messageId: "raw", data: { element: "input", component: "Input" } },
      ],
    },
    {
      ...jsx,
      code: "const view = <select><option>One</option></select>;",
      errors: [
        { messageId: "raw", data: { element: "select", component: "Select" } },
      ],
    },
    {
      ...jsx,
      code: "const view = <><hr /><details><summary>More</summary></details></>;",
      errors: [
        { messageId: "raw", data: { element: "hr", component: "Separator" } },
        {
          messageId: "raw",
          data: { element: "details", component: "Disclosure" },
        },
      ],
    },
  ],
});
