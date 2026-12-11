import type { CSSProperties } from "react";

type Vars = Readonly<Record<string, string>>;

/** Values as --ivy-* custom properties on an element. */
export function asVars(vars: Vars): CSSProperties {
  return Object.fromEntries(
    Object.entries(vars).map(([name, value]) => [`--ivy-${name}`, value]),
  ) as CSSProperties;
}

/** One value from a token set; a name the set lacks is a bug, so it throws. */
export function tokenValue(vars: Vars, name: string): string {
  const value = vars[name];
  if (value === undefined) {
    throw new Error(`No token named ${name}.`);
  }
  return value;
}

/** Values as --ivy-* custom properties on the root. */
export function rootRule(vars: Vars): string {
  const body = Object.entries(vars)
    .map(([name, value]) => `--ivy-${name}:${value};`)
    .join("");
  return `:root{${body}}`;
}
