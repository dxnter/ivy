import type { Item, Node, Root } from "fumadocs-core/page-tree";

/** A sidebar link, as plain data a loader can hand to the page. */
export interface SidebarItem {
  label: string;
  href: string;
  current: boolean;
}

export interface SidebarSection {
  label?: string;
  /** The area the section belongs to, a tab in the top bar. */
  area: string;
  items: Array<SidebarItem>;
}

// The site's areas, the tabs in the top bar, by the top-level folder each
// takes. The pages at the top level, Foundations and Patterns are the Guide.
const areaByFolder = new Map([
  ["components", "Components"],
  ["charts", "Charts"],
  ["config", "Config"],
]);

/** The area a page belongs to, from its address. */
const areaOf = (url: string): string =>
  areaByFolder.get(url.split("/")[1] ?? "") ?? "Guide";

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
      area: "",
      items: tree.children.filter((node) => node.type === "page").map(item),
    },
  ];
  const walk = (nodes: ReadonlyArray<Node>) => {
    for (const node of nodes) {
      if (node.type === "separator") {
        sections.push({ label: nameOf(node.name), area: "", items: [] });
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
      sections.push({ label: nameOf(folder.name), area: "", items: [] });
      if (folder.index) {
        sections.at(-1)?.items.push(item(folder.index));
      }
      walk(folder.children);
    }
  }
  return sections.flatMap((section) => {
    const first = section.items[0];
    return first === undefined
      ? []
      : [{ ...section, area: areaOf(first.href) }];
  });
}

/**
 * The top bar's areas, each leading to its first page, the one holding the
 * page being shown current; and the sidebar of that area alone.
 */
export function areasOf(sidebar: Array<SidebarSection>, current: string) {
  const here = areaOf(current);
  const areas: Array<SidebarItem> = [];
  for (const section of sidebar) {
    const first = section.items[0];
    if (first !== undefined && !areas.some((a) => a.label === section.area)) {
      areas.push({
        label: section.area,
        href: first.href,
        current: section.area === here,
      });
    }
  }
  return {
    areas,
    sidebar: sidebar.filter((section) => section.area === here),
  };
}
