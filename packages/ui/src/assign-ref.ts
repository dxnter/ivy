import type { Ref } from "react";

/**
 * Hands an element to a ref of either kind, for a component that keeps its
 * own ref to an element and passes it on to one it was given.
 */
export function assignRef<T>(target: Ref<T> | undefined, node: T | null) {
  if (typeof target === "function") {
    target(node);
  } else if (target != null) {
    target.current = node;
  }
}
