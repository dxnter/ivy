// A Button reached through a namespace import, which uses every export of
// @dxnter/ui. Its CSS should match the plain Button scenario's.
// oxlint-disable-next-line import/no-namespace -- the namespace is what this scenario measures.
import * as ui from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(<ui.Button variant="primary">Save</ui.Button>);
