import { RuleTester } from "oxlint/plugins-dev";

import { requireFetchSignal } from "./require-fetch-signal.ts";

const options = [{ clients: ["client.fetch"] }];
new RuleTester().run("require-fetch-signal", requireFetchSignal, {
  valid: [
    "await fetch(url, {signal});",
    'fetch(url, {"signal": AbortSignal.timeout(5000)});',
    "fetch(url, init);",
    'fetch(url, {...init, method:"POST"});',
    "fetch(new Request(url, {signal}));",
    "const req = new Request(url, {signal}); fetch(req);",
    "function handle(req: Request) { return fetch(req); }",
    'function serve(fetch) { return fetch("/status"); }',
    'server.fetch("/status");',
    "const window = fake(); window.fetch(url);",
  ].map((code) => ({ code, options, filename: "example.ts" })),
  invalid: [
    "fetch(url);",
    'globalThis.fetch(url, {method:"POST"});',
    'window["fetch"](url, {});',
    "fetch(new Request(url));",
    "fetch(url, {signal: undefined});",
    "fetch(url, {...init, signal: null});",
    'const init = {method:"POST"}; fetch(url, init);',
    "client.fetch(url);",
  ].map((code) => ({ code, options, errors: [{ messageId: "signal" }] })),
});
