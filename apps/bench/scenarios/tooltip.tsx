import { IconButton, Tooltip } from "@dxnter/ui";
import { iconDownload } from "@dxnter/ui/icons";

import { mount } from "./mount.tsx";

mount(
  <Tooltip content="Download">
    <IconButton label="Download" icon={iconDownload} />
  </Tooltip>,
);
