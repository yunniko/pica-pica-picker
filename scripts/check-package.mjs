// Package check (D008): lint package.json (publint) and resolve every entry's types the way
// consumers do (attw), against the tarball `npm pack` would publish. What ships is the `files` allowlist in
// package.json; publint checks every `exports` target is in it. Run: npm run check:package.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const run = (cmd, args) =>
  execFileSync(cmd, args, { stdio: ["ignore", "pipe", "inherit"], shell: process.platform === "win32" }).toString();
const dir = mkdtempSync(join(tmpdir(), "ppp-pack-"));
try {
  const out = JSON.parse(run("npm", ["pack", "--json", "--pack-destination", dir]));
  const tgz = join(dir, out[0].filename);
  process.stdout.write(run("npx", ["publint", "--strict"]));
  process.stdout.write(run("npx", ["attw", tgz, "--profile", "esm-only"]));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
