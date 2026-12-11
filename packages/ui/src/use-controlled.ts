import { useState } from "react";

/**
 * A value the caller may control. While `controlled` is undefined the
 * component keeps its own state, starting from `initial`.
 */
export function useControlled<T>(
  controlled: T | undefined,
  initial: T,
): [T, (next: T) => void] {
  const [own, setOwn] = useState(initial);
  return [controlled === undefined ? own : controlled, setOwn];
}
