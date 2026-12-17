import { Sparkline } from "@dxnter/charts";

import { mount } from "./mount.tsx";

mount(<Sparkline label="Orders" values={[3, 5, 4, 8, 6, 9, 12]} />);
