import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const content = fileURLToPath(new URL("../../content/docs/", import.meta.url));

let dates: Map<string, string> | undefined;

/**
 * When each page's source last changed, by its path under content/docs, read
 * from git once per build. Empty where the history is missing or cut short:
 * a shallow clone ends in a commit that seems to add every file, so each
 * page would claim that date.
 */
function lastChanged() {
  if (dates !== undefined) {
    return dates;
  }
  dates = new Map();
  try {
    const git = (...args: Array<string>) =>
      execFileSync("git", args, { cwd: content, encoding: "utf8" });
    if (git("rev-parse", "--is-shallow-repository").trim() !== "false") {
      return dates;
    }
    // Newest first, so the first date seen for a file is its last change.
    let date = "";
    for (const line of git(
      "log",
      "--format=%x00%cI",
      "--name-only",
      "--relative",
      "--",
      ".",
    ).split("\n")) {
      if (line.startsWith("\0")) {
        date = line.slice(1);
      } else if (line !== "" && !dates.has(line)) {
        dates.set(line, date);
      }
    }
  } catch {
    // No git, or not a repository: the pages show no date.
  }
  return dates;
}

/** The date a page's file last changed, as `2026-12-11`, or null. */
export function updatedOn(path: string) {
  return lastChanged().get(path)?.slice(0, 10) ?? null;
}
