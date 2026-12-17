// React alone, without Ivy: the floor under every other scenario.
import { createRoot } from "react-dom/client";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render("Ready");
}
