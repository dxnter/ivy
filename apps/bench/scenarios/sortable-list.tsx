import { SortableList } from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(
  <SortableList
    label="Steps"
    items={["Draft", "Review", "Publish"]}
    getKey={(step) => step}
    getLabel={(step) => step}
    onReorder={() => {}}
    renderItem={(step) => step}
  />,
);
