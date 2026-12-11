const readme =
  "https://github.com/dxnter/ivy/blob/main/packages/config/README.md";

/** Where a rule explains itself: its entry in the package README. */
export function docsUrl(plugin: string, rule: string): string {
  return `${readme}#${plugin}${rule}`;
}
