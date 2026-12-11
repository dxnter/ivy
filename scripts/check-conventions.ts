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
  /\.(?:mdx?|ts|tsx|js|mjs|json|css|html|ya?ml|sh|kt)$|(?:^|\/)commit-msg$/;
const exempt = new Set(["pnpm-lock.yaml", "LICENSE"]);
// Third-party notices quote other licenses verbatim; this file lists the
// British forms it rejects.
const exemptFromSpelling =
  /(?:^|\/)THIRD_PARTY_NOTICES\.md$|^scripts\/check-conventions\.ts$/;
const capture = /\.(?:png|jpe?g|gif|webp|avif|heic|bmp|tiff?|mp4|mov|webm)$/i;

const problems: Array<string> = [];

function privateNames(): RegExp | null {
  if (!existsSync(".private-names")) {
    return null;
  }
  const names = readFileSync(".private-names", "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((name) => name.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`));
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

function checkDecisions() {
  const folder = "docs/design/decisions";
  if (!existsSync(folder)) {
    return;
  }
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
    if (exempt.has(file) || !textFile.test(file)) {
      continue;
    }
    const source = readFileSync(file, "utf8");
    checkText(file, source, names);
  }
  checkDecisions();
}

if (problems.length > 0) {
  // oxlint-disable-next-line eslint/no-console -- the script reports its problems on stderr by design.
  console.error(problems.join("\n"));
  process.exit(1);
}
