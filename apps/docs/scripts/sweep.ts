// Sweeps the prerendered site for regressions, after `pnpm build`:
//
//   node scripts/sweep.ts
//
// From the built HTML, with no browser:
// - every same-origin link resolves to a built page or file;
// - every link to a file on GitHub names a file in this repository.
//
// With --ci, visit the internal workbench plus the docs pages with
// interactions and the 404. Without it, visit every built docs page.
// Each runs in light and dark at desktop and phone widths, failing on:
// - an uncaught exception;
// - a console error or warning, which is how React reports a hydration
//   mismatch;
// - a same-origin request that fails or answers 4xx or 5xx;
// - a page that never hydrates;
// - a document wider than the viewport;
// - an accessibility violation axe-core finds (the rules are at axeRules).
//
// Then it loads the pages at stabilityPages again, fresh each time, and
// fails when text moves after the first frame:
// - the hydration check notes every visible text element once the HTML is
//   parsed, before React hydrates, and fails when one changes its words,
//   moves more than a pixel down or across, or goes away by the time the
//   page settles, or when text outside a chart appears; on macOS and
//   Windows, on a phone, and with a theme and a package manager stored, and
//   on a phone alone at phoneStabilityPages;
// - the font check loads each page with its web faces blocked and with
//   them, with lines held to their breaks, and fails when text sits more
//   than a pixel apart between the two, or when the page's text runs more
//   than 1% wider or narrower in a fallback face than in its web face.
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
import { fileURLToPath } from "node:url";

import components from "../content/docs/components/meta.json" with { type: "json" };

const workbench = resolve(import.meta.dirname, "../../site/dist/sweep");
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
  { name: "light", theme: "light", width: 1280, height: 900, mobile: false },
  { name: "dark", theme: "dark", width: 1280, height: 900, mobile: false },
  {
    name: "light-phone",
    theme: "light",
    width: 390,
    height: 844,
    mobile: true,
  },
  { name: "dark-phone", theme: "dark", width: 390, height: 844, mobile: true },
] as const;
const additionalModes = [
  {
    name: "small-light",
    theme: "light",
    width: 320,
    height: 720,
    mobile: true,
  },
  { name: "small-dark", theme: "dark", width: 320, height: 720, mobile: true },
  {
    name: "tablet-light",
    theme: "light",
    width: 768,
    height: 1024,
    mobile: false,
  },
  {
    name: "tablet-dark",
    theme: "dark",
    width: 768,
    height: 1024,
    mobile: false,
  },
  {
    name: "wide-light",
    theme: "light",
    width: 1440,
    height: 960,
    mobile: false,
  },
  { name: "wide-dark", theme: "dark", width: 1440, height: 960, mobile: false },
] as const;
type Mode = (typeof modes)[number] | (typeof additionalModes)[number];

type Kind =
  | "link"
  | "github"
  | "exception"
  | "console"
  | "log"
  | "request"
  | "interaction"
  | "hydration"
  | "overflow"
  | "timeout"
  | "axe"
  | "allowlist"
  | "stability"
  | "fonts";

interface Issue {
  /** The mode or load it was found in, or "html". */
  mode: string;
  kind: Kind;
  text: string;
  /** The same-origin path a request issue is about. */
  path?: string;
  /** The axe rule an axe issue breaks, and the allowlist selectors its
   * element matches. */
  rule?: string;
  matches?: Array<string>;
}

type Allowed = { page: string; why: string } & (
  | { kind: "request"; path: string }
  | { kind: "axe"; rule: string; element: string }
);

// Pages whose examples draw a whole app screen in an AppShell: its <main>
// sits inside the site's own, and its nav repeats the name "Main".
const shellPages = [
  "/components/app-shell",
  "/patterns/error-page",
  "/patterns/filtered-table",
  "/patterns/first-run",
  "/patterns/list-detail",
  "/patterns/settings",
  "/patterns/notifications",
  "/components/table-of-contents",
];

// An address with no page. The host answers it with 404.html, the app's
// shell, which starts the app and shows its not-found page.
const missingPage = "/no-page-at-this-address";

// Problems a page makes on purpose. Each entry names the page, the kind of
// problem and what it concerns, and says why it is expected: for a request,
// the path it asks for; for axe, the rule and a CSS selector the element it
// flags must match. Every <figure> on the site is an <Example> stage or a
// <Do>/<Don't> verdict, so "figure …" keeps an entry to what an example
// draws. An entry that stops matching fails the sweep, so the list cannot go
// stale.
const docsAllowlist: Array<Allowed> = [
  {
    page: missingPage,
    kind: "request",
    path: missingPage,
    why: "an address with no page is answered with a 404",
  },
  {
    page: missingPage,
    kind: "request",
    path: `${missingPage}.data`,
    why: "the app asks for the page's data, which does not exist",
  },
  {
    // The image fallback example points at an image that does not exist,
    // to show the initials an avatar falls back to.
    page: "/components/avatar",
    kind: "request",
    path: "/missing/theo-park.jpg",
    why: "shows the fallback when an image fails to load",
  },
  ...shellPages.flatMap((page): Array<Allowed> => [
    {
      page,
      kind: "axe",
      rule: "landmark-main-is-top-level",
      element: "figure main",
      why: "an example draws a whole app screen, with its own main",
    },
    {
      page,
      kind: "axe",
      rule: "landmark-no-duplicate-main",
      // axe flags one of the two: the example's main, or the site's.
      element: "main",
      why: "an example draws a whole app screen, with its own main",
    },
    {
      page,
      kind: "axe",
      rule: "landmark-unique",
      element: "main, figure nav",
      why: "each example of a whole app screen has a main and a nav named Main",
    },
  ]),
  {
    page: "/components/pagination",
    kind: "axe",
    rule: "landmark-unique",
    element: 'figure nav[aria-label="Pagination"]',
    why: "each example keeps Pagination's default name, as one page of an app would",
  },
  {
    page: "/components/breadcrumbs",
    kind: "axe",
    rule: "landmark-unique",
    element: 'figure nav[aria-label="Breadcrumbs"]',
    why: "each example keeps Breadcrumbs' default name, as one page of an app would",
  },
  {
    page: "/components/split-view",
    kind: "axe",
    rule: "landmark-unique",
    element: 'figure section[aria-label="Message"]',
    why: "each example keeps the same list and message, as one page of an app would",
  },
  {
    // The first example sits under the page's h1, before any h2, and shows
    // the component's own heading level: h3, as under a section's heading.
    // Accordion's level is Base UI's, and takes no prop.
    page: "/components/accordion",
    kind: "axe",
    rule: "heading-order",
    element: "figure h3",
    why: "the first example shows a row's own h3 under the page's h1",
  },
  {
    page: "/components/card",
    kind: "axe",
    rule: "heading-order",
    element: "figure h3",
    why: "the first example shows a card title's default h3 under the page's h1",
  },
  {
    page: "/components/event-timeline",
    kind: "axe",
    rule: "heading-order",
    element: "figure h3",
    why: "the first example shows a group's default h3 under the page's h1",
  },
  {
    // WCAG 1.4.3 exempts the text of an inactive component; a disabled
    // TagInput's entries are spans, so axe cannot tell.
    page: "/components/tag-input",
    kind: "axe",
    rule: "color-contrast",
    element: "figure [data-disabled] [data-tag-input] span",
    why: "shows a disabled field's entries, drawn in the disabled color",
  },
  {
    // WCAG 1.4.3 exempts the text of an inactive component; the label is a
    // span beside the disabled remove button, so axe cannot tell.
    page: "/components/chips",
    kind: "axe",
    rule: "color-contrast",
    element: 'figure ul[aria-label="Applied labels"] span',
    why: "shows a disabled chip, drawn at half strength",
  },
  {
    // DataTable dims the rows it shows while new ones load (aria-busy).
    page: "/components/data-table",
    kind: "axe",
    rule: "color-contrast",
    element: 'figure [aria-label="Orders, refreshing"] tbody *',
    why: "shows stale rows dimmed while new ones load",
  },
  {
    // LaneChart draws a bar's name twice: once in the planned part's color,
    // and again clipped (clip-path) to the done part, in the color that reads
    // on that fill. axe ignores the clip and measures the second copy against
    // the planned part behind it.
    page: "/charts/lane-chart",
    kind: "axe",
    rule: "color-contrast",
    element: "span[data-mark] > span[aria-hidden]",
    why: "draws a bar's name over its done part, clipped to that part",
  },
  {
    page: "/foundations/color",
    kind: "axe",
    rule: "color-contrast",
    element: '[style*="--ivy-text-disabled"]',
    why: "a swatch sets a sample in the disabled text color, which is low contrast by design",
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
function resolveBuilt(path: string, directory = root): string | undefined {
  const file = join(directory, path);
  if (file !== directory && !file.startsWith(directory + sep)) {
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
  /^https:\/\/github\.com\/dxnter\/ivy\/(?:blob|tree|edit)\/main\/(.+)$/;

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

// Keep the scripted interactions in every run, even on a version bump.
const interactions = {
  palette: "/components/command-palette",
  heatmap: "/charts/heatmap",
  combobox: "/components/combobox",
  header: "/components/page-header",
  filters: "/patterns/filtered-table",
  dialog: "/components/dialog",
  toast: "/components/toast",
};

// Use the same families as the docs sidebar. A missing entry must fail
// the sweep instead of silently leaving a component out of CI.
export function workbenchGroups(pages: Array<string>) {
  const groups = new Map<string, Array<string>>();
  let group = "";
  for (const item of components.pages) {
    if (item.startsWith("---")) {
      group =
        "/workbench/" + item.slice(3, -3).toLowerCase().replaceAll(" ", "-");
      groups.set(group, []);
    } else {
      groups.get(group)?.push("components/" + item);
    }
  }
  const expected = pages.flatMap((page) =>
    page.startsWith("/components/") ? [page.slice(1)] : [],
  );
  if ([...groups.values()].flat().sort().join() !== expected.sort().join()) {
    throw new Error("Component pages and sidebar entries differ");
  }
  groups.set(
    "/workbench/charts",
    pages.flatMap((page) => {
      if (page === "/charts") {
        return ["charts/index"];
      }
      return page.startsWith("/charts/") && page !== "/charts/formatting"
        ? [page.slice(1)]
        : [];
    }),
  );
  return groups;
}

// Keep each exception within its own example when several share a page.
// The workbench gives every component an h2, so the exceptions for an h3
// following the article title do not apply here.
function workbenchAllowlist(groups: Map<string, Array<string>>) {
  const entries: Array<Allowed> = [];
  for (const [page, examples] of groups) {
    for (const entry of docsAllowlist) {
      const name = entry.page.slice(1);
      if (!examples.includes(name)) {
        continue;
      }
      if (entry.kind === "request") {
        entries.push({ ...entry, page });
      } else if (
        entry.rule === "landmark-no-duplicate-main" &&
        name !== "components/app-shell"
      ) {
        // axe names a second main once per page. In a group, AppShell's own
        // examples come first and take that one.
        continue;
      } else if (entry.rule !== "heading-order") {
        const scope = `[data-page="${name}"]`;
        // axe can flag the outer main when example screens have their own.
        const outer =
          name === "components/app-shell" && entry.element.startsWith("main")
            ? "#root > main, "
            : "";
        // The wider workbench also shows both of the repeated list panes.
        const element =
          name === "components/split-view"
            ? `${entry.element}, figure section[aria-label="Messages"]`
            : entry.element;
        entries.push({
          ...entry,
          page,
          element: `${outer}${scope} :is(${element})`,
        });
      }
    }
  }
  return entries;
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
      const path = decodeURIComponent(url.pathname);
      file = path.startsWith("/workbench/")
        ? resolveBuilt(path.slice("/workbench/".length), workbench)
        : resolveBuilt(path);
    } catch {
      file = undefined;
    }
    if (file === undefined) {
      // A static host answers an address with no file with 404.html, the
      // app's shell; a missing file, such as an image, gets plain text.
      const shell = join(root, "404.html");
      if (extname(request.url ?? "") === "" && existsSync(shell)) {
        response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
        createReadStream(shell).pipe(response);
        return;
      }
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
  enabled?: boolean;
  type?: string;
  key?: string;
  x?: number;
  y?: number;
  button?: string;
  clickCount?: number;
  text?: string;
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
  awaitPromise?: boolean;
  userAgent?: string;
  platform?: string;
  userAgentMetadata?: Record<string, string | boolean>;
  acceptLanguage?: string;
  urls?: Array<string>;
  source?: string;
}

/** The fields of the command results this script reads. */
interface Result {
  browserContextId?: string;
  targetId?: string;
  sessionId?: string;
  errorText?: string;
  result?: RemoteObject;
  exceptionDetails?: { text: string; exception?: RemoteObject };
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

// --- Accessibility -------------------------------------------------------

// axe-core is injected into each settled page and run on the whole document,
// in both modes: contrast changes with the theme, and the phone width swaps
// the sidebar for a menu.
const axeSource = readFileSync(
  fileURLToPath(import.meta.resolve("axe-core/axe.min.js")),
  "utf8",
);

// The WCAG 2.0, 2.1 and 2.2 rules at levels A and AA, which are what the
// site and every Ivy component owe a reader. Then axe's best practices,
// which hold the rules a screen-reader user meets first on a page of docs:
// one main landmark and one h1, headings that do not skip a level, unique
// landmark names, named dialogs, nothing scrollable that a keyboard cannot
// reach. AAA rules are left out: they are not a bar Ivy sets. Experimental
// rules are left out too: axe itself does not call them settled.
const axeTags = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
  "best-practice",
];

/** Rules in those tags that this site turns off, each with why. */
const axeRulesOff: Record<string, string> = {};

interface AxeNode {
  target: Array<string | Array<string>>;
  html: string;
  failureSummary?: string;
  matches: Array<string>;
}

interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  nodes: Array<AxeNode>;
}

/** Runs axe on the page, and says which of `selectors` each flagged element
 * matches. */
const axeRun = (selectors: Array<string>) => `(async () => {
  const selectors = ${JSON.stringify(selectors)};
  const { violations } = await axe.run(document, {
    runOnly: { type: "tag", values: ${JSON.stringify(axeTags)} },
    rules: ${JSON.stringify(Object.fromEntries(Object.keys(axeRulesOff).map((rule) => [rule, { enabled: false }])))},
    resultTypes: ["violations"],
  });
  const matching = (target) => {
    const element = target.length === 1 && typeof target[0] === "string"
      ? document.querySelector(target[0])
      : null;
    return element === null ? [] : selectors.filter((selector) => element.matches(selector));
  };
  return violations.map(({ id, impact, help, nodes }) => ({
    id, impact, help,
    nodes: nodes.map(({ target, html, failureSummary }) => ({
      target, html, failureSummary, matches: matching(target),
    })),
  }));
})()`;

function parseViolations(value: unknown): Array<AxeViolation> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- axeRun returns this shape; axe-core's own types describe the library, not a value passed back over the DevTools protocol.
  return (Array.isArray(value) ? value : []) as Array<AxeViolation>;
}

/** An element as axe names it: a selector, with " >>> " stepping into a
 * shadow root or a frame. */
function selector(target: AxeNode["target"]): string {
  return target
    .map((part) => (Array.isArray(part) ? part.join(" >>> ") : part))
    .join(" >>> ");
}

/** The first line of axe's reason, which for contrast holds the ratio and
 * the colors. */
function reason(node: AxeNode): string {
  const lines = (node.failureSummary ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(
      (line) => line && !/^Fix (?:any|all) of the following:$/.test(line),
    );
  return lines[0] ?? "";
}

function snippet(html: string): string {
  const flat = html.replaceAll(/\s+/g, " ").trim();
  return flat.length > 160 ? `${flat.slice(0, 159)}…` : flat;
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
  allowlist: Array<Allowed>,
  examples?: Array<string>,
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
      send("Emulation.setTouchEmulationEnabled", { enabled: mode.mobile }),
      send("Emulation.setDeviceMetricsOverride", {
        width: mode.width,
        height: mode.height,
        deviceScaleFactor: mode.mobile ? 2 : 1,
        mobile: mode.mobile,
      }),
      send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-color-scheme", value: mode.theme }],
      }),
    ]);
    const path = examples
      ? "/workbench/sweep.html#" + examples.join(",")
      : page;
    const { errorText } = await send("Page.navigate", { url: origin + path });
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

    const evaluate = async (expression: string) => {
      const { result, exceptionDetails } = await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
      });
      if (exceptionDetails) {
        add(
          "exception",
          firstLines(
            exceptionDetails.exception?.description ?? exceptionDetails.text,
          ),
        );
      }
      return result?.value;
    };
    if (examples) {
      const rendered = await evaluate(
        `Array.from(document.querySelectorAll("section[data-page]")).filter(s => s.querySelector("figure")).map(s => s.dataset.page).join(",")`,
      );
      if (rendered !== examples.join(",")) {
        add(
          "hydration",
          `Expected examples from ${examples.join(", ")}, rendered ${String(rendered)}`,
        );
      }
    } else if ((await evaluate(hydrationProbe)) !== true) {
      add("hydration", "React never hydrated the page");
    }
    if (
      page === missingPage &&
      (await evaluate(`document.querySelector("h1")?.textContent`)) !==
        "This page does not exist"
    ) {
      add("hydration", "the not-found page did not show");
    }
    const overflow = await evaluate(overflowProbe);
    if (typeof overflow === "string") {
      add("overflow", overflow);
    }
    // Exercise the state behind a trigger. Hydration alone misses failures
    // that only surface when an overlay mounts.
    const click = async (label: string) => {
      const found = await evaluate(`(() => {
        const button = Array.from(document.querySelectorAll("button")).find(
          b => b.innerText.trim() === ${JSON.stringify(label)} && b.getClientRects().length);
        if (!button) return false;
        button.focus();
        button.click();
        return true;
      })()`);
      if (!found) {
        add("interaction", `Missing trigger: ${label}`);
      }
    };
    const expectVisible = async (expression: string, message: string) => {
      const until = Date.now() + 2000;
      while (Date.now() < until) {
        if (await evaluate(expression)) {
          return;
        }
        await sleep(50);
      }
      add("interaction", message);
    };
    const press = async (key: string) => {
      await send("Input.dispatchKeyEvent", { type: "keyDown", key });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key });
    };
    if (page === interactions.palette) {
      await click("Open command palette");
      await expectVisible(
        'document.querySelector("[role=dialog]")?.innerText.includes("Dashboard")',
        "Palette did not open",
      );
      await expectVisible(
        String.raw`document.activeElement?.matches("[aria-label=\"Search commands\"]")`,
        "Search did not receive focus",
      );
      await send("Input.insertText", { text: "Assign to" });
      await expectVisible(
        'document.querySelector("[role=dialog]")?.innerText.includes("Assign to") && !document.querySelector("[role=dialog]")?.innerText.includes("Dashboard")',
        "Search did not filter commands",
      );
      await press("Enter");
      await expectVisible(
        '!!document.querySelector("button[aria-label^=Back]") && document.querySelector("[role=dialog]")?.innerText.includes("Ana Lima")',
        "Command page did not open",
      );
      await press("Backspace");
      await expectVisible(
        '!document.querySelector("[role=dialog] button[aria-label^=Back]")',
        "Back did not return to commands",
      );
      await press("Escape");
      await expectVisible(
        'document.activeElement?.innerText.trim()==="Open command palette"',
        "Focus did not return to the palette trigger",
      );
      await click("Open command palette");
      await expectVisible(
        'document.querySelector("[role=dialog]")?.innerText.includes("Dashboard")',
        "Palette could not reopen",
      );
      await expectVisible(
        'document.activeElement?.getAttribute("aria-label")==="Search commands"',
        "Search did not regain focus",
      );
      await send("Input.insertText", { text: "New document" });
      await expectVisible(
        'document.querySelector("[role=dialog]")?.innerText.includes("New document") && !document.querySelector("[role=dialog]")?.innerText.includes("Dashboard")',
        "Second query did not apply",
      );
      await press("Enter");
      await expectVisible(
        '!document.querySelector("[role=dialog] input") && document.activeElement?.innerText.trim()==="Open command palette" && Array.from(document.querySelectorAll("[role=status],[role=alert],[data-type]")).some(el=>el.innerText.includes("New document"))',
        "Command did not run",
      );
    } else if (page === interactions.heatmap) {
      const grid = `document.querySelector('table[aria-label="Visits by entrance"]')`;
      const fits = await evaluate(`(() => {
        const table = ${grid};
        const headers = table?.querySelectorAll('th[scope=row]');
        if (!headers?.length || table.scrollWidth > table.parentElement.clientWidth) return false;
        return Array.from(headers).every(header => {
          const range = document.createRange();
          range.selectNodeContents(header);
          return range.getClientRects().length === 1;
        });
      })()`);
      if (!fits) {
        add(
          "interaction",
          "The weekly heatmap overflows or splits a short row label",
        );
      }
      await evaluate(`${grid}?.querySelector("[data-mark]")?.focus()`);
      await press("End");
      await expectVisible(
        `document.activeElement?.getAttribute("aria-label")==="North, Sun, 0"`,
        "End did not reach the observed zero",
      );
      await press("ArrowDown");
      await expectVisible(
        `document.activeElement?.getAttribute("aria-label")==="East, Sun, No reading"`,
        "Moving down did not identify the missing cell",
      );
    } else if (page === interactions.combobox) {
      if (mode.mobile) {
        const hit = await evaluate(`(()=>{
       const clear=Array.from(document.querySelectorAll('button[aria-label="Clear all"]')).find(b=>b.getClientRects().length);
       const trigger=clear?.parentElement.querySelector('[aria-label="Show options"]');
       if(!clear || !trigger)return false;
       clear.scrollIntoView({block:"center"});
       const a=clear.getBoundingClientRect(),b=trigger.getBoundingClientRect();
       const hits=(button,x,y)=>button.contains(document.elementFromPoint(x,y));
       return a.width>=44 && a.height>=44 && b.width>=44 && b.height>=44 && a.right<=b.left &&
         hits(clear,a.right-1,a.top+22) && hits(trigger,b.left+1,b.top+22);
     })()`);
        if (!hit) {
          add(
            "interaction",
            "Clear and Show options need separate 44px targets",
          );
        }
      }
      const directory = `document.querySelector('input[placeholder="Search the directory"]')`;
      await evaluate(
        `${directory}.scrollIntoView({block:"center",behavior:"instant"});${directory}.focus()`,
      );
      await send("Input.insertText", { text: "offline" });
      const retry = `Array.from(document.querySelectorAll("button")).find(b=>b.innerText.trim()==="Retry search")`;
      await expectVisible(
        `(${retry}) != null && ${directory}.getAttribute("aria-expanded")==="false" && !document.querySelector('[role=listbox]')`,
        "Directory lookup did not offer a retry",
      );
      const point = await evaluate(`(()=>{
        const button=${retry};
        if(!button)return null;
        const rect=button.getBoundingClientRect(), x=rect.x+rect.width/2,y=rect.y+rect.height/2;
        return button.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
      })()`);
      if (!point) {
        add("interaction", "Retry search is covered or missing");
      } else {
        for (const type of ["mousePressed", "mouseReleased"]) {
          await send("Input.dispatchMouseEvent", {
            type,
            ...point,
            button: "left",
            clickCount: 1,
          });
        }
        await expectVisible(
          `document.activeElement===${directory} && ${directory}.value==="offline" && ${directory}.getAttribute("aria-expanded")==="true" && ! (${retry}) && document.body.innerText.includes("No matches.")`,
          "Retry did not return to the same query with fresh results",
        );
        await press("Escape");
        await expectVisible(
          `!document.querySelector('[role=listbox]')`,
          "Escape left the results open",
        );
      }
    } else if (page === interactions.header && !mode.mobile) {
      await evaluate(
        `(()=>{const group=document.querySelector('[aria-label="Report actions"]');group.querySelector('[data-action="print"] button').focus();group.style.width="205px";})()`,
      );
      await expectVisible(
        'document.activeElement?.innerText.trim()==="More"',
        "Resize lost the action with focus",
      );
      await evaluate(
        `document.querySelector('[aria-label="Report actions"]').style.removeProperty("width")`,
      );
      await expectVisible(
        '!!document.activeElement?.closest("[data-action]")',
        "Widening lost focus on More",
      );
    } else if (page === interactions.filters && mode.mobile) {
      await click("Filters (1)");
      await expectVisible(
        'document.querySelector("[role=dialog]")?.innerText.includes("is not")',
        "Phone filters lost the exclusion",
      );
      await click("Add status filter");
      await expectVisible(
        `document.querySelectorAll('[role=dialog] [aria-label="Status filter"]').length===2`,
        "Second condition did not appear",
      );
      await click("Reset");
      await expectVisible(
        `!document.querySelector('[role=dialog] [aria-label="Status filter"]')`,
        "Reset left a condition behind",
      );
    } else if (page === interactions.toast) {
      await click("Rename project");
      await expectVisible(
        `(() => {
          const dismiss = document.querySelector('button[aria-label="Dismiss"]');
          const toast = dismiss?.closest('[role="dialog"]');
          const title = document.getElementById(toast?.getAttribute("aria-labelledby"));
          if (!title || !dismiss) return false;
          const center = element => {
            const { top, height } = element.getBoundingClientRect();
            return top + height / 2;
          };
          return Math.abs(center(title) - center(dismiss)) <= 1;
        })()`,
        "Toast title is not centered with its dismiss button",
      );
    } else if (page === interactions.dialog) {
      await click("Invite people");
      await expectVisible(
        'document.querySelector("[role=dialog]")?.innerText.includes("Review invites")',
        "Invite dialog did not open",
      );
      await click("Review invites");
      await expectVisible(
        'document.body.innerText.includes("Send 2 invites?")',
        "Nested dialog did not open",
      );
    }
    // Measure settled surfaces, never a frame partway through a fade.
    await send("Runtime.evaluate", {
      expression: `Promise.allSettled(document.getAnimations().filter(a=>a.playState==="running" && a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished))`,
      awaitPromise: true,
    });
    // What axe itself does is not the page's doing.
    browser.unlisten(sessionId);

    await send("Runtime.evaluate", { expression: axeSource });
    const selectors = allowlist.flatMap((entry) =>
      entry.kind === "axe" && entry.page === page ? [entry.element] : [],
    );
    const ran = await send("Runtime.evaluate", {
      expression: axeRun(selectors),
      awaitPromise: true,
      returnByValue: true,
    });
    if (ran.exceptionDetails) {
      const { exception, text } = ran.exceptionDetails;
      add(
        "axe",
        `axe could not run: ${firstLines(exception?.description ?? text)}`,
      );
      return issues;
    }
    for (const { id, impact, help, nodes } of parseViolations(
      ran.result?.value,
    )) {
      for (const node of nodes) {
        const target = selector(node.target);
        issues.push({
          mode: mode.name,
          kind: "axe",
          rule: id,
          matches: node.matches,
          text:
            `axe ${id} (${impact ?? "no impact"}): ${help}\n` +
            `          at ${target}\n` +
            `          ${snippet(node.html)}` +
            (reason(node) ? `\n          ${reason(node)}` : ""),
        });
      }
    }
    return issues;
  } finally {
    await browser
      .send("Target.disposeBrowserContext", { browserContextId })
      .catch(() => {});
  }
}

// --- Load stability ------------------------------------------------------

// Nothing on a page may move or change its words once it has first painted:
// not when React hydrates it, and not when the web faces replace their
// fallbacks. Two checks hold the site to that, on the pages below: the shell
// with its sidebar scrolled deep, install commands, code, a table and a
// chart.
export const stabilityPages = [
  "/",
  "/installation",
  "/components/button",
  "/components/data-table",
  "/components/skeleton",
  "/charts/trend-chart",
];

// Components that lay out differently on a phone, checked on a phone alone
// to keep the sweep short: FilterBar folds its filters into a sheet,
// SplitView stacks its panes, CopyField shows Share where the browser can
// share, and a horizontal Card keeps room for its picture.
export const phoneStabilityPages = [
  "/components/filter-bar",
  "/components/split-view",
  "/components/copy-field",
  "/components/card",
];

/** Browsers as a page sees them: the user agent and the platform its
 * scripts read, so the shortcut hints and the platform mark follow. */
const agents = {
  mac: {
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
    platform: "MacIntel",
    userAgentMetadata: {
      platform: "macOS",
      platformVersion: "15.0.0",
      architecture: "arm",
      model: "",
      mobile: false,
    },
  },
  windows: {
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
    platform: "Win32",
    userAgentMetadata: {
      platform: "Windows",
      platformVersion: "15.0.0",
      architecture: "x86",
      model: "",
      mobile: false,
    },
  },
  android: {
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
    platform: "Linux armv8l",
    userAgentMetadata: {
      platform: "Android",
      platformVersion: "14.0.0",
      architecture: "arm",
      model: "Pixel 8",
      mobile: true,
    },
  },
} as const;

interface Load {
  name: string;
  agent: keyof typeof agents;
  width: number;
  height: number;
  mobile: boolean;
  /** What a reader chose on an earlier visit, in localStorage. */
  stored?: Record<string, string>;
  /** A style sheet the page gets once its HTML is parsed. */
  css?: string;
}

const desktop = { width: 1280, height: 900, mobile: false };
const phone = { width: 390, height: 844, mobile: true };

/** The loads the hydration check runs: macOS, where shortcuts read ⌘,
 * Windows, a phone, and a reader who chose a theme and a package manager. */
const phoneLoad: Load = { name: "android", agent: "android", ...phone };

const hydrationLoads: Array<Load> = [
  { name: "mac", agent: "mac", ...desktop },
  { name: "windows", agent: "windows", ...desktop },
  phoneLoad,
  {
    name: "stored",
    agent: "mac",
    ...desktop,
    stored: { "ivy-docs-theme": "dark", "ivy-docs:package-manager": "npm" },
  },
];

// A fallback face can match its web face's height exactly but its width
// only on average: over a page's text the two differ by up to half a
// percent, and a line within that of its edge breaks a word earlier in one
// face than the other. The font check holds every line and flex row to the
// breaks the HTML gives it, so what it compares is what the fallback's
// metrics decide, and checks the widths apart, against widthTolerance.
const heldWrapping =
  "*, *::before, *::after { text-wrap-mode: nowrap !important; flex-wrap: nowrap !important; }";

/** The widths the font check compares the fallback faces with the web
 * faces at. */
const fontLoads: Array<Load> = [
  { name: "fonts", agent: "mac", ...desktop, css: heldWrapping },
  { name: "fonts-phone", agent: "android", ...phone, css: heldWrapping },
];

/** How far, as a fraction, a page's text may run wider or narrower in a
 * fallback face than in its web face. */
export const widthTolerance = 0.01;

/** A visible element with words of its own, where it is in the document. */
export interface Placed {
  text: string;
  top: number;
  /** From the start of the page, in the hydration check; absent in the font
   * check, which compares lines held to their breaks. */
  left?: number;
  /** Drawn inside an `<svg>`, as a chart's marks and labels are, or
   * visually hidden, read by a screen reader alone. */
  quiet?: boolean;
  where: string;
}

/** An element seen at first paint, and how it is once the page settled:
 * null when it is gone or hidden. */
export interface Followed extends Placed {
  textNow: string | null;
  topNow: number | null;
  leftNow?: number | null;
}

// Runs before the page's own scripts. Once the HTML is parsed, before any
// module script runs and so before React hydrates, it notes every visible
// element with words of its own and where it is; the sweep asks again once
// the page has settled.
const textProbe = String.raw`(() => {
  const own = (element) => {
    let text = "";
    for (const node of element.childNodes) if (node.nodeType === 3) text += node.data;
    return text.replace(/\s+/g, " ").trim();
  };
  const visible = (element) => element.getClientRects().length > 0 &&
    element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const where = (element, text) => "<" + element.localName + "> \"" + text.slice(0, 40) + "\"";
  const read = () => {
    const found = [];
    for (const element of document.body ? document.body.querySelectorAll("*") : []) {
      if (element.closest("script, style, noscript, template")) continue;
      const text = own(element);
      if (!text || !visible(element)) continue;
      const box = element.getBoundingClientRect();
      found.push({ element, text, top: Math.round((box.top + scrollY) * 10) / 10, left: Math.round((box.left + scrollX) * 10) / 10 });
    }
    return found;
  };
  const probe = (window.__ivyLoad = { first: [], styled: false });
  const quiet = (element) => {
    const box = element.getBoundingClientRect();
    return element.closest("svg") !== null || box.width <= 1 || box.height <= 1;
  };
  probe.placed = () => read().map(({ element, text, top, left }) => ({ text, top, left, quiet: quiet(element), where: where(element, text) }));
  probe.followed = () => probe.first.map(({ element, text, top, left }) => {
    const shown = element.isConnected && visible(element);
    const box = element.getBoundingClientRect();
    return {
      text, top, left, where: where(element, text),
      textNow: shown ? own(element) : null,
      topNow: shown ? Math.round((box.top + scrollY) * 10) / 10 : null,
      leftNow: shown ? Math.round((box.left + scrollX) * 10) / 10 : null,
    };
  });
  document.addEventListener("readystatechange", () => {
    if (document.readyState !== "interactive") return;
    probe.styled = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).every((link) => link.sheet);
    probe.first = read();
  });
})()`;

const describeMove = (from: number, to: number) =>
  `${Math.abs(to - from)}px ${to > from ? "down" : "up"}`;

/** How far an element moved sideways, when both places are known. */
const sideways = (item: Followed) =>
  item.left === undefined || item.leftNow === undefined || item.leftNow === null
    ? 0
    : item.leftNow - item.left;

const describeShift = (item: Followed) => {
  const down = (item.topNow ?? item.top) - item.top;
  const across = sideways(item);
  return Math.abs(down) > 1
    ? describeMove(item.top, item.topNow ?? item.top)
    : `${Math.round(Math.abs(across) * 10) / 10}px ${across > 0 ? "right" : "left"}`;
};

/** What moved, down or across, changed its words or went away between the
 * first frame and the settled page. An element React replaced counts as gone
 * unless the settled page shows the same words at the same height, in
 * `now`. */
export function hydrationProblems(
  seen: ReadonlyArray<Followed>,
  now: ReadonlyArray<Placed>,
): Array<string> {
  const gone = seen.filter(
    (item) =>
      item.textNow === null &&
      !now.some(
        (other) =>
          other.text === item.text && Math.abs(other.top - item.top) <= 1,
      ),
  );
  const changed = seen.filter(
    (item) => item.textNow !== null && item.textNow !== item.text,
  );
  const moved = seen.filter(
    (item) =>
      item.textNow === item.text &&
      item.topNow !== null &&
      (Math.abs(item.topNow - item.top) > 1 || Math.abs(sideways(item)) > 1),
  );
  // Text the first frame did not have, where nothing seen settled. A chart
  // reserves its box from the first frame and draws in it once measured, so
  // text in an svg may appear, as may text no one sees.
  const appeared = now.filter(
    (item) =>
      item.quiet !== true &&
      !seen.some(
        (other) =>
          (other.textNow === item.text &&
            other.topNow !== null &&
            Math.abs(other.topNow - item.top) <= 1) ||
          (other.text === item.text && Math.abs(other.top - item.top) <= 1),
      ),
  );
  const problems: Array<string> = [];
  if (gone.length > 0) {
    problems.push(
      `${gone.length} text ${gone.length === 1 ? "element disappears" : "elements disappear"} after the first frame: ` +
        gone
          .slice(0, 3)
          .map((item) => item.where)
          .join("; "),
    );
  }
  if (changed.length > 0) {
    problems.push(
      `${changed.length} text ${changed.length === 1 ? "element changes its words" : "elements change their words"} after the first frame: ` +
        changed
          .slice(0, 3)
          .map((item) => `${item.where} becomes "${item.textNow ?? ""}"`)
          .join("; "),
    );
  }
  if (moved.length > 0) {
    problems.push(
      `${moved.length} text ${moved.length === 1 ? "element moves" : "elements move"} after the first frame: ` +
        moved
          .slice(0, 3)
          .map((item) => `${item.where} ${describeShift(item)}`)
          .join("; "),
    );
  }
  if (appeared.length > 0) {
    problems.push(
      `${appeared.length} text ${appeared.length === 1 ? "element appears" : "elements appear"} after the first frame: ` +
        appeared
          .slice(0, 3)
          .map((item) => item.where)
          .join("; "),
    );
  }
  return problems;
}

/** Where text drawn in the fallback faces and text drawn in the web faces
 * differ by more than a pixel. */
export function fontProblems(
  fallback: ReadonlyArray<Placed>,
  web: ReadonlyArray<Placed>,
): Array<string> {
  const differs = fallback.findIndex(
    (item, index) => item.text !== web[index]?.text,
  );
  if (differs !== -1 || fallback.length !== web.length) {
    const at = differs === -1 ? Math.min(fallback.length, web.length) : differs;
    return [
      `the page drew different text with and without its web faces, from ${fallback[at]?.where ?? "the end"}`,
    ];
  }
  const moved = fallback.flatMap((item, index) => {
    const other = web[index];
    return other !== undefined && Math.abs(other.top - item.top) > 1
      ? [{ ...item, topNow: other.top }]
      : [];
  });
  return moved.length === 0
    ? []
    : [
        `${moved.length} text ${moved.length === 1 ? "element moves" : "elements move"} when the web faces replace their fallbacks: ` +
          moved
            .slice(0, 3)
            .map(
              (item) => `${item.where} ${describeMove(item.top, item.topNow)}`,
            )
            .join("; "),
      ];
}

/** Loads a page fresh in `load`, waits until it settles, and returns what
 * `expression` reads then, with any error the page reported. */
async function loadAndRead(
  browser: Browser,
  origin: string,
  page: string,
  load: Load,
  blockFonts: boolean,
  expression: string,
): Promise<{ value: unknown; errors: Array<string> }> {
  const errors: Array<string> = [];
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
    const requests = new Set<string>();
    let loaded = false;
    let lastActivity = Date.now();
    browser.listen(sessionId, (event) => {
      lastActivity = Date.now();
      switch (event.method) {
        case "Page.loadEventFired": {
          loaded = true;
          break;
        }
        case "Runtime.exceptionThrown": {
          const details = event.params.exceptionDetails;
          errors.push(
            firstLines(details.exception?.description ?? details.text),
          );
          break;
        }
        case "Runtime.consoleAPICalled": {
          if (event.params.type === "error") {
            errors.push(
              `console.error: ${firstLines(formatConsole(event.params.args))}`,
            );
          }
          break;
        }
        case "Network.requestWillBeSent": {
          requests.add(event.params.requestId);
          break;
        }
        case "Network.loadingFinished":
        case "Network.loadingFailed": {
          requests.delete(event.params.requestId);
          break;
        }
        default:
      }
    });
    const stored = Object.entries(load.stored ?? {})
      .map(
        ([key, value]) =>
          `localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(value)});`,
      )
      .join("");
    await Promise.all([
      send("Page.enable"),
      send("Runtime.enable"),
      send("Network.enable"),
      send("Network.setUserAgentOverride", {
        ...agents[load.agent],
        acceptLanguage: "en-US",
      }),
      send("Network.setBlockedURLs", { urls: blockFonts ? ["*.woff2"] : [] }),
      send("Emulation.setTouchEmulationEnabled", { enabled: load.mobile }),
      send("Emulation.setDeviceMetricsOverride", {
        width: load.width,
        height: load.height,
        deviceScaleFactor: load.mobile ? 2 : 1,
        mobile: load.mobile,
      }),
      send("Page.addScriptToEvaluateOnNewDocument", {
        source: `try { ${stored} } catch {}\n${textProbe}${
          load.css === undefined
            ? ""
            : `\ndocument.addEventListener("DOMContentLoaded", () => { const sheet = document.createElement("style"); sheet.textContent = ${JSON.stringify(load.css)}; document.head.append(sheet); });`
        }`,
      }),
    ]);
    const { errorText } = await send("Page.navigate", { url: origin + page });
    if (errorText) {
      throw new Error(`could not load the page: ${errorText}`);
    }
    const deadline = Date.now() + pageTimeout;
    while (
      !loaded ||
      requests.size > 0 ||
      Date.now() - lastActivity < quietPeriod
    ) {
      if (Date.now() > deadline) {
        throw new Error(`did not settle within ${pageTimeout / 1000}s`);
      }
      await sleep(50);
    }
    // Every face in place, every transition finished, and a frame drawn.
    await send("Runtime.evaluate", {
      expression: `Promise.all([
        document.fonts.ready,
        Promise.allSettled(document.getAnimations().filter(a => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity).map(a => a.finished)),
      ]).then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))`,
      awaitPromise: true,
    });
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error(
        firstLines(
          exceptionDetails.exception?.description ?? exceptionDetails.text,
        ),
      );
    }
    browser.unlisten(sessionId);
    return { value: result?.value, errors };
  } finally {
    await browser
      .send("Target.disposeBrowserContext", { browserContextId })
      .catch(() => {});
  }
}

function parsePlaced(value: unknown): Array<Placed> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- textProbe returns this shape.
  return (Array.isArray(value) ? value : []) as Array<Placed>;
}

function parseFollowed(value: unknown) {
  const read = (value ?? {}) as {
    styled?: boolean;
    followed?: unknown;
    now?: unknown;
  };
  return {
    styled: read.styled === true,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- textProbe returns this shape.
    followed: (Array.isArray(read.followed)
      ? read.followed
      : []) as Array<Followed>,
    now: parsePlaced(read.now),
  };
}

/** The hydration check for one page in one load. Fonts are blocked, so only
 * what scripts do can move the text. */
async function checkHydration(
  browser: Browser,
  origin: string,
  page: string,
  load: Load,
): Promise<Array<Issue>> {
  const { value, errors } = await loadAndRead(
    browser,
    origin,
    page,
    load,
    true,
    "({ styled: window.__ivyLoad.styled, followed: window.__ivyLoad.followed(), now: window.__ivyLoad.placed() })",
  );
  const { styled, followed, now } = parseFollowed(value);
  const issues = errors.map((text): Issue => ({
    mode: load.name,
    kind: "hydration",
    text,
  }));
  if (followed.length === 0) {
    issues.push({
      mode: load.name,
      kind: "stability",
      text: "found no text in the first frame to follow",
    });
  } else if (!styled) {
    issues.push({
      mode: load.name,
      kind: "stability",
      text: "the stylesheets had not loaded when the HTML was parsed, so the sweep could not read the first frame",
    });
  }
  for (const text of hydrationProblems(followed, now)) {
    issues.push({ mode: load.name, kind: "stability", text });
  }
  return issues;
}

/** How wide the page's text runs in a fallback face, as a fraction of its
 * width in the web face, at each weight: `sans 400` is 1.002 when the
 * fallback is 0.2% wider. Read with the web faces loaded. */
export type Widths = Record<string, number>;

// Sets the page's own text on one line in the first family of each font
// token and in the rest of its stack, the fallbacks, and compares the two.
const widthProbe = String.raw`(() => {
  const text = document.body.innerText.replace(/\s+/g, " ");
  const root = getComputedStyle(document.documentElement);
  const width = (family, weight) => {
    const line = document.createElement("span");
    line.style.cssText = "position: absolute; white-space: pre; font-size: 16px; font-weight: " + weight;
    line.style.fontFamily = family;
    line.textContent = text;
    document.body.append(line);
    const found = line.getBoundingClientRect().width;
    line.remove();
    return found;
  };
  const widths = {};
  for (const [face, weights] of [["sans", [400, 500, 600, 700]], ["mono", [400, 700]]]) {
    const [web, ...fallbacks] = root.getPropertyValue("--ivy-font-" + face).trim().split(/,\s*/);
    for (const weight of weights) {
      widths[face + " " + weight] = Math.round((width(fallbacks.join(", "), weight) / width(web, weight)) * 10000) / 10000;
    }
  }
  return widths;
})()`;

/** Where a fallback face runs wider or narrower than its web face by more
 * than widthTolerance. */
export function widthProblems(widths: Widths): Array<string> {
  return Object.entries(widths).flatMap(([face, ratio]) =>
    Math.abs(ratio - 1) > widthTolerance
      ? [
          `the page's text runs ${Math.round(Math.abs(ratio - 1) * 1000) / 10}% ${ratio > 1 ? "wider" : "narrower"} in the ${face} fallback than in the web face`,
        ]
      : [],
  );
}

/** The font check for one page in one load: the page with its web faces
 * blocked, so it stays in the fallbacks, against the page with them. */
async function checkFonts(
  browser: Browser,
  origin: string,
  page: string,
  load: Load,
): Promise<Array<Issue>> {
  const [fallback, web] = await Promise.all([
    loadAndRead(browser, origin, page, load, true, "window.__ivyLoad.placed()"),
    loadAndRead(
      browser,
      origin,
      page,
      load,
      false,
      `({ placed: window.__ivyLoad.placed(), widths: ${widthProbe} })`,
    ),
  ]);
  const read = (web.value ?? {}) as { placed?: unknown; widths?: Widths };
  return [
    ...fontProblems(parsePlaced(fallback.value), parsePlaced(read.placed)),
    ...widthProblems(read.widths ?? {}),
  ].map((text): Issue => ({ mode: load.name, kind: "fonts", text }));
}

// --- Run -----------------------------------------------------------------

async function sweep(
  pages: Array<string>,
  issues: Map<string, Array<Issue>>,
  groups: Map<string, Array<string>>,
  allowlist: Array<Allowed>,
) {
  const { server, origin } = await serve();
  const { chrome, browser, profile } = await launch();
  try {
    const jobs = pages.flatMap((page) =>
      (page.startsWith("/patterns/") ||
      page === "/workbench/actions" ||
      page === "/workbench/forms" ||
      page === "/components/metric-card" ||
      page === interactions.header
        ? [...modes, ...additionalModes]
        : modes
      ).map((mode) => ({ page, mode })),
    );
    console.log(`Chrome: ${jobs.length} visits across ${pages.length} pages.`);
    let next = 0;
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        for (let job = jobs[next++]; job !== undefined; job = jobs[next++]) {
          const { page, mode } = job;
          const found = await visit(
            browser,
            origin,
            page,
            mode,
            allowlist,
            groups.get(page),
          ).catch((error: unknown): Array<Issue> => [
            {
              mode: mode.name,
              kind: "timeout",
              text: `the sweep could not visit the page: ${String(error)}`,
            },
          ]);
          issues.get(page)?.push(...found);
        }
      }),
    );
    const checks = [
      ...stabilityPages.flatMap((page) => [
        ...hydrationLoads.map((load) => ({
          page,
          load,
          check: checkHydration,
        })),
        ...fontLoads.map((load) => ({ page, load, check: checkFonts })),
      ]),
      ...phoneStabilityPages.map((page) => ({
        page,
        load: phoneLoad,
        check: checkHydration,
      })),
    ];
    console.log(
      `Chrome: ${checks.length} load checks across ${stabilityPages.length + phoneStabilityPages.length} pages.`,
    );
    next = 0;
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        for (
          let job = checks[next++];
          job !== undefined;
          job = checks[next++]
        ) {
          const { page, load, check } = job;
          const found = await check(browser, origin, page, load).catch(
            (error: unknown): Array<Issue> => [
              {
                mode: load.name,
                kind: "timeout",
                text: `the sweep could not load the page: ${String(error)}`,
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
    // Chrome helpers can inherit stderr and hold Node open after Chrome exits.
    chrome.stderr?.destroy();
    rmSync(profile, { recursive: true, force: true });
  }
}

/** Takes out the problems the allowlist expects, and adds one for each
 * entry that matched nothing. Returns what it took out, by page. */
function applyAllowlist(
  issues: Map<string, Array<Issue>>,
  allowlist: Array<Allowed>,
): Map<string, Array<Issue>> {
  const allowed = new Map<string, Array<Issue>>();
  for (const entry of allowlist) {
    const subject =
      entry.kind === "axe" ? `${entry.rule} at ${entry.element}` : entry.path;
    const matches = (issue: Issue) =>
      entry.kind === "axe"
        ? issue.kind === "axe" &&
          issue.rule === entry.rule &&
          (issue.matches ?? []).includes(entry.element)
        : issue.kind === entry.kind && issue.path === entry.path;
    const list = issues.get(entry.page) ?? [];
    const matched = list.filter(matches);
    if (matched.length === 0) {
      issues.set(entry.page, [
        ...list,
        {
          mode: "html",
          kind: "allowlist",
          text: `the allowlist expects a ${entry.kind} problem with ${subject}, and there is none; remove the entry`,
        },
      ]);
      continue;
    }
    issues.set(
      entry.page,
      list.filter((issue) => !matches(issue)),
    );
    // An axe entry can cover many elements; it is shown once per mode.
    const shown =
      entry.kind === "axe"
        ? [...new Set(matched.map((issue) => issue.mode))].map((mode) => ({
            mode,
            kind: entry.kind,
            text: `axe ${entry.rule}: ${matched.filter((issue) => issue.mode === mode).length} at ${entry.element}`,
          }))
        : matched;
    allowed.set(entry.page, [
      ...(allowed.get(entry.page) ?? []),
      ...shown.map((issue) => ({
        ...issue,
        text: `${issue.text} (allowed: ${entry.why})`,
      })),
    ]);
  }
  return allowed;
}

const order = new Map<string, number>(
  [...modes, ...additionalModes, ...hydrationLoads, ...fontLoads].map(
    (mode, i) => [mode.name, i + 1],
  ),
);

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
  issues.set(missingPage, []);
  const ci = process.argv.includes("--ci");
  if (ci && !existsSync(join(workbench, "sweep.html"))) {
    throw new Error(
      "Build the workbench with pnpm --filter site exec vite build --mode sweep first.",
    );
  }
  const groups = ci ? workbenchGroups(pages) : new Map<string, Array<string>>();
  for (const page of groups.keys()) {
    issues.set(page, []);
  }
  const visited = ci
    ? new Set([...groups.keys(), ...Object.values(interactions), missingPage])
    : new Set(issues.keys());
  for (const page of Object.values(interactions)) {
    if (!issues.has(page)) {
      throw new Error(`Missing interaction page: ${page}`);
    }
  }
  for (const page of [...stabilityPages, ...phoneStabilityPages]) {
    if (!issues.has(page)) {
      throw new Error(`Missing load-check page: ${page}`);
    }
  }
  const allowlist = ci
    ? [
        ...docsAllowlist.filter((entry) => visited.has(entry.page)),
        ...workbenchAllowlist(groups),
      ]
    : docsAllowlist;
  await sweep([...visited], issues, groups, allowlist);
  const allowed = applyAllowlist(issues, allowlist);

  let failed = 0;
  let problems = 0;
  const axeByRule = new Map<string, number>();
  const byPage = [...issues].sort(([a], [b]) => a.localeCompare(b));
  for (const [page, list] of byPage) {
    if (!visited.has(page) && list.length === 0) {
      continue;
    }
    const unique = [
      ...new Map(
        list.map((issue) => [`${issue.mode} ${issue.text}`, issue]),
      ).values(),
    ].sort((a, b) => (order.get(a.mode) ?? 0) - (order.get(b.mode) ?? 0));
    problems += unique.length;
    failed += unique.length > 0 ? 1 : 0;
    for (const { rule } of unique) {
      if (rule !== undefined) {
        axeByRule.set(rule, (axeByRule.get(rule) ?? 0) + 1);
      }
    }
    console.log(`${unique.length > 0 ? "✗" : "✓"} ${page}`);
    for (const issue of [...unique, ...(allowed.get(page) ?? [])]) {
      console.log(`    ${issue.mode.padEnd(5)}  ${issue.text}`);
    }
  }

  if (axeByRule.size > 0) {
    console.log("\naxe violations by rule, all modes:");
    for (const [rule, count] of [...axeByRule].sort(([, a], [, b]) => b - a)) {
      console.log(`    ${String(count).padStart(4)}  ${rule}`);
    }
  }
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(
    `\nChecked links on ${pages.length} pages and visited ${visited.size} in Chrome. ` +
      `${failed} pages failed with ${problems} ${problems === 1 ? "problem" : "problems"}, in ${seconds}s.`,
  );
  return failed > 0 ? 1 : 0;
}

if (import.meta.main) {
  process.exitCode = await main();
}
