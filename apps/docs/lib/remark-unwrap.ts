// MDX reads text on its own line inside an element as a paragraph, so
//
//   <Button>
//     Save
//   </Button>
//
// would put a <p>, with the page's paragraph style, inside the button. Oxfmt
// writes short elements that way, so a page cannot avoid it. This plugin
// gives an element whose only child is a paragraph that paragraph's text
// instead, as if it had been written on one line.

interface MdNode {
  type: string;
  children?: Array<MdNode>;
}

function unwrap(node: MdNode) {
  const children = node.children;
  if (children === undefined) {
    return;
  }
  const [only] = children;
  if (
    node.type === "mdxJsxFlowElement" &&
    children.length === 1 &&
    only?.type === "paragraph" &&
    only.children !== undefined
  ) {
    node.children = only.children;
  }
  for (const child of node.children ?? []) {
    unwrap(child);
  }
}

export function remarkUnwrap() {
  return (tree: MdNode) => {
    unwrap(tree);
  };
}
