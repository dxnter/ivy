// Checks the repository conventions a per-file linter cannot see:
//
//   node scripts/check-conventions.ts                  every tracked file
//   node scripts/check-conventions.ts --message <file> one commit message
//
// - American spelling in code, docs, interface copy and commit messages.
// - No raster images or video: captures of real screens stay out, and brand
//   art is SVG.
// - Decision records are numbered 0001, 0002, … with no gaps, each with a
//   title.
// - A StyleX `:hover` style sits behind `media.hover`, or repeats its
//   `default` to cancel a hover; a phone fakes hover on the element last
//   tapped.
// - No term from `.private-names`, a gitignored list the owner keeps of
//   names that must never reach this public repository.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const britishForms = [
  "colour(?:s|ed|ing|ful|less)?",
  "behaviours?",
  "behavioural",
  "greys?",
  "greyed",
  "greyish",
  "centres?",
  "centred",
  "centring",
  "favour(?:s|ed|ing|ite|ites|able)?",
  "honour(?:s|ed)?",
  "labour",
  "flavour",
  "neighbour(?:s|ing|hood)?",
  "(?:organ|real|recogn|optim|custom|initial|normal|serial|summar|minim|maxim|priorit|visual|standard|categor|capital|emphas|synchron|util|author|memor|apolog|special|general)is(?:e|ed|es|ing|ation|ations)",
  "analys(?:e|ed|ing)",
  "(?:cancel|travel|label|model|signal|fuel|level|tunnel|channel)l(?:ed|ing)",
  "catalogue",
  "metres?",
  "fibre",
  "defence",
  "offence",
  "licence",
  "programmes?",
  "judgement",
  "artefacts?",
  "whilst",
  "amongst",
  "aluminium",
  "manoeuvre",
  "practis(?:e|ed|ing)",
  "enrol(?:s|ment)?",
  "fulfil",
];
const british = new RegExp(`\\b(?:${britishForms.join("|")})\\b`, "gi");

const textFile =
  /\.(?:md|ts|tsx|js|mjs|json|css|html|ya?ml|sh|kt|grit)$|(?:^|\/)commit-msg$/;
const exempt = new Set(["pnpm-lock.yaml", "LICENSE"]);
// Third-party notices quote other licenses verbatim; this file lists the
// British forms it rejects.
const exemptFromSpelling =
  /(?:^|\/)THIRD_PARTY_NOTICES\.md$|^scripts\/check-conventions\.ts$/;
const capture = /\.(?:png|jpe?g|gif|webp|avif|heic|bmp|tiff?|mp4|mov|webm)$/i;

const problems: string[] = [];

function privateNames(): RegExp | null {
  if (!existsSync(".private-names")) return null;
  const names = readFileSync(".private-names", "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return names.length === 0
    ? null
    : new RegExp(`\\b(?:${names.join("|")})\\b`, "gi");
}

function checkText(where: string, text: string, names: RegExp | null) {
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    if (!exemptFromSpelling.test(where)) {
      for (const match of line.matchAll(british)) {
        problems.push(
          `${where}:${index + 1}: "${match[0]}" is British spelling; write the American form.`,
        );
      }
    }
    if (names !== null) {
      for (const match of line.matchAll(names)) {
        problems.push(
          `${where}:${index + 1}: "${match[0]}" is listed in .private-names; describe it as a need of the design system instead.`,
        );
      }
    }
  });
}

/** The text of the balanced `{…}` that opens at `start`. */
function braced(source: string, start: number): string {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) {
      return source.slice(start, i + 1);
    }
  }
  return source.slice(start);
}

/** Where the object literal enclosing `at` opens, or -1. */
function enclosingBrace(source: string, at: number): number {
  let depth = 0;
  for (let i = at; i >= 0; i--) {
    if (source[i] === "}") depth++;
    else if (source[i] === "{" && depth-- === 0) return i;
  }
  return -1;
}

function checkHover(file: string, source: string) {
  const hover = /":hover"\)?\]?\s*:\s*/g;
  for (const match of source.matchAll(hover)) {
    const at = match.index;
    const valueStart = at + match[0].length;
    const line = source.slice(0, at).split("\n").length;
    if (source[valueStart] === "{") {
      if (!braced(source, valueStart).includes("media.hover")) {
        problems.push(
          `${file}:${line}: a :hover style must sit behind media.hover, as in ":hover": { default: null, [media.hover]: … }.`,
        );
      }
      continue;
    }
    const value = source
      .slice(valueStart)
      .match(/^[^,}\n]+/)?.[0]
      .trim();
    const open = enclosingBrace(source, at - 1);
    const key = source.slice(Math.max(0, open - 40), open);
    if (/\[media\.hover\]\s*:\s*$/.test(key)) continue;
    const siblings = open === -1 ? "" : braced(source, open);
    const fallback = siblings.match(/\bdefault\s*:\s*([^,}\n]+)/)?.[1]?.trim();
    if (value !== undefined && value === fallback) continue;
    problems.push(
      `${file}:${line}: a :hover style must sit behind media.hover, or repeat its default to cancel a hover.`,
    );
  }
}

function checkDecisions() {
  const folder = "docs/design/decisions";
  if (!existsSync(folder)) return;
  const files = readdirSync(folder)
    .filter((name) => name.endsWith(".md"))
    .sort();
  let inOrder = true;
  files.forEach((name, index) => {
    const expected = String(index + 1).padStart(4, "0");
    if (!/^\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(name)) {
      problems.push(
        `${folder}/${name}: name a decision NNNN-what-was-decided.md.`,
      );
    } else if (inOrder && !name.startsWith(`${expected}-`)) {
      inOrder = false;
      problems.push(
        `${folder}/${name}: decisions are numbered in order with no gaps or repeats; expected ${expected} here.`,
      );
    }
    const first = readFileSync(`${folder}/${name}`, "utf8").split("\n")[0];
    if (!first?.startsWith("# ")) {
      problems.push(
        `${folder}/${name}:1: a decision opens with its title as "# …".`,
      );
    }
  });
}

const names = privateNames();
const messageAt = process.argv.indexOf("--message");

if (messageAt !== -1) {
  const path = process.argv[messageAt + 1] ?? "";
  const message = readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .join("\n");
  checkText("commit message", message, names);
} else {
  const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter((file) => file !== "" && existsSync(file));
  for (const file of tracked) {
    if (capture.test(file)) {
      problems.push(
        `${file}: no raster images or video; captures of real screens stay outside the repository, and brand art is SVG.`,
      );
      continue;
    }
    if (exempt.has(file) || !textFile.test(file)) continue;
    const source = readFileSync(file, "utf8");
    checkText(file, source, names);
    if (
      /^packages\/(?:ui|charts)\/src\/.*\.tsx?$/.test(file) &&
      !/\.test\.tsx?$/.test(file) &&
      !file.endsWith("media.stylex.ts")
    ) {
      checkHover(file, source);
    }
  }
  checkDecisions();
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
