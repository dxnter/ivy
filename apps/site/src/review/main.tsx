import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
import "../global.css";
import { ToastProvider, TooltipProvider } from "@dxnter/ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { ReviewPage } from "./page.tsx";

// The review page for components in progress: each one alone, in every
// state, in light and dark, and at a phone's width. Not linked from the
// workbench until the components are settled.

const root = document.getElementById("root");
if (!root) {
  throw new Error("review.html has no #root");
}

createRoot(root).render(
  <StrictMode>
    <TooltipProvider>
      <ToastProvider>
        <ReviewPage />
      </ToastProvider>
    </TooltipProvider>
  </StrictMode>,
);
