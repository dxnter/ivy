---
"@dxnter/ui": patch
---

`platformScript` is also exported from `@dxnter/ui/platform-script`, a module with no imports that loads without StyleX, so a Vite config or a server can read it. The main entry still exports it. An app whose page is an `index.html` can have Vite write the script into the head:

```ts
import { platformScript } from "@dxnter/ui/platform-script";

{
  name: "platform-script",
  transformIndexHtml: () => [
    { tag: "script", children: platformScript, injectTo: "head-prepend" },
  ],
}
```
