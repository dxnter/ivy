const site = "https://ivy.foster.sh/config";

/** Where a rule explains itself: its page on the docs site. */
export function docsUrl(rule: string): string {
  return `${site}/${rule}`;
}
