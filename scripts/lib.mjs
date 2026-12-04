// What the build, generator and check scripts share.
import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export const root = resolve(import.meta.dirname, "..");
export const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));

/**
 * Write generated files, or with `--check` on the command line write nothing and exit 1 if any differs.
 * @param {Record<string, string>} outputs project-relative path → text
 * @param {string} generator the script to name in the message
 */
export function writeOrCheck(outputs, generator) {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const [path, text] of Object.entries(outputs)) {
    const full = resolve(root, path);
    let old = "";
    try {
      old = readFileSync(full, "utf8");
    } catch {
      /* new file */
    }
    if (old === text) continue;
    if (check) {
      console.error(`${path} differs from ${generator} output; run npm run gen`);
      stale++;
    } else writeFileSync(full, text);
  }
  process.exit(stale ? 1 : 0);
}

// Overloads typed only in the declaration, for the event map.
const TYPING_ONLY = new Set(["addEventListener", "removeEventListener"]);

/**
 * The public API name of a class member, or null for what is not part of it: constructors, computed keys
 * (the internal CONTEXT symbol), private and `_`/`#` members, and the typing-only overloads.
 * @param {ts.ClassElement} m
 * @param {ts.SourceFile} sf
 */
export function apiMemberName(m, sf) {
  if (!m.name || ts.isConstructorDeclaration(m) || ts.isComputedPropertyName(m.name)) return null;
  if (ts.canHaveModifiers(m) && ts.getModifiers(m)?.some((x) => x.kind === ts.SyntaxKind.PrivateKeyword)) return null;
  const n = m.name.getText(sf);
  return n.startsWith("_") || n.startsWith("#") || TYPING_ONLY.has(n) ? null : n;
}
