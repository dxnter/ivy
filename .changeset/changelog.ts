// Writes the changelogs and release notes for `changeset version`.
//
// A changeset's own entry reads as Changesets writes it by default: the
// commit, then the summary. Where a package changes only because a package it
// depends on did, the default writes one "Updated dependencies [commit]" line
// per changeset of that dependency. The packages release together, so
// @dxnter/charts repeated every commit of @dxnter/ui as a line that said
// nothing. Here it gets one line naming each dependency and its new version;
// what changed is in that package's own notes, in the same release.

interface Changeset {
  summary: string;
  commit?: string;
}

interface Dependency {
  name: string;
  newVersion: string;
}

async function getReleaseLine(changeset: Changeset) {
  const [first = "", ...rest] = changeset.summary
    .split("\n")
    .map((line) => line.trimEnd());
  const commit =
    changeset.commit === undefined ? "" : `${changeset.commit.slice(0, 7)}: `;
  return [`- ${commit}${first}`, ...rest.map((line) => `  ${line}`)].join("\n");
}

async function getDependencyReleaseLine(
  _changesets: Array<Changeset>,
  dependencies: Array<Dependency>,
) {
  if (dependencies.length === 0) {
    return "";
  }
  const updated = dependencies.map(
    ({ name, newVersion }) => `\`${name}\` to ${newVersion}`,
  );
  return `- Updated ${new Intl.ListFormat("en-US").format(updated)}.`;
}

export default { getReleaseLine, getDependencyReleaseLine };
