import { RuleTester } from "oxlint/plugins-dev";

import { noTestSleep } from "./no-test-sleep.ts";

new RuleTester().run("no-test-sleep", noTestSleep, {
  valid: [
    "await page.clock.runFor(200);",
    "await expect(row).toBeVisible();",
    "await new Promise(resolve => requestAnimationFrame(resolve));",
    "setTimeout(refresh, 200);",
    'import {setTimeout as delay} from "node:timers/promises"; function run(delay) { delay(10); }',
    "function run(setTimeout) { return new Promise(done => setTimeout(done, 10)); }",
    "function run() { return new Promise(resolve => setTimeout(refresh, 200)); }",
    {
      code: "await new Promise(done => setTimeout(done, 20));",
      options: [{ timers: false }],
    },
  ],
  invalid: [
    "await page.waitForTimeout(100);",
    'await popup.page()["waitForTimeout"](delay);',
    "await new Promise(done => setTimeout(done, 20));",
    "await new Promise(function (done) { setTimeout(done, 10); });",
    'import {setTimeout as wait} from "node:timers/promises"; await wait(100);',
    'import * as timers from "timers/promises"; await timers.setTimeout(10);',
  ].map((code) => ({ code, errors: [{ messageId: "sleep" }] })),
});
