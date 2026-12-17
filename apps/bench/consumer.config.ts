// The Vite config of every scenario app. bench.ts copies it beside the apps,
// where "@dxnter/ui" resolves to the packed package rather than the
// workspace's source, and builds one scenario per process: StyleX's plugin
// keeps its rules in a store shared by every build in a process.
//
// A package from before @dxnter/ui/vite (bench.ts sets BENCH_HELPER=0) builds
// with the settings its README gave instead, so a comparison with an older
// release measures what an app on that release shipped.
import { unplugin as stylex } from "@stylexjs/unplugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { PluginOption } from "vite";

const scenario = process.env.BENCH_SCENARIO ?? "empty";

async function ivyPlugins(): Promise<PluginOption> {
  if (process.env.BENCH_HELPER === "0") {
    // oxlint-disable-next-line typescript/no-unsafe-return -- @stylexjs/unplugin declares its Vite plugin as returning any.
    return stylex.vite({
      useCSSLayers: true,
      runtimeInjection: false,
      unstable_moduleResolution: { type: "commonJS" },
    });
  }
  const { ivy } = await import("@dxnter/ui/vite");
  return ivy();
}

export default defineConfig(async () => ({
  plugins: [await ivyPlugins(), react()],
  cacheDir: `node_modules/.vite/${scenario}`,
  logLevel: "warn" as const,
  build: {
    outDir: process.env.BENCH_OUT ?? `dist/${scenario}`,
    emptyOutDir: true,
    manifest: true,
    reportCompressedSize: false,
    rolldownOptions: { input: `${scenario}.html` },
  },
}));
