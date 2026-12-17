// A Button imported from an app module that re-exports all of @dxnter/ui.
// Its CSS should match the plain Button scenario's.
import { mount } from "./mount.tsx";
import { Button } from "./reexport/ui.ts";

mount(<Button variant="primary">Save</Button>);
