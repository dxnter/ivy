import type { CSSProperties } from "react";

type Vars = Readonly<Record<string, string>>;

/** Values as --ivy-* custom properties on an element. */
export function asVars(vars: Vars): CSSProperties {
  return Object.fromEntries(
    Object.entries(vars).map(([name, value]) => [`--ivy-${name}`, value]),
  ) as CSSProperties;
}

/** Values as --ivy-* custom properties on the root. */
export function rootRule(vars: Vars): string {
  const body = Object.entries(vars)
    .map(([name, value]) => `--ivy-${name}:${value};`)
    .join("");
  return `:root{${body}}`;
}
