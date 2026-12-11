/**
 * Whether a link goes to a page of this site, for the router to move to,
 * rather than a file such as llms.txt or another site.
 */
export const isSitePage = (href: string) =>
  href.startsWith("/") && !/\.(?:md|txt)$/.test(href);
