import { Button, Dialog } from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(
  <Dialog title="Rename project" trigger={<Button>Rename</Button>}>
    Northwind
  </Dialog>,
);
