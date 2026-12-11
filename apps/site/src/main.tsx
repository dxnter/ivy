// Ivy's own faces come from @dxnter/ui/fonts; the rest are the other
// candidates the type page still shows.
import "@dxnter/ui/fonts";
import "@fontsource-variable/geist";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/space-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
import "./global.css";
import { ToastProvider, TooltipProvider } from "@dxnter/ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { ChartsPage } from "./charts/page.tsx";
import { ColorPage } from "./color/page.tsx";
import { ComponentsPage } from "./components/page.tsx";
import { ElevationPage } from "./elevation/page.tsx";
import { SiteNav } from "./nav.tsx";
import { PhonePage } from "./phone/page.tsx";
import { TypePage } from "./type/page.tsx";
import { isKeyOf } from "./workbench.tsx";

const pages = {
  "/": { label: "Color", render: () => <ColorPage /> },
  "/type": { label: "Type and shape", render: () => <TypePage /> },
  "/elevation": { label: "Elevation", render: () => <ElevationPage /> },
  "/components": { label: "Components", render: () => <ComponentsPage /> },
  "/charts": { label: "Charts", render: () => <ChartsPage /> },
  // A whole phone app, full screen, without the workbench's navigation.
  "/phone": { label: "Phone", render: () => <PhonePage />, bare: true },
} as const;

type Path = keyof typeof pages;
const { pathname } = window.location;
const path: Path = isKeyOf(pages, pathname) ? pathname : "/";

const root = document.getElementById("root");
if (!root) {
  throw new Error("index.html has no #root");
}

createRoot(root).render(
  <StrictMode>
    <TooltipProvider>
      <ToastProvider>
        {!("bare" in pages[path]) && <SiteNav pages={pages} current={path} />}
        {pages[path].render()}
      </ToastProvider>
    </TooltipProvider>
  </StrictMode>,
);
