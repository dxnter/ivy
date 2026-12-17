// A held button loads its hint's tooltip in a chunk of its own.
import { Button } from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(
  <Button variant="danger" hold>
    Delete
  </Button>,
);
