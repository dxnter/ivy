import { Select } from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(
  <Select
    items={[
      { value: "north", label: "North" },
      { value: "south", label: "South" },
    ]}
    placeholder="Choose a region"
  />,
);
