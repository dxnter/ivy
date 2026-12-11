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

function pagesIn(nodes: ReadonlyArray<Node>): Array<Item> {
  return nodes.flatMap((node) => {
    if (node.type === "page") {
      return [node];
    }
    if (node.type === "folder") {
      return [...(node.index ? [node.index] : []), ...pagesIn(node.children)];
    }
    return [];
  });
}

/**
 * The sidebar: top-level pages first, then one section per top-level
 * folder, every page inside a folder listed flat in tree order.
 */
export function sidebarOf(tree: Root, current: string): Array<SidebarSection> {
  const item = (page: Item): SidebarItem => ({
    label: nameOf(page.name),
    href: page.url,
    current: page.url === current,
  });
  const loose = tree.children.filter((node) => node.type === "page");
  const folders = tree.children.filter((node) => node.type === "folder");
  return [
    { items: loose.map(item) },
    ...folders.map((folder) => ({
      label: nameOf(folder.name),
      items: pagesIn([
        ...(folder.index ? [folder.index] : []),
        ...folder.children,
      ]).map(item),
    })),
  ];
}
