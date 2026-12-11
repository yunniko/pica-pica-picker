// Builds dist/*.min.js for CDN use (D013): one minified ES module per entry, with shared code and the
// lazily loaded XKCD table in chunks. `exports` keeps pointing at src/; only `unpkg` and `jsdelivr` use
// these. Runs at `prepack`, so dist/ is never committed. `--size` also checks the gzip budget.
import { build } from "esbuild";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, relative, resolve } from "node:path";

import { root, pkg } from "./lib.mjs";
const outdir = resolve(root, "dist");

// The core bundle (index.js and every chunk it loads statically) must stay under this; see D013.
const CORE_BUDGET = 30 * 1024;

const { version } = pkg;
// Minifying drops the source files' licence headers, so each output names the third-party works it
// contains (from the metafile) and points at the full texts that ship beside it.
const THIRD_PARTY = {
  "src/icons.js": "andrsrxn/icons (MIT, (c) 2026 Andrés Raxón)",
  "src/mixer/icons.js": "andrsrxn/icons (MIT, (c) 2026 Andrés Raxón)",
  "src/vendor/spectral.js": "spectral.js (MIT, (c) 2025 Ronald van Wijnen)",
  "src/color.js": "Okhsl/OKLab code (MIT, (c) 2021 Björn Ottosson)",
};
/** @param {string[]} inputs */
const notice = (inputs) => {
  const works = [...new Set(inputs.map((i) => THIRD_PARTY[i]).filter(Boolean))];
  const incl = works.length ? ` | includes ${works.join(", ")}` : "";
  return `/*! pica-pica-picker ${version} | MIT, (c) 2026 Iuliia Nikonorova${incl} | LICENSE, THIRD_PARTY_NOTICES.md */\n`;
};

rmSync(outdir, { recursive: true, force: true });
const result = await build({
  absWorkingDir: root,
  entryPoints: {
    index: "src/index.js",
    mixer: "src/mixer.js",
    color: "src/color.js",
    palettes: "src/palettes.js",
    xkcd: "src/xkcd-names.js",
  },
  outdir,
  entryNames: "[name].min",
  chunkNames: "chunks/[name]-[hash].min",
  bundle: true,
  splitting: true,
  format: "esm",
  minify: true,
  // Underscore members are private and reached only through `this` (D009, which ESLint enforces), so the
  // CDN build shortens their names; src/, which `exports` serves, keeps them. See D022.
  mangleProps: /^_[a-zA-Z]/,
  target: "es2022",
  legalComments: "none",
  charset: "utf8",
  write: false,
  metafile: true,
  logLevel: "warning",
});

// Minified code is one line, so a line break left in it sits inside a template literal, and every
// template literal in src/ is markup or CSS, where a break and its indent are whitespace like one
// space. Collapsing them saves about 0.3 kB gzip in the core (D022); the dist e2e run checks the result.
/** @param {string} code */
const collapse = (code) => code.trimEnd().replace(/\n[ \t]*/g, " ");

for (const f of result.outputFiles) {
  const meta = result.metafile.outputs[relative(root, f.path).replaceAll("\\", "/")];
  mkdirSync(dirname(f.path), { recursive: true });
  writeFileSync(f.path, notice(Object.keys(meta.inputs)) + collapse(f.text) + "\n");
}

if (process.argv.includes("--size")) {
  const outputs = result.metafile.outputs;
  const key = (p) => Object.keys(outputs).find((k) => resolve(root, k) === resolve(root, p));
  /** Every file an output loads before it runs: itself and its static imports, transitively. */
  const closure = (file, seen = new Set()) => {
    if (seen.has(file)) return seen;
    seen.add(file);
    for (const imp of outputs[file].imports) if (imp.kind === "import-statement" && !imp.external) closure(key(imp.path), seen);
    return seen;
  };
  const gz = (files) => [...files].reduce((n, f) => n + gzipSync(readFileSync(resolve(root, f)), { level: 9 }).length, 0);
  const report = Object.fromEntries(["index", "mixer", "xkcd"].map((name) => [name, gz(closure(key(`dist/${name}.min.js`)))]));
  for (const [name, bytes] of Object.entries(report))
    console.log(`${name}: ${(bytes / 1024).toFixed(1)} kB gzip (with its static imports)`);
  if (report.index > CORE_BUDGET) {
    console.error(`core bundle is ${report.index} bytes gzip, over the ${CORE_BUDGET}-byte budget`);
    process.exit(1);
  }
}
