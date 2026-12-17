// What every scenario but `empty` shares: Ivy's CSS and fonts, imported once
// at the root as an app does, and React rendering into the page.
import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";

export function mount(app: ReactNode) {
  const root = document.getElementById("root");
  if (root) {
    createRoot(root).render(app);
  }
}
