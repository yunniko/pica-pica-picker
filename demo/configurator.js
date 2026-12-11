// Configurator: every option of <pica-pica-picker> as a form control, a live picker rebuilt on each change,
// the HTML/JS that reproduces it, and the events it fires. State lives in the URL hash so a setup can be shared.
import { BASIC, PICO8, GAMEBOY, DEFAULT_STRINGS } from "../src/index.js";

const TAG = "pica-pica-picker";
// The release the generated code loads from the CDN, as minified bundles (tests/snippets.spec.mjs keeps it
// in step with package.json).
const CDN = "https://cdn.jsdelivr.net/npm/pica-pica-picker@0.9.0/dist/";

/* ---------- demo palettes ---------- */

function hslHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return (
    "#" +
    [f(0), f(8), f(4)]
      .map((x) =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
      .toUpperCase()
  );
}

const THREADS = {
  id: "threads",
  name: "Threads",
  swatches: Array.from({ length: 640 }, (_, i) => ({
    id: "T" + (i + 1),
    code: String(i + 1).padStart(4, "0"),
    name: "Thread " + (i + 1),
    hex: hslHex((i * 137.5) % 360, 30 + (i % 5) * 15, 25 + (i % 7) * 10),
  })),
};

const CUSTOM_EXAMPLE = JSON.stringify(
  [
    {
      id: "brand",
      name: "Brand",
      swatches: [
        { id: "ink", code: "01", name: "Ink", hex: "#1B1B2F" },
        { id: "paper", code: "02", name: "Paper", hex: "#F4F1EA" },
        { id: "signal", code: "03", name: "Signal red", hex: "#E34234" },
        { id: "sea", code: "04", name: "Sea", hex: "#1D7A8C" },
      ],
    },
  ],
  null,
  2
);

const PALETTE_SETS = {
  default: { label: "Built-in (Basic, PICO-8, Game Boy)", get: () => null, code: null },
  pico8: { label: "PICO-8 only", get: () => [PICO8], code: "[PICO8]" },
  threads: { label: "640 numbered threads", get: () => [THREADS], code: "[threads] // 640 swatches with codes" },
  custom: { label: "Custom JSON", get: null, code: null },
};

/* ---------- option schema ---------- */
// kind: bool | text | num | range | select | chips | color | json
// attr: the element attribute (null = property only or configurator-only). def: the picker's own default.

const SORTS = ["default", "name", "hue", "sat", "light"];
const FILTERS = ["hue", "sat", "light"];
const MODELS = ["lab", "rgb", "cmyk", "okhsl"];

const GROUPS = [
  {
    title: "Color and commit",
    fields: [
      { key: "current", kind: "color", attr: "current", def: "#E34234", label: "Current color" },
      { key: "confirm", kind: "bool", attr: "confirm", def: true, label: "OK / Cancel step", hint: "Off: every pick commits at once" },
      { key: "touch", kind: "bool", attr: "touch", def: false, label: "Touch size (44 px)" },
      { key: "eyedropper", kind: "bool", attr: "eyedropper", def: false, label: "Eyedropper button" },
    ],
  },
  {
    title: "Palettes",
    fields: [
      {
        key: "paletteSet",
        kind: "select",
        attr: null,
        def: "default",
        label: "Swatches",
        options: Object.entries(PALETTE_SETS).map(([v, p]) => [v, p.label]),
      },
      {
        key: "customJson",
        kind: "json",
        attr: null,
        def: CUSTOM_EXAMPLE,
        label: "Palettes JSON",
        showIf: (s) => s.paletteSet === "custom",
      },
      {
        key: "defaultPalette",
        kind: "select",
        attr: "default-palette",
        def: "",
        label: "Starting palette",
        options: () => [["", "first"], ...paletteIds().map((id) => [id, id])],
      },
      { key: "marks", kind: "bool", attr: null, def: true, label: "Example in-use and chosen marks" },
      { key: "inUseMode", kind: "select", attr: "in-use-mode", def: "edit", label: "In-use marks", options: ["edit", "show", "off"] },
    ],
  },
  {
    title: "What is shown",
    fields: [
      {
        key: "only",
        kind: "select",
        attr: "only",
        def: "",
        label: "Lock to one view",
        options: () => [["", "no lock"], "all", ...MODELS, "mixer", ...paletteIds()],
      },
      { key: "showTabs", kind: "bool", attr: "show-tabs", def: true, label: "Tabs" },
      { key: "showHeading", kind: "bool", attr: "show-heading", def: true, label: "Heading" },
      { key: "heading", kind: "text", attr: "heading", def: "", label: "Heading text", placeholder: "view name" },
      { key: "showHex", kind: "bool", attr: "show-hex", def: true, label: "Hex field" },
      { key: "showName", kind: "bool", attr: "show-name", def: true, label: "Color name" },
      {
        key: "nameSource",
        kind: "select",
        attr: "name-source",
        def: "xkcd",
        label: "Names for free colors",
        options: ["xkcd", "palettes", "none"],
      },
      { key: "showCompare", kind: "bool", attr: "show-compare", def: true, label: "Compare readouts" },
    ],
  },
  {
    title: "Search, sort and similar",
    fields: [
      { key: "showSearch", kind: "bool", attr: "show-search", def: true, label: "Search" },
      { key: "sortOptions", kind: "chips", attr: "sort-options", def: SORTS, label: "Sort buttons", options: SORTS },
      {
        key: "defaultSort",
        kind: "select",
        attr: "default-sort",
        def: "default",
        label: "Starting sort",
        options: SORTS.flatMap((s) => (s === "default" ? [s] : [s, "-" + s])),
      },
      { key: "filterOptions", kind: "chips", attr: "filter-options", def: FILTERS, label: "Similar buttons", options: FILTERS },
      { key: "defaultSimilar", kind: "chips", attr: "default-similar", def: [], label: "Similar on at start", options: FILTERS },
      {
        key: "similarMode",
        kind: "select",
        attr: "similar-mode",
        def: "filter",
        label: "Non-matching swatches",
        options: [
          ["filter", "hide"],
          ["fade", "fade"],
        ],
      },
      { key: "defaultTolerance", kind: "range", attr: "default-tolerance", def: 15, min: 3, max: 40, step: 1, label: "Starting tolerance" },
      { key: "similarUnits", kind: "select", attr: "similar-units", def: "oklab", label: "Similarity units", options: ["oklab", "okhsl"] },
      { key: "greyChroma", kind: "num", attr: "grey-chroma", def: 0.03, min: 0, max: 0.2, step: 0.005, label: "Grey below chroma" },
    ],
  },
  {
    title: "Sliders",
    fields: [
      { key: "modelOptions", kind: "chips", attr: "model-options", def: MODELS, label: "Slider sets", options: MODELS },
      { key: "defaultModel", kind: "select", attr: "default-model", def: "rgb", label: "Starting set", options: MODELS },
    ],
  },
  {
    title: "Mixer add-on",
    fields: [
      { key: "mixer", kind: "bool", attr: null, def: true, label: "Include the Mixer", hint: "~25 KB, adds a tab" },
      {
        key: "shape",
        kind: "select",
        attr: "shape",
        def: "triangle",
        label: "Shape",
        options: ["triangle", "square", "pentagon", "hexagon", "circle"],
        showIf: (s) => s.mixer,
      },
      {
        key: "mixMode",
        kind: "select",
        attr: "mix-mode",
        def: "light",
        label: "Mix like",
        options: [
          ["light", "light"],
          ["paint", "paint"],
        ],
        showIf: (s) => s.mixer,
      },
      {
        key: "lightnessBias",
        kind: "range",
        attr: "lightness-bias",
        def: 100,
        min: 0,
        max: 100,
        step: 1,
        label: "Mid-tone bias",
        showIf: (s) => s.mixer,
      },
      { key: "lockCorners", kind: "bool", attr: "lock-corners", def: false, label: "Lock corners", showIf: (s) => s.mixer },
      { key: "lockPosition", kind: "bool", attr: "lock-position", def: false, label: "Lock position", showIf: (s) => s.mixer },
    ],
  },
  {
    title: "Look",
    fields: [
      {
        key: "theme",
        kind: "select",
        attr: null,
        def: "dark",
        label: "Theme",
        options: [
          ["dark", "dark (built in)"],
          ["light", "light"],
        ],
      },
      { key: "accent", kind: "color", attr: "accent", def: "", label: "Accent", placeholder: "#4C8DFF" },
      { key: "width", kind: "range", attr: null, def: 300, min: 240, max: 520, step: 10, label: "Width (px)" },
      { key: "cellSize", kind: "range", attr: null, def: 20, min: 12, max: 40, step: 1, label: "Swatch size (px)" },
      { key: "gridHeight", kind: "range", attr: null, def: 110, min: 60, max: 400, step: 10, label: "Grid height (px)" },
      { key: "stage", kind: "select", attr: null, def: "dark", label: "Page behind", options: ["dark", "light", "checker"] },
    ],
  },
];

const FIELDS = GROUPS.flatMap((g) => g.fields);
const BY_KEY = Object.fromEntries(FIELDS.map((f) => [f.key, f]));

const LIGHT_THEME = {
  "--ppp-bg": "#FFFFFF",
  "--ppp-bg-sunken": "#F1F2F5",
  "--ppp-border": "#C9CBD3",
  "--ppp-button": "#E9EAEE",
  "--ppp-text": "#1C1D22",
  "--ppp-muted": "#5F6170",
  "--ppp-warn": "#9A5B00",
};

/* ---------- state ---------- */

const defaults = () => Object.fromEntries(FIELDS.map((f) => [f.key, Array.isArray(f.def) ? [...f.def] : f.def]));

function readHash() {
  const s = defaults();
  try {
    const raw = decodeURIComponent(location.hash.slice(1));
    if (raw) {
      const saved = JSON.parse(raw);
      for (const k of Object.keys(saved)) if (k in BY_KEY) s[k] = saved[k];
    }
  } catch {
    /* a broken link just opens the defaults */
  }
  return s;
}

function writeHash() {
  const d = defaults();
  const diff = Object.fromEntries(Object.entries(state).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(d[k])));
  const hash = Object.keys(diff).length ? "#" + encodeURIComponent(JSON.stringify(diff)) : "";
  history.replaceState(null, "", location.pathname + location.search + hash);
}

let state = readHash();
let jsonError = "";

function customPalettes() {
  try {
    const v = JSON.parse(state.customJson);
    if (!Array.isArray(v)) throw new Error("expected an array of palettes");
    for (const p of v) {
      if (!p || typeof p.id !== "string" || !Array.isArray(p.swatches || p.colors))
        throw new Error("each palette needs an id and swatches");
    }
    jsonError = "";
    return v;
  } catch (e) {
    jsonError = "Not used: " + e.message;
    return null;
  }
}

function currentPalettes() {
  if (state.paletteSet === "custom") return customPalettes();
  jsonError = "";
  return PALETTE_SETS[state.paletteSet]?.get() ?? null;
}

function paletteIds() {
  return (currentPalettes() || [BASIC, PICO8, GAMEBOY]).map((p) => p.id);
}

function exampleMarks() {
  const pals = currentPalettes() || [BASIC, PICO8, GAMEBOY];
  const sw = (pals[0].swatches || pals[0].colors || []).map((s) => s.id || s.hex);
  return { inUse: sw.filter((_, i) => i % 7 === 2).slice(0, 4), chosen: sw.filter((_, i) => i % 9 === 4).slice(0, 3) };
}

/* ---------- form ---------- */

const form = document.getElementById("form");

function optList(f) {
  const list = typeof f.options === "function" ? f.options() : f.options;
  return list.map((o) => (Array.isArray(o) ? o : [o, o]));
}

function control(f) {
  const id = "f-" + f.key;
  const v = state[f.key];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const hint = f.hint ? `<small>${esc(f.hint)}</small>` : "";
  switch (f.kind) {
    case "bool":
      return `<div class="field check"><input type="checkbox" id="${id}" data-k="${f.key}" ${v ? "checked" : ""}><label for="${id}">${esc(f.label)}${hint}</label></div>`;
    case "text":
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><input type="text" id="${id}" data-k="${f.key}" value="${esc(v)}" placeholder="${esc(f.placeholder || "")}"></div>`;
    case "color":
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><span class="color-in"><span class="sw" style="background:${esc(v || f.placeholder || "transparent")}"></span><input type="text" id="${id}" data-k="${f.key}" value="${esc(v)}" placeholder="${esc(f.placeholder || "")}" spellcheck="false" maxlength="7" aria-describedby="${f.key}-err"${colorNote(v) ? ' aria-invalid="true"' : ""}></span><p class="error" id="${f.key}-err">${esc(colorNote(v))}</p></div>`;
    case "num":
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><input type="number" id="${id}" data-k="${f.key}" value="${v}" min="${f.min}" max="${f.max}" step="${f.step}"></div>`;
    case "range":
      return `<div class="field"><label for="${id}">${esc(f.label)} <small>${v}</small></label><input type="range" id="${id}" data-k="${f.key}" value="${v}" min="${f.min}" max="${f.max}" step="${f.step}"></div>`;
    case "select":
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" data-k="${f.key}">${optList(f)
        .map(([val, lab]) => `<option value="${esc(val)}" ${val === v ? "selected" : ""}>${esc(lab)}</option>`)
        .join("")}</select></div>`;
    case "chips":
      return `<div class="field wide"><span class="lbl" id="${id}">${esc(f.label)}</span><div class="chips" role="group" aria-labelledby="${id}">${optList(
        f
      )
        .map(
          ([val, lab]) =>
            `<label><input type="checkbox" data-k="${f.key}" data-v="${esc(val)}" ${v.includes(val) ? "checked" : ""}>${esc(lab)}</label>`
        )
        .join("")}</div></div>`;
    case "json":
      return `<div class="field wide"><label for="${id}">${esc(f.label)}</label><textarea id="${id}" data-k="${f.key}" spellcheck="false">${esc(v)}</textarea><p class="error" id="json-err">${esc(jsonError)}</p></div>`;
  }
  return "";
}

function renderForm() {
  const focused = document.activeElement?.id;
  currentPalettes(); // refresh jsonError before drawing
  form.innerHTML = GROUPS.map(
    (g) =>
      `<fieldset><legend>${g.title}</legend>${g.fields
        .filter((f) => !f.showIf || f.showIf(state))
        .map(control)
        .join("")}</fieldset>`
  ).join("");
  if (focused) document.getElementById(focused)?.focus();
}

function onInput(e) {
  const el = e.target;
  const k = el.dataset.k;
  if (!k) return;
  const f = BY_KEY[k];
  if (f.kind === "chips") {
    const set = new Set(state[k]);
    el.checked ? set.add(el.dataset.v) : set.delete(el.dataset.v);
    state[k] = optList(f)
      .map(([v]) => v)
      .filter((v) => set.has(v)); // keep display order
  } else if (f.kind === "bool") state[k] = el.checked;
  else if (f.kind === "num" || f.kind === "range") state[k] = Number(el.value);
  else state[k] = el.value;

  if (k === "mixer" && state.mixer && !mixerLoaded) {
    writeHash();
    location.reload(); // the Mixer registers globally and cannot be unloaded, so loading it is a page-level choice
    return;
  }
  if (k === "mixer" && !state.mixer && mixerLoaded) {
    writeHash();
    location.reload();
    return;
  }
  const typing = e.type === "input" && (f.kind === "text" || f.kind === "color" || f.kind === "json");
  if (f.kind === "range") el.previousElementSibling.querySelector("small").textContent = el.value;
  if (f.kind === "color") {
    el.previousElementSibling.style.background = el.value || f.placeholder || "transparent";
    const note = colorNote(el.value);
    document.getElementById(f.key + "-err").textContent = note;
    if (note) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
  }
  if (!typing || f.kind !== "json") {
    if (
      !typing &&
      (f.showIf || k === "paletteSet" || ["paletteSet", "mixer"].some((d) => GROUPS.some((g) => g.fields.some((x) => x.showIf && d === k))))
    )
      renderForm();
  }
  if (f.kind === "json") {
    currentPalettes();
    document.getElementById("json-err").textContent = jsonError;
  }
  if (k === "paletteSet" || k === "customJson") {
    if (!paletteIds().includes(state.defaultPalette)) state.defaultPalette = "";
    if (state.only && !["all", "mixer", ...MODELS, ...paletteIds()].includes(state.only)) state.only = "";
    if (!typing) renderForm();
  }
  update();
}

form.addEventListener("input", onInput);
form.addEventListener("change", (e) => {
  // selects and checkboxes fire both; text fields re-render dependent controls once editing ends
  if (e.target.matches("select, input[type=checkbox]")) return;
  if (e.target.dataset.k === "customJson") renderForm();
});

/* ---------- live picker ---------- */

const host = document.getElementById("host");
const log = document.getElementById("log");
const curSw = document.getElementById("cur-sw");
const curHex = document.getElementById("cur-hex");
let mixerLoaded = false;

const isColor = (v) => /^#([0-9a-f]{3}){1,2}$/i.test(v);

// Says why a typed color is not used yet (the picker keeps the last valid one); "" for a color or empty (the default).
function colorNote(v) {
  return !v || isColor(v) ? "" : "Not a color. Use #RGB or #RRGGBB.";
}

function attrValue(f, v) {
  // Returns the attribute string to set, or null to leave the attribute off (the picker's default applies).
  if (f.attr === null) return null;
  if (f.kind === "bool") {
    if (v === f.def) return null;
    return v ? "" : "false";
  }
  if (f.kind === "chips") {
    if (JSON.stringify(v) === JSON.stringify(f.def)) return null;
    return v.length ? v.join(" ") : "none";
  }
  if (v === "" || v === null || v === undefined) return null;
  if (String(v) === String(f.def)) return null;
  if (f.kind === "color" && !isColor(v)) return null;
  return String(v);
}

function cssVars() {
  const vars = {};
  if (state.theme === "light") Object.assign(vars, LIGHT_THEME);
  if (state.cellSize !== BY_KEY.cellSize.def) vars["--ppp-cell-size"] = state.cellSize + "px";
  if (state.gridHeight !== BY_KEY.gridHeight.def) vars["--ppp-grid-height"] = state.gridHeight + "px";
  return vars;
}

// A run of the same event (a drag fires preview on every step) shares one line: its count and latest detail.
// The log is not a live region, so a screen reader does not read each step aloud.
function say(type, detail) {
  let li = log.firstElementChild;
  if (li?.dataset.type === type) li.dataset.n = String(+li.dataset.n + 1);
  else {
    li = document.createElement("li");
    li.dataset.type = type;
    li.dataset.n = "1";
    li.innerHTML = `<b></b> <i></i> <span></span>`;
    li.firstChild.textContent = type;
    log.prepend(li);
    while (log.children.length > 60) log.lastChild.remove();
  }
  li.children[1].textContent = li.dataset.n === "1" ? "" : "×" + li.dataset.n;
  li.lastChild.textContent = detail && Object.keys(detail).length ? JSON.stringify(detail) : "";
}

const EVENTS = [
  "preview",
  "commit",
  "cancel",
  "inusechange",
  "palettechange",
  "eyedropper",
  "sortchange",
  "similarchange",
  "shapechange",
  "mixchange",
  "cornerschange",
  "lockchange",
];

function showCurrent(hex) {
  curSw.style.background = hex;
  curHex.textContent = hex;
}

// The picker is built once and each option change is written to it in place, so what the person did in it
// (the committed color and its swatch, the sort, the palette tab) survives the change (D010).
let picker = null,
  appliedCurrent = null,
  palettesKey = null,
  marksKey = null,
  cssKeys = [];

function createPicker() {
  const el = document.createElement(TAG);
  for (const t of EVENTS) el.addEventListener(t, (e) => say(t, e.detail));
  el.addEventListener("commit", (e) => showCurrent(e.detail.hex));
  el.addEventListener("eyedropper", async () => {
    if (!("EyeDropper" in window))
      return say("note", { eyedropper: "this browser has no EyeDropper API; read a color from your own canvas" });
    try {
      el.current = (await new window.EyeDropper().open()).sRGBHex;
      showCurrent(el.current);
    } catch {
      /* the person cancelled */
    }
  });
  return el;
}

// Editing a start value here should show it, so the setting it starts is handed back to it.
const STARTS = {
  "default-palette": "palette",
  "default-sort": "sort",
  "default-similar": "similar",
  "default-tolerance": "tolerance",
  "default-model": "model",
};

function syncPicker() {
  const el = (picker ??= createPicker());
  for (const f of FIELDS) {
    if (!f.attr || f.key === "current") continue;
    const a = attrValue(f, state[f.key]);
    if (a === el.getAttribute(f.attr)) continue;
    if (a === null) el.removeAttribute(f.attr);
    else el.setAttribute(f.attr, a);
    if (STARTS[f.attr] && el.isConnected) el[STARTS[f.attr]] = null;
  }
  // "Current color" is written only when it changes to a valid color, as a host would write a value.
  if (isColor(state.current) && state.current !== appliedCurrent) {
    el.current = appliedCurrent = state.current;
    showCurrent(el.current);
  }
  const pk = state.paletteSet + "\u0000" + (state.paletteSet === "custom" ? state.customJson : "");
  if (pk !== palettesKey) {
    palettesKey = pk;
    el.palettes = currentPalettes(); // null: the built-ins
  }
  const mk = pk + "\u0000" + state.marks;
  if (mk !== marksKey) {
    marksKey = mk;
    Object.assign(el, state.marks ? exampleMarks() : { inUse: [], chosen: [] });
  }
  el.style.width = state.width + "px";
  const vars = cssVars();
  for (const k of cssKeys) if (!(k in vars)) el.style.removeProperty(k);
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  cssKeys = Object.keys(vars);
  if (!el.isConnected) {
    host.replaceChildren(el);
    showCurrent(el.current);
  }
}

/* ---------- generated code ---------- */

function escAttr(v) {
  return String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function codeFor() {
  const attrs = [];
  for (const f of FIELDS) {
    const a = attrValue(f, state[f.key]);
    if (a === null) continue;
    attrs.push(a === "" ? f.attr : `${f.attr}="${escAttr(a)}"`);
  }
  const vars = cssVars();
  const style = [`width: ${state.width}px`, ...Object.entries(vars).map(([k, v]) => `${k}: ${v}`)];
  const open = `<${TAG} id="picker"${attrs.length ? "\n  " + attrs.join("\n  ") + "\n" : ""}></${TAG}>`;

  const js = [];
  // Runs as pasted in a plain page: the import map resolves the package names from the CDN.
  // With a bundler, drop the import map; the imports stay the same.
  const map = { "pica-pica-picker": CDN + "index.min.js" };
  if (state.mixer) map["pica-pica-picker/mixer"] = CDN + "mixer.min.js";
  const importMap = [
    '<script type="importmap">',
    "  " + JSON.stringify({ imports: map }, null, 2).replace(/\n/g, "\n  "),
    "</script>",
  ].join("\n");
  js.push(`import ${state.paletteSet === "pico8" ? "{ PICO8 } from " : ""}"pica-pica-picker";`);
  if (state.mixer) js.push(`import "pica-pica-picker/mixer";`);
  js.push("");
  js.push(`const picker = document.getElementById("picker");`);
  if (state.paletteSet === "threads") {
    const sample = THREADS.swatches.slice(0, 3).map((c) => "    " + JSON.stringify(c) + ",");
    js.push(
      [
        "const threads = {",
        '  id: "threads",',
        '  name: "Threads",',
        "  swatches: [",
        ...sample,
        "    // … your other swatches: { id, code, name, hex }",
        "  ],",
        "};",
      ].join("\n")
    );
    js.push(`picker.palettes = [threads];`);
  } else if (state.paletteSet === "pico8") js.push(`picker.palettes = [PICO8];`);
  else if (state.paletteSet === "custom" && customPalettes())
    js.push(`picker.palettes = ${JSON.stringify(customPalettes(), null, 2).replace(/\n/g, "\n")};`);
  if (state.marks) {
    const m = exampleMarks();
    js.push(`picker.inUse = ${JSON.stringify(m.inUse)};`);
    js.push(`picker.chosen = ${JSON.stringify(m.chosen)};`);
  }
  js.push(`picker.addEventListener("preview", (e) => console.log("preview", e.detail.hex));`);
  js.push(`picker.addEventListener("commit", (e) => console.log("commit", e.detail)); // { hex, id, paletteId }`);
  if (state.confirm) js.push(`picker.addEventListener("cancel", () => console.log("cancel"));`);
  if (state.eyedropper)
    js.push(
      `picker.addEventListener("eyedropper", async () => {\n  if ("EyeDropper" in window) picker.current = (await new EyeDropper().open()).sRGBHex;\n});`
    );

  return [
    `<style>\n  #picker {\n    ${style.join(";\n    ")};\n  }\n</style>`,
    "",
    open,
    "",
    importMap,
    `<script type="module">`,
    ...js.map((l) => (l ? "  " + l.replace(/\n/g, "\n  ") : "")),
    `</script>`,
  ].join("\n");
}

/* ---------- wiring ---------- */

const out = document.getElementById("out");
const stageBg = document.getElementById("stage-bg");
const copied = document.getElementById("copied");

function update() {
  writeHash();
  stageBg.className = "stage-bg" + (state.stage === "dark" ? "" : " " + state.stage);
  syncPicker();
  out.textContent = codeFor();
}

async function copy(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    copied.textContent = what + " copied.";
  } catch {
    copied.textContent = "Copy failed: select the text and copy it by hand.";
  }
  setTimeout(() => (copied.textContent = ""), 2500);
}

document.getElementById("copy").addEventListener("click", () => copy(out.textContent, "Code"));
document.getElementById("share").addEventListener("click", () => copy(location.href, "Link"));
document.getElementById("reset").addEventListener("click", () => {
  const hadMixer = state.mixer;
  state = defaults();
  writeHash();
  if (hadMixer !== state.mixer) return location.reload();
  log.replaceChildren();
  renderForm();
  update();
});

if (state.mixer) {
  await import("../src/mixer.js");
  mixerLoaded = true;
}
renderForm();
update();

// Exposed for the e2e test of this page.
window.__configurator = {
  get state() {
    return state;
  },
  codeFor,
  DEFAULT_STRINGS,
};
