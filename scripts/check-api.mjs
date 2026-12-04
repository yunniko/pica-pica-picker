// API-drift check (D008): the hand-written .d.ts files must describe exactly what the code exports.
// 1. Every package entry: the value exports of its JS file equal the value exports of its declaration.
// 2. <pica-pica-picker>: the element's public members (class members, the OPTIONS accessors and the
//    current values installed on its prototype)
//    equal the members of the declared PicaPicaPicker class.
// 3. The declared PickerStrings keys equal DEFAULT_STRINGS, and the Mixer's augmentation equals MIXER_STRINGS.
// Run: npm run check:api. Exits 1 and lists each difference.
import ts from "typescript";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { OPTIONS } from "../src/core/options.js";
import { CURRENT_VALUES } from "../src/view/current-values.js";
import { DEFAULT_STRINGS } from "../src/core/strings.js";
import { MIXER_STRINGS } from "../src/mixer/strings.js";

const root = resolve(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
// Types-only entries ("./react") have no runtime module to compare.
const entries = Object.entries(pkg.exports).filter(([, v]) => typeof v === "object" && v.default);

const files = entries.flatMap(([, v]) => [resolve(root, v.default), resolve(root, v.types)]);
const program = ts.createProgram(files, {
  allowJs: true,
  checkJs: false,
  noEmit: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
});
const checker = program.getTypeChecker();

/** Names of value (not type-only) exports of a module file. */
function valueExports(file) {
  const sf = program.getSourceFile(file);
  if (!sf) throw new Error(`cannot load ${file}`);
  const mod = checker.getSymbolAtLocation(sf);
  if (!mod) return new Set();
  return new Set(
    checker
      .getExportsOfModule(mod)
      .filter((s) => {
        const t = s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s;
        return t.flags & ts.SymbolFlags.Value;
      })
      .map((s) => s.name)
  );
}

const problems = [];
const diff = (label, code, decl) => {
  for (const n of code) if (!decl.has(n)) problems.push(`${label}: "${n}" is in the code but not declared`);
  for (const n of decl) if (!code.has(n)) problems.push(`${label}: "${n}" is declared but not in the code`);
};

for (const [key, v] of entries) diff(`export "${key}"`, valueExports(resolve(root, v.default)), valueExports(resolve(root, v.types)));

/** Public instance and static member names of a class declaration found in a file. */
function classMembers(file, name) {
  const sf = program.getSourceFile(resolve(root, file));
  let found;
  const visit = (n) => {
    if (ts.isClassDeclaration(n) && n.name?.text === name) found = n;
    else ts.forEachChild(n, visit);
  };
  visit(sf);
  if (!found) throw new Error(`class ${name} not found in ${file}`);
  const out = new Set();
  for (const m of found.members) {
    // Computed keys (the internal CONTEXT symbol) are not part of the named API.
    if (!m.name || ts.isConstructorDeclaration(m) || ts.isComputedPropertyName(m.name)) continue;
    if (m.modifiers?.some((x) => x.kind === ts.SyntaxKind.PrivateKeyword)) continue;
    const n = m.name.getText(sf);
    if (n.startsWith("_") || n.startsWith("#")) continue;
    out.add(n);
  }
  return out;
}

// Lifecycle callbacks and observedAttributes belong to the custom-element contract, not to this API.
const PLATFORM = new Set(["connectedCallback", "disconnectedCallback", "attributeChangedCallback", "observedAttributes"]);
// Overloads typed only in the declaration, for the event map.
const TYPING_ONLY = new Set(["addEventListener", "removeEventListener"]);

const code = new Set(
  [...classMembers("src/pica-pica-picker.js", "PicaPicaPicker"), ...Object.keys(OPTIONS), ...CURRENT_VALUES].filter((n) => !PLATFORM.has(n))
);
const decl = new Set([...classMembers("index.d.ts", "PicaPicaPicker")].filter((n) => !TYPING_ONLY.has(n)));
diff("PicaPicaPicker", code, decl);

/** Member names of every `interface <name>` in a declaration file, including module augmentations. */
function interfaceMembers(file, name) {
  const sf =
    program.getSourceFile(resolve(root, file)) ??
    ts.createSourceFile(file, readFileSync(resolve(root, file), "utf8"), ts.ScriptTarget.ES2022);
  const out = new Set();
  const visit = (n) => {
    if (ts.isInterfaceDeclaration(n) && n.name.text === name) for (const m of n.members) if (m.name) out.add(m.name.getText(sf));
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
diff("PickerStrings", new Set(Object.keys(DEFAULT_STRINGS)), interfaceMembers("index.d.ts", "PickerStrings"));
diff("PickerStrings (Mixer)", new Set(Object.keys(MIXER_STRINGS)), interfaceMembers("mixer.d.ts", "PickerStrings"));

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `API matches its declarations: ${entries.length} entries, ${code.size} element members, ${Object.keys(DEFAULT_STRINGS).length} + ${Object.keys(MIXER_STRINGS).length} string keys.`
);
