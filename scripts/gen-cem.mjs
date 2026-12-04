// Writes custom-elements.json (D017), the Custom Elements Manifest editors and documentation tools read.
// Nothing in it is written by hand: attributes come from the element's observedAttributes and OPTIONS,
// fields, methods, events and their text from index.d.ts, CSS properties and defaults from the styles.
// Run: node scripts/gen-cem.mjs (also at prepack; the summary goes to stderr so `npm pack --json` stays JSON).
// The file is generated, never committed.
import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PicaPicaPicker } from "../src/index.js";
import { OPTIONS } from "../src/core/options.js";

const root = resolve(import.meta.dirname, "..");
const camel = (/** @type {string} */ s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** The doc comment above a declaration node, as plain text. */
function doc(node, sf) {
  const jsdoc = ts.getJSDocCommentsAndTags(node).find(ts.isJSDoc);
  const c = jsdoc?.comment;
  const text = typeof c === "string" ? c : (c ?? []).map((p) => p.getText?.(sf) ?? p.text).join("");
  return text.replace(/\s+/g, " ").trim() || undefined;
}

export function buildManifest() {
  const file = resolve(root, "index.d.ts");
  const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ES2022, true);
  let cls, eventMap;
  sf.forEachChild((n) => {
    if (ts.isClassDeclaration(n) && n.name?.text === "PicaPicaPicker") cls = n;
    if (ts.isInterfaceDeclaration(n) && n.name.text === "PicaPicaPickerEventMap") eventMap = n;
  });
  if (!cls || !eventMap) throw new Error("index.d.ts: PicaPicaPicker or its event map not found");

  /** @type {Map<string, any>} */
  const members = new Map();
  for (const m of cls.members) {
    if (!m.name || ts.isComputedPropertyName(m.name)) continue;
    const name = m.name.getText(sf);
    if (name === "addEventListener" || name === "removeEventListener") continue;
    if (ts.isMethodDeclaration(m)) {
      if (!members.has(name)) members.set(name, { kind: "method", name, description: doc(m, sf) });
      continue;
    }
    const prev = members.get(name);
    const f = prev ?? { kind: "field", name };
    f.description ??= doc(m, sf);
    if (ts.isPropertyDeclaration(m)) {
      f.type = { text: m.type.getText(sf) };
      if (m.modifiers?.some((x) => x.kind === ts.SyntaxKind.ReadonlyKeyword)) f.readonly = true;
    } else if (ts.isSetAccessorDeclaration(m))
      f.type = { text: m.parameters[0].type.getText(sf) }; // what may be assigned
    else if (ts.isGetAccessorDeclaration(m)) f.type ??= { text: m.type.getText(sf) };
    members.set(name, f);
  }
  for (const [name, [, , def]] of Object.entries(OPTIONS)) {
    const f = members.get(name);
    if (f && def != null) f.default = JSON.stringify(def);
  }

  const fieldOf = new Map(Object.entries(OPTIONS).map(([name, [attr]]) => [attr, name]));
  const attributes = PicaPicaPicker.observedAttributes.map((attr) => {
    const fieldName = fieldOf.get(attr) ?? camel(attr);
    const f = members.get(fieldName);
    return { name: attr, fieldName, description: f?.description, type: f?.type };
  });

  const events = eventMap.members.map((m) => ({ name: m.name.getText(sf), type: { text: m.type.getText(sf) }, description: doc(m, sf) }));

  const styles = readFileSync(resolve(root, "src/view/styles.js"), "utf8");
  const cssProperties = [...new Set(styles.match(/--ppp-[a-z0-9-]+/g))].sort().map((name) => {
    const set = styles.match(new RegExp(`${name}:\\s*([^;}]+)`));
    return set ? { name, default: set[1].trim() } : { name };
  });

  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  return {
    schemaVersion: "2.1.0",
    readme: "README.md",
    package: { name: pkg.name, version: pkg.version },
    modules: [
      {
        kind: "javascript-module",
        path: "src/pica-pica-picker.js",
        declarations: [
          {
            kind: "class",
            name: "PicaPicaPicker",
            tagName: "pica-pica-picker",
            customElement: true,
            description: "A colour picker for fixed palettes and free colours.",
            superclass: { name: "HTMLElement" },
            attributes,
            members: [...members.values()],
            events,
            cssProperties,
          },
        ],
        exports: [
          { kind: "js", name: "PicaPicaPicker", declaration: { name: "PicaPicaPicker", module: "src/pica-pica-picker.js" } },
          {
            kind: "custom-element-definition",
            name: "pica-pica-picker",
            declaration: { name: "PicaPicaPicker", module: "src/pica-pica-picker.js" },
          },
        ],
      },
    ],
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const m = buildManifest();
  writeFileSync(resolve(root, "custom-elements.json"), JSON.stringify(m, null, 2) + "\n");
  const d = m.modules[0].declarations[0];
  console.error(
    `custom-elements.json: ${d.attributes.length} attributes, ${d.members.length} members, ${d.events.length} events, ${d.cssProperties.length} CSS properties`
  );
}
