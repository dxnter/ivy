import { unplugin as stylex } from "@stylexjs/unplugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    stylex.vite({
      useCSSLayers: true,
      runtimeInjection: false,
      unstable_moduleResolution: { type: "commonJS" },
    }),
  ],
  test: { environment: "happy-dom", setupFiles: ["./src/test-setup.ts"] },
});
