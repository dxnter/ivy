import type { Item, Node, Root } from "fumadocs-core/page-tree";

/** A sidebar link, as plain data a loader can hand to the page. */
export interface SidebarItem {
  label: string;
  href: string;
  current: boolean;
}

export interface SidebarSection {
  label?: string;
  items: Array<SidebarItem>;
}

/** A tree node's name as text: names come from frontmatter and meta.json. */
const nameOf = (name: Node["name"]): string =>
  typeof name === "string" ? name : "";

/**
 * The sidebar. Top-level pages come first, under "Get started", then a
 * section per top-level folder, its pages listed flat in tree order. A
 * separator in a folder's meta.json, such as `---Forms---`, starts a section
 * of its own, so a long folder reads in groups.
 */
export function sidebarOf(tree: Root, current: string): Array<SidebarSection> {
  const item = (page: Item): SidebarItem => ({
    label: nameOf(page.name),
    href: page.url,
    current: page.url === current,
  });
  const sections: Array<SidebarSection> = [
    {
      label: "Get started",
      items: tree.children.filter((node) => node.type === "page").map(item),
    },
  ];
  const walk = (nodes: ReadonlyArray<Node>) => {
    for (const node of nodes) {
      if (node.type === "separator") {
        sections.push({ label: nameOf(node.name), items: [] });
      } else if (node.type === "page") {
        sections.at(-1)?.items.push(item(node));
      } else if (node.type === "folder") {
        if (node.index) {
          sections.at(-1)?.items.push(item(node.index));
        }
        walk(node.children);
      }
    }
  };
  for (const folder of tree.children) {
    if (folder.type === "folder") {
      sections.push({ label: nameOf(folder.name), items: [] });
      if (folder.index) {
        sections.at(-1)?.items.push(item(folder.index));
      }
      walk(folder.children);
    }
  }
  return sections.filter((section) => section.items.length > 0);
}
