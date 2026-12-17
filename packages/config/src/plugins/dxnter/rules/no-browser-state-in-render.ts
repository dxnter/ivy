import { defineRule } from "@oxlint/plugins";
import type { Context, ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { binding, member } from "../../syntax.ts";

type FunctionNode =
  | ESTree.Function
  | Extract<ESTree.Node, { type: "ArrowFunctionExpression" }>;

/** Globals whose properties describe this browser, this tab or this page. */
const browserObjects = new Set([
  "document",
  "localStorage",
  "location",
  "navigator",
  "screen",
  "sessionStorage",
  "window",
]);
/** Globals read bare, as window's own properties. */
const browserValues = new Set([
  "devicePixelRatio",
  "innerHeight",
  "innerWidth",
]);

/** Calls that return a new value each time, as `object.method`. */
const impureCalls = new Set([
  "Date.now",
  "Math.random",
  "crypto.randomUUID",
  "performance.now",
]);
// react/purity reports the others wherever render runs them, including a
// useMemo callback and a hook's argument, but not in a useState or
// useReducer initializer, and never this one.
const unseenByPurity = "crypto.randomUUID()";

/** The argument of each hook that React calls once, during render. */
const initializerCallbacks = new Map([
  ["useMemo", 0],
  ["useReducer", 2],
  ["useState", 0],
]);
/** The argument of each hook evaluated in render for its first value. */
const initialArguments = new Map([
  ["useReducer", 1],
  ["useRef", 0],
  ["useState", 0],
]);

/**
 * Where a node runs during render: `useState` and `useReducer` initializers
 * are `initializer`, other hook initializers and first values are `hook`,
 * and the rest of the body is `render`.
 */
type Phase = "render" | "hook" | "initializer";

function isFunction(
  node: ESTree.Node | null | undefined,
): node is FunctionNode {
  return (
    node?.type === "FunctionDeclaration" ||
    node?.type === "FunctionExpression" ||
    node?.type === "ArrowFunctionExpression"
  );
}

function enclosingFunction(node: ESTree.Node): FunctionNode | null {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (isFunction(parent)) {
      return parent;
    }
  }
  return null;
}

/** `useState` for `useState(…)` and `React.useState(…)`. */
function hookName(call: ESTree.CallExpression): string | undefined {
  const { callee } = call;
  if (callee.type === "Identifier") {
    return callee.name;
  }
  return callee.type === "MemberExpression" ? member(callee) : undefined;
}

/** The name a function is known by: its own, or the variable it is in. */
function functionName(fn: FunctionNode): string | undefined {
  if (fn.type !== "ArrowFunctionExpression" && fn.id) {
    return fn.id.name;
  }
  let parent = fn.parent;
  // `const Row = memo(function (…) {…})` and `forwardRef` alike.
  if (
    parent?.type === "CallExpression" &&
    parent.arguments[0] === fn &&
    ["memo", "forwardRef"].includes(hookName(parent) ?? "")
  ) {
    parent = parent.parent;
  }
  return parent?.type === "VariableDeclarator" &&
    parent.id.type === "Identifier"
    ? parent.id.name
    : undefined;
}

/** Whether an expression a function returns is, or may be, JSX. */
function isJsx(node: ESTree.Node | null | undefined): boolean {
  switch (node?.type) {
    case "JSXElement":
    case "JSXFragment":
      return true;
    case "ConditionalExpression":
      return isJsx(node.consequent) || isJsx(node.alternate);
    case "LogicalExpression":
      return isJsx(node.left) || isJsx(node.right);
    case "ParenthesizedExpression":
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSNonNullExpression":
      return isJsx(node.expression);
    default:
      return false;
  }
}

/** The function a local name is declared as, in this file. */
function localFunction(
  context: Context,
  callee: ESTree.Node,
): FunctionNode | undefined {
  if (callee.type !== "Identifier") {
    return undefined;
  }
  const definition = binding(context, callee)?.defs[0];
  if (definition?.type === "FunctionName" && isFunction(definition.node)) {
    return definition.node;
  }
  if (
    definition?.type === "Variable" &&
    definition.node.type === "VariableDeclarator" &&
    isFunction(definition.node.init)
  ) {
    return definition.node.init;
  }
  return undefined;
}

interface Read {
  node: ESTree.Node;
  name: string;
  impure: boolean;
  fn: FunctionNode | null;
  // The hook a function such as `Date.now` was handed to, uncalled.
  passedTo?: string;
}

/** Whether a read is reported where it runs, leaving react/purity's own. */
function allowed(read: Read, where: Phase) {
  return (
    !read.impure ||
    where === "initializer" ||
    (where === "hook" && read.name === unseenByPurity)
  );
}

export const noBrowserStateInRender = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "A component or hook reads browser state or a value that changes on every call while it renders, so a prerendered page and the first client render differ.",
      url: docsUrl("no-browser-state-in-render"),
    },
    messages: {
      read: "Reading {{name}} during render makes a prerendered or server-rendered page differ from the first client render: the value flips after hydration, or React reports a mismatch. Read it with useSyncExternalStore and a server snapshot, or in an effect.",
      readVia:
        "{{helper}}() reads {{name}}, and calling it during render makes a prerendered or server-rendered page differ from the first client render: the value flips after hydration, or React reports a mismatch. Read it with useSyncExternalStore and a server snapshot, or in an effect.",
      impure:
        "{{name}} returns a new value on each call, and calling it during render makes a prerendered or server-rendered page differ from the first client render: the value flips after hydration, or React reports a mismatch. Use useId for an id; make any other value with useSyncExternalStore and a server snapshot, or in an effect.",
      impurePassed:
        "{{hook}} calls {{name}} during render, and it returns a new value on each call, so a prerendered or server-rendered page differs from the first client render: the value flips after hydration, or React reports a mismatch. Use useId for an id; make any other value with useSyncExternalStore and a server snapshot, or in an effect.",
      impureVia:
        "{{helper}}() calls {{name}}, which returns a new value on each call, and calling it during render makes a prerendered or server-rendered page differ from the first client render: the value flips after hydration, or React reports a mismatch. Use useId for an id; make any other value with useSyncExternalStore and a server snapshot, or in an effect.",
    },
    schema: [],
  },
  create(context) {
    const reads: Array<Read> = [];
    const calls: Array<{
      node: ESTree.Node;
      helper: FunctionNode;
      name: string;
      // Where the call is, or the hook a function was handed to.
      fn: FunctionNode | null;
      passedTo?: string;
    }> = [];
    const returnsJsx = new Set<FunctionNode>();

    const isUnbound = (node: ESTree.Node) =>
      node.type === "Identifier" && !binding(context, node);

    // A component (a capitalized function that returns JSX) or a hook.
    const isRenderer = (fn: FunctionNode | null): boolean => {
      const name = fn === null ? undefined : functionName(fn);
      if (fn === null || name === undefined) {
        return false;
      }
      return (
        /^use[A-Z0-9]/.test(name) || (/^[A-Z]/.test(name) && returnsJsx.has(fn))
      );
    };

    /** How a node runs during render, or undefined when it does not. */
    const phase = (
      node: ESTree.Node,
      fn: FunctionNode | null,
    ): Phase | undefined => {
      if (isRenderer(fn)) {
        // A hook's first value, such as `useRef(…)`'s, is read in render.
        for (
          let child = node, parent = node.parent;
          parent && parent !== fn;
          child = parent, parent = parent.parent
        ) {
          if (parent.type === "CallExpression") {
            const index = initialArguments.get(hookName(parent) ?? "");
            if (index !== undefined && parent.arguments[index] === child) {
              return "hook";
            }
          }
        }
        return "render";
      }
      const call = fn?.parent;
      if (call?.type !== "CallExpression") {
        return undefined;
      }
      const hook = hookName(call) ?? "";
      if (
        call.arguments[initializerCallbacks.get(hook) ?? -1] !== fn ||
        !isRenderer(enclosingFunction(call))
      ) {
        return undefined;
      }
      return hook === "useMemo" ? "hook" : "initializer";
    };

    const record = (node: ESTree.Node, name: string, impure: boolean) => {
      reads.push({ node, name, impure, fn: enclosingFunction(node) });
    };

    return {
      ReturnStatement(node) {
        const fn = enclosingFunction(node);
        if (fn && isJsx(node.argument)) {
          returnsJsx.add(fn);
        }
      },
      ArrowFunctionExpression(node) {
        if (node.expression && isJsx(node.body)) {
          returnsJsx.add(node);
        }
      },
      MemberExpression(node) {
        const { object } = node;
        if (object.type !== "Identifier" || !isUnbound(object)) {
          return;
        }
        if (browserObjects.has(object.name)) {
          const property = member(node);
          record(
            node,
            property === undefined ? object.name : `${object.name}.${property}`,
            false,
          );
          return;
        }
        const name = `${object.name}.${member(node) ?? ""}`;
        const { parent } = node;
        if (!impureCalls.has(name) || parent.type !== "CallExpression") {
          return;
        }
        if (parent.callee === node) {
          record(parent, `${name}()`, true);
          return;
        }
        // Handed to a hook that calls it during render, as
        // `useState(Date.now)`, which react/purity does not see.
        const hook = hookName(parent) ?? "";
        if (parent.arguments[initializerCallbacks.get(hook) ?? -1] === node) {
          reads.push({
            node,
            name,
            impure: true,
            fn: enclosingFunction(node),
            passedTo: hook,
          });
        }
      },
      Identifier(node) {
        const { parent } = node;
        if (node.name === "matchMedia") {
          if (
            parent.type === "CallExpression" &&
            parent.callee === node &&
            isUnbound(node)
          ) {
            record(parent, "matchMedia()", false);
          }
          return;
        }
        if (
          browserValues.has(node.name) &&
          parent.type !== "TSTypeQuery" &&
          parent.type !== "TSQualifiedName" &&
          !(
            parent.type === "MemberExpression" &&
            parent.property === node &&
            !parent.computed
          ) &&
          !(
            parent.type === "Property" &&
            parent.key === node &&
            !parent.computed &&
            !parent.shorthand
          ) &&
          isUnbound(node)
        ) {
          record(node, node.name, false);
        }
      },
      NewExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "Date" &&
          node.arguments.length === 0 &&
          isUnbound(node.callee)
        ) {
          record(node, "new Date()", true);
        }
      },
      CallExpression(node) {
        // A function of this file, called here or handed to a hook that
        // calls it during render, as `useState(readStored)`.
        const helper = localFunction(context, node.callee);
        if (helper) {
          calls.push({
            node,
            helper,
            name: node.callee.type === "Identifier" ? node.callee.name : "",
            fn: enclosingFunction(node),
          });
        }
        const hook = hookName(node) ?? "";
        const argument = node.arguments[initializerCallbacks.get(hook) ?? -1];
        const passed = argument && localFunction(context, argument);
        if (argument?.type === "Identifier" && passed) {
          calls.push({
            node: argument,
            helper: passed,
            name: argument.name,
            fn: enclosingFunction(node),
            passedTo: hook,
          });
        }
      },
      "Program:exit"() {
        for (const read of reads) {
          if (read.passedTo !== undefined) {
            if (isRenderer(read.fn)) {
              context.report({
                node: read.node,
                messageId: "impurePassed",
                data: { hook: read.passedTo, name: read.name },
              });
            }
            continue;
          }
          const where = phase(read.node, read.fn);
          if (where !== undefined && allowed(read, where)) {
            context.report({
              node: read.node,
              messageId: read.impure ? "impure" : "read",
              data: { name: read.name },
            });
          }
        }
        for (const call of calls) {
          if (isRenderer(call.helper) || call.helper === call.fn) {
            continue;
          }
          let where: Phase | undefined;
          if (call.passedTo !== undefined) {
            where = isRenderer(call.fn)
              ? call.passedTo === "useMemo"
                ? "hook"
                : "initializer"
              : undefined;
          } else {
            where = phase(call.node, call.fn);
          }
          if (where === undefined) {
            continue;
          }
          // react/purity does not follow a call, so a helper's impure call
          // counts in any initializer; in the body it is left alone.
          const inHelper = reads.filter(
            (read) => read.fn === call.helper && read.passedTo === undefined,
          );
          const found =
            inHelper.find((read) => !read.impure) ??
            (where === "render" ? undefined : inHelper[0]);
          if (found) {
            context.report({
              node: call.node,
              messageId: found.impure ? "impureVia" : "readVia",
              data: { helper: call.name, name: found.name },
            });
          }
        }
      },
    };
  },
});
