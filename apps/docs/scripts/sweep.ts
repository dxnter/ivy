// Sweeps the prerendered site for regressions, after `pnpm build`:
//
//   node scripts/sweep.ts
//
// From the built HTML, with no browser:
// - every same-origin link resolves to a built page or file;
// - every link to a file on GitHub names a file in this repository.
//
// In headless Chrome, every page in light at a desktop width and in dark at
// a phone width, failing on:
// - an uncaught exception;
// - a console error or warning, which is how React reports a hydration
//   mismatch;
// - a same-origin request that fails or answers 4xx or 5xx;
// - a page that never hydrates;
// - a document wider than the viewport.
//
// It needs Chrome: CHROME_PATH, else google-chrome, google-chrome-stable or
// chromium on the PATH, else the macOS app. It exits 1 on any problem.
import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import {
  createReadStream,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { delimiter, extname, join, relative, resolve, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const root = resolve(import.meta.dirname, "../build/client");
const repo = resolve(import.meta.dirname, "../../..");

/** How many pages load at once. */
const concurrency = 6;
/** How long a page may take to load and settle before it fails. */
const pageTimeout = 20_000;
/** How long a page must go without a request or a console message to count
 * as settled, hydration included. */
const quietPeriod = 500;

const modes = [
  { name: "light", width: 1280, height: 900, mobile: false },
  { name: "dark", width: 390, height: 844, mobile: true },
] as const;
type Mode = (typeof modes)[number];

type Kind =
  | "link"
  | "github"
  | "exception"
  | "console"
  | "log"
  | "request"
  | "hydration"
  | "overflow"
  | "timeout"
  | "allowlist";

interface Issue {
  mode: Mode["name"] | "html";
  kind: Kind;
  text: string;
  /** The same-origin path a request issue is about. */
  path?: string;
}

interface Allowed {
  page: string;
  kind: Kind;
  path: string;
  why: string;
}

// Problems a page makes on purpose. Each entry names the page, the kind of
// problem and the path it concerns, and says why it is expected. An entry
// that stops matching fails the sweep, so the list cannot go stale.
const allowlist: Array<Allowed> = [
  {
    // The image fallback example points at an image that does not exist,
    // to show the initials an avatar falls back to.
    page: "/components/avatar",
    kind: "request",
    path: "/missing/theo-park.jpg",
    why: "shows the fallback when an image fails to load",
  },
];

// --- Pages ---------------------------------------------------------------

/** Every built page, as its URL path, from each index.html under the build.
 * The SPA fallback is not a page. */
function listPages(): Array<string> {
  const pages: Array<string> = [];
  for (const entry of readdirSync(root, { recursive: true })) {
    const file = String(entry);
    if (file === "index.html" || file.endsWith(`${sep}index.html`)) {
      const dir = file.slice(0, -"index.html".length).split(sep).join("/");
      pages.push(`/${dir}`.replace(/\/$/, "") || "/");
    }
  }
  return pages.sort();
}

/** The built file a URL path serves: the file itself, or a directory's
 * index.html. */
function resolveBuilt(path: string): string | undefined {
  const file = join(root, path);
  if (file !== root && !file.startsWith(root + sep)) {
    return undefined;
  }
  if (!existsSync(file)) {
    return undefined;
  }
  if (statSync(file).isDirectory()) {
    const index = join(file, "index.html");
    return existsSync(index) ? index : undefined;
  }
  return file;
}

// --- Links, from the built HTML --------------------------------------------

const github =
  /^https:\/\/github\.com\/dxnter\/ivy\/(?:blob|tree)\/main\/(.+)$/;

const entities = new Map([
  ["amp", "&"],
  ["quot", '"'],
  ["apos", "'"],
  ["lt", "<"],
  ["gt", ">"],
]);

function decodeEntities(value: string): string {
  return value.replaceAll(
    /&(#x[\da-f]+|#\d+|[a-z]+);/gi,
    (match, name: string) => {
      if (/^#x/i.test(name)) {
        return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
      }
      if (name.startsWith("#")) {
        return String.fromCodePoint(Number(name.slice(1)));
      }
      return entities.get(name.toLowerCase()) ?? match;
    },
  );
}

interface Anchor {
  href: string;
  inFigure: boolean;
}

/** Every <a href> on a page, and whether it sits inside a <figure>. Script
 * and style bodies and comments are skipped. */
function anchors(html: string): Array<Anchor> {
  const found: Array<Anchor> = [];
  const tags =
    /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<(\/?)([a-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let figures = 0;
  for (const match of html.matchAll(tags)) {
    const [, skipped, closing, name, attributes = ""] = match;
    if (skipped !== undefined || name === undefined) {
      continue;
    }
    const tag = name.toLowerCase();
    if (tag === "figure") {
      figures = Math.max(0, figures + (closing ? -1 : 1));
    } else if (tag === "a" && !closing) {
      const href = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(
        attributes,
      );
      const value = href?.[1] ?? href?.[2] ?? href?.[3];
      if (value !== undefined) {
        found.push({ href: decodeEntities(value), inFigure: figures > 0 });
      }
    }
  }
  return found;
}

function checkLinks(page: string): Array<Issue> {
  const issues: Array<Issue> = [];
  const html = readFileSync(join(root, page, "index.html"), "utf8");
  const seen = new Set<string>();
  for (const { href, inFigure } of anchors(html)) {
    if (seen.has(href)) {
      continue;
    }
    seen.add(href);
    const repoFile = github.exec(href.split(/[?#]/)[0] ?? "")?.[1];
    if (repoFile !== undefined) {
      // The working tree, which in CI is the commit under test.
      if (!existsSync(join(repo, decodeURIComponent(repoFile)))) {
        issues.push({
          mode: "html",
          kind: "github",
          text: `links to ${href}, which is not a file in this repository`,
        });
      }
      continue;
    }
    // Same-origin links are relative or start with one slash; a scheme
    // (https:, mailto:) or two slashes leave the site, and a bare fragment
    // stays on the page.
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(href)) {
      continue;
    }
    const url = new URL(href, `http://site.invalid${page}`);
    if (resolveBuilt(decodeURIComponent(url.pathname)) !== undefined) {
      continue;
    }
    // Every <figure> on this site is an <Example> stage or a <Do>/<Don't>
    // verdict (app/components/example.tsx and do-dont.tsx). Both wrap their
    // children in <LinkProvider navigate={stayOnPage}>, so a link drawn
    // there never navigates: it points into the invented app the example
    // shows, such as /inbox. A broken link anywhere else is a real one.
    if (inFigure) {
      continue;
    }
    issues.push({
      mode: "html",
      kind: "link",
      text: `links to ${href}, which is not a built page or file`,
    });
  }
  return issues;
}

// --- Server ------------------------------------------------------------------

const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".ico", "image/x-icon"],
  [".woff2", "font/woff2"],
  [".txt", "text/plain; charset=utf-8"],
  [".md", "text/markdown; charset=utf-8"],
  [".data", "text/x-script"],
]);

/** Serves the build as a static host would: a file as itself, a directory as
 * its index.html, and a 404 for anything else. */
async function serve(): Promise<{ server: Server; origin: string }> {
  const server = createServer((request, response) => {
    let file: string | undefined;
    try {
      const url = new URL(request.url ?? "/", "http://site.invalid");
      file = resolveBuilt(decodeURIComponent(url.pathname));
    } catch {
      file = undefined;
    }
    if (file === undefined) {
      response.writeHead(404, { "content-type": "text/plain" });
      response.end("Not found");
      return;
    }
    response.writeHead(200, {
      "content-type":
        contentTypes.get(extname(file)) ?? "application/octet-stream",
    });
    createReadStream(file).pipe(response);
  });
  await new Promise<void>((done) => {
    server.listen(0, "127.0.0.1", done);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("Could not read the server's port");
  }
  return { server, origin: `http://127.0.0.1:${address.port}` };
}

// --- Chrome --------------------------------------------------------------

function findChrome(): string {
  if (process.env.CHROME_PATH) {
    return process.env.CHROME_PATH;
  }
  for (const name of ["google-chrome", "google-chrome-stable", "chromium"]) {
    for (const dir of (process.env.PATH ?? "").split(delimiter)) {
      const file = join(dir, name);
      if (dir && existsSync(file)) {
        return file;
      }
    }
  }
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (existsSync(mac)) {
    return mac;
  }
  throw new Error(
    "Could not find Chrome. Set CHROME_PATH, or put google-chrome or chromium on the PATH.",
  );
}

interface RemoteObject {
  type?: string;
  value?: unknown;
  description?: string;
}

/** The parameters of the commands this script sends. */
interface Params {
  url?: string;
  browserContextId?: string;
  targetId?: string;
  flatten?: boolean;
  width?: number;
  height?: number;
  deviceScaleFactor?: number;
  mobile?: boolean;
  features?: Array<{ name: string; value: string }>;
  expression?: string;
  returnByValue?: boolean;
}

/** The fields of the command results this script reads. */
interface Result {
  browserContextId?: string;
  targetId?: string;
  sessionId?: string;
  errorText?: string;
  result?: RemoteObject;
}

/** The events this script listens for, as the DevTools protocol defines
 * them. */
type Event =
  | { method: "Page.loadEventFired" }
  | {
      method: "Runtime.exceptionThrown";
      params: { exceptionDetails: { text: string; exception?: RemoteObject } };
    }
  | {
      method: "Runtime.consoleAPICalled";
      params: { type: string; args: Array<RemoteObject> };
    }
  | {
      method: "Log.entryAdded";
      params: { entry: { source: string; level: string; text: string } };
    }
  | {
      method: "Network.requestWillBeSent";
      params: { requestId: string; request: { url: string } };
    }
  | {
      method: "Network.responseReceived";
      params: { requestId: string; response: { url: string; status: number } };
    }
  | { method: "Network.loadingFinished"; params: { requestId: string } }
  | {
      method: "Network.loadingFailed";
      params: { requestId: string; errorText: string };
    };

type Message =
  | (Event & { id?: undefined; sessionId?: string })
  | {
      id: number;
      method?: undefined;
      result?: Result;
      error?: { message: string };
    };

function parseMessage(data: string): Message {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Message is the part of the DevTools protocol this script reads; the protocol's types are not a dependency.
  return JSON.parse(data) as Message;
}

/** One DevTools connection to the browser; each page is a session on it. */
class Browser {
  #socket: WebSocket;
  #next = 0;
  #pending = new Map<
    number,
    { resolve: (result: Result) => void; reject: (error: Error) => void }
  >();
  #listeners = new Map<string, (event: Event) => void>();

  constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.addEventListener("message", (event) => {
      const message = parseMessage(String(event.data));
      if (message.id !== undefined) {
        const pending = this.#pending.get(message.id);
        this.#pending.delete(message.id);
        if (message.error) {
          pending?.reject(new Error(message.error.message));
        } else {
          pending?.resolve(message.result ?? {});
        }
      } else if (message.sessionId !== undefined) {
        this.#listeners.get(message.sessionId)?.(message);
      }
    });
    socket.addEventListener("close", () => {
      for (const pending of this.#pending.values()) {
        pending.reject(new Error("Chrome closed the DevTools connection"));
      }
      this.#pending.clear();
    });
  }

  static async connect(url: string): Promise<Browser> {
    const socket = new WebSocket(url);
    await new Promise((done, fail) => {
      socket.addEventListener("open", done, { once: true });
      socket.addEventListener("error", fail, { once: true });
    });
    return new Browser(socket);
  }

  send(method: string, params: Params = {}, sessionId?: string) {
    const id = ++this.#next;
    return new Promise<Result>((resolve, reject) => {
      this.#pending.set(id, { resolve, reject });
      this.#socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  listen(sessionId: string, listener: (event: Event) => void): void {
    this.#listeners.set(sessionId, listener);
  }

  unlisten(sessionId: string): void {
    this.#listeners.delete(sessionId);
  }

  close(): void {
    this.#socket.close();
  }
}

async function launch(): Promise<{
  chrome: ChildProcess;
  browser: Browser;
  profile: string;
}> {
  const profile = mkdtempSync(join(tmpdir(), "ivy-sweep-"));
  const chrome = spawn(
    findChrome(),
    [
      "--headless",
      // Chrome picks a free port and writes it to DevToolsActivePort.
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--mute-audio",
      // Pages load side by side; none should be slowed as a background tab.
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      // Ubuntu runners forbid the user namespaces Chrome's sandbox needs.
      // The pages are this site's own.
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  let stderr = "";
  chrome.stderr?.on("data", (chunk: Buffer) => {
    stderr += String(chunk);
  });
  const portFile = join(profile, "DevToolsActivePort");
  const deadline = Date.now() + 20_000;
  while (
    !existsSync(portFile) ||
    !readFileSync(portFile, "utf8").includes("\n")
  ) {
    if (chrome.exitCode !== null || Date.now() > deadline) {
      chrome.kill();
      throw new Error(`Could not start Chrome.\n${stderr}`);
    }
    await sleep(50);
  }
  const [port, path] = readFileSync(portFile, "utf8").split("\n");
  const browser = await Browser.connect(`ws://127.0.0.1:${port}${path}`);
  return { chrome, browser, profile };
}

// --- Visiting a page -----------------------------------------------------

function need(value: string | undefined, what: string): string {
  if (value === undefined) {
    throw new Error(`Chrome returned no ${what}`);
  }
  return value;
}

/** A console call as the console shows it: format directives filled from
 * the arguments that follow. */
function formatConsole(args: Array<RemoteObject>): string {
  const show = (arg: RemoteObject | undefined) =>
    arg === undefined
      ? ""
      : arg.type === "string"
        ? String(arg.value)
        : (arg.description ?? String(arg.value));
  const [first, ...rest] = args;
  let text = show(first);
  if (first?.type === "string") {
    text = text.replaceAll(/%[sdifoOc]/g, (directive) => {
      const arg = rest.shift();
      return directive === "%c" ? "" : show(arg);
    });
  }
  return [text, ...rest.map(show)].join(" ");
}

function firstLines(text: string, count = 2): string {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, count)
    .join(" / ")
    .slice(0, 400);
}

function pathOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname);
}

// Says how far the document overflows and which elements stick out past the
// viewport, innermost first, leaving out those that cannot widen the
// document: inside a scrolling or clipping ancestor, or fixed to the
// viewport. Null when it fits.
const overflowProbe = `(() => {
  const root = document.documentElement;
  const extra = root.scrollWidth - root.clientWidth;
  if (extra <= 0) return null;
  const edge = root.clientWidth + 0.5;
  const contained = (element) => {
    if (getComputedStyle(element).position === "fixed") return true;
    for (let parent = element.parentElement; parent && parent !== root; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.overflowX !== "visible" || style.position === "fixed") return true;
    }
    return false;
  };
  const wide = Array.from(document.body.querySelectorAll("*")).filter((element) => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.right > edge && !contained(element);
  });
  const innermost = wide.filter((element) => !wide.some((other) => other !== element && element.contains(other)));
  const describe = (element) => {
    const text = (element.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 40);
    const label = element.getAttribute("aria-label");
    return "<" + element.localName + (element.id ? "#" + element.id : "") + ">" +
      " to " + Math.round(element.getBoundingClientRect().right) + "px" +
      (label ? " [" + label + "]" : text ? " \\"" + text + "\\"" : "");
  };
  const culprits = innermost.slice(0, 3).map(describe).join("; ");
  return "the document is " + extra + "px wider than the " + root.clientWidth + "px viewport" + (culprits ? ": " + culprits : "");
})()`;

// React Router hydrates the whole document, and React marks the container
// it hydrates.
const hydrationProbe = `Object.keys(document).some((key) => key.startsWith("__reactContainer$"))`;

async function visit(
  browser: Browser,
  origin: string,
  page: string,
  mode: Mode,
): Promise<Array<Issue>> {
  const issues: Array<Issue> = [];
  const add = (kind: Kind, text: string, path?: string) =>
    issues.push({ mode: mode.name, kind, text, ...(path ? { path } : {}) });
  const browserContextId = need(
    (await browser.send("Target.createBrowserContext")).browserContextId,
    "browser context",
  );
  try {
    const targetId = need(
      (
        await browser.send("Target.createTarget", {
          url: "about:blank",
          browserContextId,
        })
      ).targetId,
      "target",
    );
    const sessionId = need(
      (await browser.send("Target.attachToTarget", { targetId, flatten: true }))
        .sessionId,
      "session",
    );
    const send = (method: string, params: Params = {}) =>
      browser.send(method, params, sessionId);

    const requests = new Map<string, string>();
    // A request answered with an error status is reported once, not again
    // when Chrome then abandons it.
    const answered = new Set<string>();
    let loaded = false;
    let lastActivity = Date.now();
    const sameOrigin = (url: string) => url.startsWith(`${origin}/`);

    browser.listen(sessionId, (event) => {
      lastActivity = Date.now();
      switch (event.method) {
        case "Page.loadEventFired": {
          loaded = true;
          break;
        }
        case "Runtime.exceptionThrown": {
          const details = event.params.exceptionDetails;
          add(
            "exception",
            firstLines(details.exception?.description ?? details.text),
          );
          break;
        }
        case "Runtime.consoleAPICalled": {
          const { type, args } = event.params;
          if (type === "error" || type === "warning" || type === "assert") {
            const name = type === "warning" ? "warn" : type;
            add(
              "console",
              `console.${name}: ${firstLines(formatConsole(args))}`,
            );
          }
          break;
        }
        case "Log.entryAdded": {
          const { entry } = event.params;
          // Network entries repeat what the Network events below report.
          if (
            entry.source !== "network" &&
            (entry.level === "error" || entry.level === "warning")
          ) {
            add(
              "log",
              `${entry.level} (${entry.source}): ${firstLines(entry.text)}`,
            );
          }
          break;
        }
        case "Network.requestWillBeSent": {
          requests.set(event.params.requestId, event.params.request.url);
          break;
        }
        case "Network.responseReceived": {
          const { url, status } = event.params.response;
          if (sameOrigin(url) && status >= 400) {
            answered.add(event.params.requestId);
            add("request", `${status} for ${pathOf(url)}`, pathOf(url));
          }
          break;
        }
        case "Network.loadingFinished": {
          requests.delete(event.params.requestId);
          break;
        }
        case "Network.loadingFailed": {
          const url = requests.get(event.params.requestId);
          requests.delete(event.params.requestId);
          if (
            url !== undefined &&
            sameOrigin(url) &&
            !answered.has(event.params.requestId)
          ) {
            add(
              "request",
              `request failed (${event.params.errorText}) for ${pathOf(url)}`,
              pathOf(url),
            );
          }
          break;
        }
        default:
      }
    });

    await Promise.all([
      send("Page.enable"),
      send("Runtime.enable"),
      send("Log.enable"),
      send("Network.enable"),
      send("Emulation.setDeviceMetricsOverride", {
        width: mode.width,
        height: mode.height,
        deviceScaleFactor: mode.mobile ? 2 : 1,
        mobile: mode.mobile,
      }),
      send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-color-scheme", value: mode.name }],
      }),
    ]);
    const { errorText } = await send("Page.navigate", { url: origin + page });
    if (errorText) {
      add("request", `could not load the page: ${errorText}`);
      return issues;
    }

    // Settled: loaded, no request in flight, and nothing logged for a
    // moment. React hydrates within that, and reports a mismatch as it does.
    const deadline = Date.now() + pageTimeout;
    while (
      !loaded ||
      requests.size > 0 ||
      Date.now() - lastActivity < quietPeriod
    ) {
      if (Date.now() > deadline) {
        const waiting = loaded
          ? `${requests.size} requests in flight`
          : "no load event";
        add(
          "timeout",
          `did not settle within ${pageTimeout / 1000}s (${waiting})`,
        );
        return issues;
      }
      await sleep(50);
    }

    const evaluate = async (expression: string) =>
      (await send("Runtime.evaluate", { expression, returnByValue: true }))
        .result?.value;
    if ((await evaluate(hydrationProbe)) !== true) {
      add("hydration", "React never hydrated the page");
    }
    const overflow = await evaluate(overflowProbe);
    if (typeof overflow === "string") {
      add("overflow", overflow);
    }
    browser.unlisten(sessionId);
    return issues;
  } finally {
    await browser
      .send("Target.disposeBrowserContext", { browserContextId })
      .catch(() => {});
  }
}

// --- Run -----------------------------------------------------------------

async function sweep(pages: Array<string>, issues: Map<string, Array<Issue>>) {
  const { server, origin } = await serve();
  const { chrome, browser, profile } = await launch();
  try {
    const jobs = pages.flatMap((page) => modes.map((mode) => ({ page, mode })));
    let next = 0;
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        for (let job = jobs[next++]; job !== undefined; job = jobs[next++]) {
          const { page, mode } = job;
          const found = await visit(browser, origin, page, mode).catch(
            (error: unknown): Array<Issue> => [
              {
                mode: mode.name,
                kind: "timeout",
                text: `the sweep could not visit the page: ${String(error)}`,
              },
            ],
          );
          issues.get(page)?.push(...found);
        }
      }),
    );
  } finally {
    browser.close();
    const exited = new Promise((done) => {
      if (chrome.exitCode === null) {
        chrome.once("exit", done);
      } else {
        done(undefined);
      }
    });
    chrome.kill();
    server.close();
    await exited;
    rmSync(profile, { recursive: true, force: true });
  }
}

/** Takes out the problems the allowlist expects, and adds one for each
 * entry that matched nothing. Returns what it took out, by page. */
function applyAllowlist(
  issues: Map<string, Array<Issue>>,
): Map<string, Array<Issue>> {
  const allowed = new Map<string, Array<Issue>>();
  for (const entry of allowlist) {
    const matches = (issue: Issue) =>
      issue.kind === entry.kind && issue.path === entry.path;
    const list = issues.get(entry.page) ?? [];
    const matched = list.filter(matches);
    if (matched.length === 0) {
      issues.set(entry.page, [
        ...list,
        {
          mode: "html",
          kind: "allowlist",
          text: `the allowlist expects a ${entry.kind} problem with ${entry.path}, and there is none; remove the entry`,
        },
      ]);
      continue;
    }
    issues.set(
      entry.page,
      list.filter((issue) => !matches(issue)),
    );
    allowed.set(entry.page, [
      ...(allowed.get(entry.page) ?? []),
      ...matched.map((issue) => ({
        ...issue,
        text: `${issue.text} (allowed: ${entry.why})`,
      })),
    ]);
  }
  return allowed;
}

const order = { html: 0, light: 1, dark: 2 };

async function main(): Promise<number> {
  if (!existsSync(join(root, "index.html"))) {
    console.error(
      `No build at ${relative(process.cwd(), root)}. Run pnpm build in apps/docs first.`,
    );
    return 1;
  }
  const started = performance.now();
  const pages = listPages();
  const issues = new Map(pages.map((page) => [page, checkLinks(page)]));
  await sweep(pages, issues);
  const allowed = applyAllowlist(issues);

  let failed = 0;
  let problems = 0;
  const byPage = [...issues].sort(([a], [b]) => a.localeCompare(b));
  for (const [page, list] of byPage) {
    const unique = [
      ...new Map(
        list.map((issue) => [`${issue.mode} ${issue.text}`, issue]),
      ).values(),
    ].sort((a, b) => order[a.mode] - order[b.mode]);
    problems += unique.length;
    failed += unique.length > 0 ? 1 : 0;
    console.log(`${unique.length > 0 ? "✗" : "✓"} ${page}`);
    for (const issue of [...unique, ...(allowed.get(page) ?? [])]) {
      console.log(`    ${issue.mode.padEnd(5)}  ${issue.text}`);
    }
  }

  const [light, dark] = modes;
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(
    `\n${pages.length} pages, each in light at ${light.width}px and dark at ${dark.width}px: ` +
      `${pages.length - failed} passed, ${failed} failed with ${problems} ${problems === 1 ? "problem" : "problems"}, in ${seconds}s.`,
  );
  return failed > 0 ? 1 : 0;
}

process.exitCode = await main();
