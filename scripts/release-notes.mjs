// Prints the CHANGELOG.md section for a release tag, for the GitHub release (D019). Fails when the tag is
// not `v` + package.json's version or the changelog has no section for it, so a release cannot go out
// with notes that describe another version. Usage: node scripts/release-notes.mjs v1.2.3
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { root, pkg } from "./lib.mjs";

const tag = process.argv[2] ?? "";
if (tag !== `v${pkg.version}`) {
  console.error(`tag "${tag}" does not match package.json version ${pkg.version}`);
  process.exit(1);
}
const lines = readFileSync(resolve(root, "CHANGELOG.md"), "utf8").split(/\r?\n/);
const start = lines.findIndex((l) => l.startsWith(`## ${pkg.version} `) || l === `## ${pkg.version}`);
if (start < 0) {
  console.error(`CHANGELOG.md has no "## ${pkg.version}" section`);
  process.exit(1);
}
const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
console.log(
  lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join("\n")
    .trim()
);
