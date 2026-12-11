import { unplugin as stylex } from "@stylexjs/unplugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- @stylexjs/unplugin declares its plugins as any.
  plugins: [
    stylex.vite({
      useCSSLayers: true,
      runtimeInjection: false,
      unstable_moduleResolution: { type: "commonJS" },
    }),
  ],
  test: { environment: "happy-dom", setupFiles: ["./src/test-setup.ts"] },
});
