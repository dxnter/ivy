// Every export of @dxnter/ui. A namespace import keeps all of them, so this
// is also what an app that writes `import * as` from Ivy ships.
// oxlint-disable-next-line import/no-namespace -- the namespace is what this scenario measures.
import * as ui from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(String(Object.keys(ui).length));
