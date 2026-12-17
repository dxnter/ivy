import { recommended } from "@dxnter/config/oxlint";
import { defineConfig } from "oxlint";

const overlay =
  "A primitive loads an overlay only on demand, with import() of a module of its own, so apps that never open it do not ship it.";

export default defineConfig({
  extends: [recommended],
  env: recommended.env,
  ignorePatterns: [...recommended.ignorePatterns, ".audit/**"],
  rules: {
    // Source imports name their .ts and .tsx files, and the build rewrites
    // them to .js, so the published packages resolve without a bundler
    // (decision 0020).
    "import/extensions": ["error", "always", { ignorePackages: true }],
  },
  overrides: [
    {
      // The components are built from the elements they replace.
      files: ["packages/ui/**", "packages/charts/**"],
      rules: { "ivy/no-raw-element": "off" },
    },
    {
      // Ivy's fonts module loads the faces, and the workbench compares
      // faces Ivy does not ship.
      files: ["packages/ui/src/fonts.ts", "apps/site/**"],
      rules: { "ivy/no-direct-font": "off" },
    },
    {
      // The primitives most components and apps build on stay free of
      // overlays. Through one runtime import every app that draws a Button
      // shipped Base UI's tooltip and Floating UI, as did each of the dozens
      // of modules that import button.tsx (decision 0029). An overlay a
      // primitive needs at times loads on demand, as Button's hold hint
      // does; importing an overlay's types stays allowed. So do the
      // components an app draws on most pages, whose overlays most visits
      // never open: PageHeader's and Tabs' More menus, AppSwitcher's menu
      // and AccountMenu's menu and sheet.
      files: [
        "packages/ui/src/{avatar,badge,button,callout,card,checkbox}.tsx",
        "packages/ui/src/{empty-state,field,icon,image,input,kbd,link}.tsx",
        "packages/ui/src/{pressable,progress,radio,scroll-area}.tsx",
        "packages/ui/src/{separator,skeleton,spinner,status-glyph}.tsx",
        "packages/ui/src/{switch,table,textarea,toggle-group,toolbar}.tsx",
        "packages/ui/src/{account-menu,app-switcher,page-header,tabs}.tsx",
      ],
      rules: {
        "dxnter/restricted-runtime-imports": [
          "error",
          {
            modules: {
              "./dialog.tsx": overlay,
              "./menu.tsx": overlay,
              "./popover.tsx": overlay,
              "./sheet.tsx": overlay,
              "./toast.tsx": overlay,
              "./tooltip.tsx": overlay,
            },
          },
        ],
      },
    },
    {
      // A menu draws its own sheet on a phone, and asks narrow.ts whether it
      // is on one. Importing sheet.tsx for that question loaded Base UI's
      // drawer with every menu in an app split into chunks.
      files: ["packages/ui/src/menu.tsx"],
      rules: {
        "dxnter/restricted-runtime-imports": [
          "error",
          { modules: { "./sheet.tsx": overlay } },
        ],
      },
    },
    {
      // AppShell loads its phone sheet on demand, as above, so every app
      // with a shell does not ship Base UI's drawer, and the tooltips that
      // name its icon rail's items and fold toggle, so it does not ship
      // Base UI's tooltip either.
      files: ["packages/ui/src/app-shell.tsx"],
      rules: {
        "dxnter/restricted-runtime-imports": [
          "error",
          {
            modules: {
              "./dialog.tsx": overlay,
              "./menu.tsx": overlay,
              "./popover.tsx": overlay,
              "./sheet.tsx": overlay,
              "./toast.tsx": overlay,
              "./tooltip.tsx": overlay,
            },
          },
        ],
      },
    },
    {
      // The interface rules and their tests hold the patterns they look
      // for as data, and an autofix would rewrite them.
      files: ["packages/config/src/plugins/ivy/**"],
      rules: {
        "ivy/ampersand": "off",
        "ivy/color-literal": "off",
        "ivy/could-not": "off",
        "ivy/ellipsis": "off",
        "ivy/hover-behind-media": "off",
        "ivy/no-raw-element": "off",
        "ivy/transition-all": "off",
      },
    },
    {
      // The workbench is client-only: createRoot renders it, and nothing
      // renders it on a server, so its first render cannot mismatch.
      files: ["apps/site/**"],
      rules: { "dxnter/no-browser-state-in-render": "off" },
    },
  ],
});
