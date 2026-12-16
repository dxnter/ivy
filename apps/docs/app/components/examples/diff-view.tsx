import type { DiffToken } from "@dxnter/ui";

// DiffView's fixtures, and a small YAML highlighter that stands in for
// Shiki on this page: it returns the same shape `codeToTokens` does, colored
// with Ivy's syntax tokens.

export const deployBefore = `service: northwind-orders
region: north-1
replicas: 2
image: registry.northwind.test/orders:1.8.2
env:
  LOG_LEVEL: info
  QUEUE: orders-main
  TIMEOUT_SECONDS: 30
health:
  path: /healthz
  interval: 10s
  retries: 3
resources:
  cpu: 500m
  memory: 512Mi
schedule:
  backup: "0 3 * * *"
  report: "0 6 * * 1"
owners:
  - ana.lima
  - theo.park
`;

export const deployAfter = `service: northwind-orders
region: north-1
replicas: 3
image: registry.northwind.test/orders:1.9.0
env:
  LOG_LEVEL: info
  QUEUE: orders-main
  TIMEOUT_SECONDS: 30
health:
  path: /healthz
  interval: 10s
  retries: 3
resources:
  cpu: 500m
  memory: 512Mi
schedule:
  backup: "0 3 * * *"
  report: "0 6 * * 1"
owners:
  - ana.lima
  - theo.park
  - mira.chen
`;

export const policyBefore = `Returns
Items can be returned within 30 days of delivery for a full refund.
Refunds go back to the original card within 10 business days.
Gift cards and custom prints cannot be returned.
Questions go to help@northwind.test.
`;

export const policyAfter = `Returns
Items can be returned within 45 days of delivery for a full refund.
Refunds go back to the original card within 5 business days.
Gift cards cannot be returned. Custom prints can be exchanged once.
Questions go to help@northwind.test.
`;

const property = "var(--ivy-syntax-property)";
const string = "var(--ivy-syntax-string)";
const constant = "var(--ivy-syntax-constant)";
const muted = "var(--ivy-text-muted)";

/** Colors one line of YAML: its key, its punctuation and its value. */
function yamlLine(line: string): Array<DiffToken> {
  const item = /^(\s*)(- )(.*)$/.exec(line);
  if (item) {
    return [
      { content: item[1] ?? "" },
      { content: item[2] ?? "", color: muted },
      { content: item[3] ?? "", color: string },
    ];
  }
  const pair = /^(\s*)([\w.-]+)(:)(\s*)(.*)$/.exec(line);
  if (!pair) {
    return [{ content: line }];
  }
  const value = pair[5] ?? "";
  return [
    { content: pair[1] ?? "" },
    { content: pair[2] ?? "", color: property },
    { content: pair[3] ?? "", color: muted },
    { content: pair[4] ?? "" },
    {
      content: value,
      color: /^[\d.]+$/.test(value) ? constant : string,
    },
  ];
}

/** Colors a YAML file line by line, as `codeToTokens(...).tokens` would. */
export function highlightYaml(code: string): Array<Array<DiffToken>> {
  return code.replace(/\n$/, "").split("\n").map(yamlLine);
}
