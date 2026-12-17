import { Board } from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(
  <Board
    label="Northwind tasks"
    columns={[
      { id: "todo", title: "To do", items: ["Draft the brief"] },
      { id: "done", title: "Done", items: ["Book the venue"] },
    ]}
    getKey={(task) => task}
    getLabel={(task) => task}
    onMove={() => {}}
    renderCard={(task) => task}
  />,
);
