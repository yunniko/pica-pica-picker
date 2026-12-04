/** A swatch. `id` and `name` default to the hex; `code` is searchable (e.g. a thread number). */
export interface Swatch {
  id?: string;
  name?: string;
  hex: string;
  code?: string;
}
/** A palette. Swatches may be given as `swatches` or `colors`. `id` defaults to "palette-<position>", `name` to the id. */
export interface Palette {
  id?: string;
  name?: string;
  swatches?: Swatch[];
  colors?: Swatch[];
}
/** A swatch as the picker sees it (passed to custom sort comparators). */
export interface ResolvedSwatch {
  id: string;
  name: string;
  hex: string;
  code: string;
  index: number;
  paletteId: string;
  /** OKLCH lightness 0–1. */
  L: number;
  /** OKLCH chroma. */
  C: number;
  /** OKLCH hue in degrees. */
  h: number;
  /** OKHSL: hue in turns, saturation and lightness 0–1. */
  okhsl: { h: number; s: number; l: number };
}

export type Model = "lab" | "rgb" | "cmyk" | "okhsl";
export type BuiltinSort = "default" | "name" | "hue" | "sat" | "light";
export interface CustomSort {
  id: string;
  label: string;
  compare: (a: ResolvedSwatch, b: ResolvedSwatch) => number;
}
export type SimilarFilter = "hue" | "sat" | "light";
export type PickerLock = "all" | Model | "mixer" | (string & {});
export type NameSource = "xkcd" | "palettes" | "none";
export type InUseMode = "edit" | "show" | "off";
/** A mark: a bare id marks that id in every palette; `{ id, paletteId }` marks one palette's swatch. */
export type MarkEntry = string | { id: string; paletteId: string };

/** Selection details carried by preview / commit / cancel. id and paletteId are null for a freely picked colour. */
export interface PickerSelection {
  hex: string;
  id: string | null;
  paletteId: string | null;
}

export interface PicaPicaPickerEventMap {
  /** Every selection change (and every drag step). */
  preview: CustomEvent<PickerSelection>;
  /** OK pressed or commit() called; with confirm=false: every pick, a drag once on release. */
  commit: CustomEvent<PickerSelection>;
  /** Cancel pressed, Escape, or cancel() called. Detail is the unchanged current. Does not bubble: listen on the picker. */
  cancel: CustomEvent<PickerSelection>;
  /** A swatch was marked / unmarked as in use. Fires at once, independent of OK/Cancel. */
  inusechange: CustomEvent<{ id: string; paletteId: string; hex: string; inUse: boolean; all: MarkEntry[] }>;
  /** The user switched palette tab. */
  palettechange: CustomEvent<{ id: string }>;
  /** The eyedropper button was pressed (only with the `eyedropper` attribute). Set `current` with the result. */
  eyedropper: CustomEvent<{}>;
  /** Mixer add-on: the person changed the mixing field's shape. */
  shapechange: CustomEvent<{ shape: string }>;
  /** Mixer add-on: the person switched between mixing like light and like paint. */
  mixchange: CustomEvent<{ mode: "light" | "paint" }>;
  /** Mixer add-on: a corner was dragged (a = degrees, r = distance from centre 0–1). */
  cornerschange: CustomEvent<{ corners: Array<{ a: number; r: number }> }>;
  /** Mixer add-on: a lock button was toggled. */
  lockchange: CustomEvent<{ lockCorners: boolean; lockPosition: boolean }>;
  /** A sort button was pressed. `sort` uses the defaultSort form ("-light"). */
  sortchange: CustomEvent<{ sort: string; key: string; dir: 1 | -1 }>;
  /** Similar buttons or tolerance changed. `similar` uses the defaultSimilar form. */
  similarchange: CustomEvent<{ similar: Array<"hue" | "sat" | "light">; tolerance: number }>;
}

/**
 * Every visible or ARIA text, keyed as `strings` takes it. Importing "pica-pica-picker/mixer" adds the
 * Mixer's `mixer_*` keys. "{0}", "{1}" are filled in.
 */
export interface PickerStrings {
  /** Choose color */
  dialog: string;
  /** All colors */
  allColors: string;
  /** Swatch palettes */
  palettes: string;
  /** {0} · {1} colors */
  paletteTitle: string;
  /** Saturation and brightness */
  svField: string;
  /** Saturation {0}%, brightness {1}% */
  svValue: string;
  /** Hue */
  hue: string;
  /** Hex */
  hex: string;
  /** Not a color: use #RGB or #RRGGBB */
  hexInvalid: string;
  /** Search by name or number */
  search: string;
  /** Sort */
  sort: string;
  /** Sort by {0} */
  sortBy: string;
  /** default order */
  sort_default: string;
  /** name */
  sort_name: string;
  /** hue */
  sort_hue: string;
  /** saturation */
  sort_sat: string;
  /** lightness */
  sort_light: string;
  /** Similar to selected */
  similar: string;
  /** Similar */
  similarShort: string;
  /** Only similar {0} to selected */
  similarBy: string;
  /** Similarity tolerance */
  tolerance: string;
  /** {0}/{1} */
  count: string;
  /** {0} of {1} colors shown */
  countLive: string;
  /** Clear filters */
  clear: string;
  /** Swatches */
  swatches: string;
  /** No match */
  noMatch: string;
  /** Custom color */
  customColor: string;
  /** ≈ {0} */
  approx: string;
  /** in use */
  inUse: string;
  /** chosen */
  chosen: string;
  /** Mark in use */
  markInUse: string;
  /** In use — click to unmark */
  unmarkInUse: string;
  /** Same lightness */
  sameLightness: string;
  /** {0}% lighter */
  lighter: string;
  /** {0}% darker */
  darker: string;
  /** Same saturation */
  sameSaturation: string;
  /** {0}% more saturated */
  moreSaturated: string;
  /** {0}% less saturated */
  lessSaturated: string;
  /** Saturated vs grey */
  saturatedVsGrey: string;
  /** Current color with new color circle, and new color with current color circle */
  compare: string;
  /** Compared with current (perceptual, OKLCH) */
  compareTitle: string;
  /** OK */
  ok: string;
  /** Cancel */
  cancel: string;
  /** Out of gamut · clamped */
  outOfGamut: string;
  /** This Lab value is outside sRGB; the nearest displayable color is used */
  outOfGamutTitle: string;
  /** Pick color from image */
  eyedropper: string;
  /** The Mixer is not loaded */
  mixerMissing: string;
  /** Lab */
  model_lab: string;
  /** RGB */
  model_rgb: string;
  /** CMYK */
  model_cmyk: string;
  /** OKHSL */
  model_okhsl: string;
  /** Red */
  ch_rgb_r: string;
  /** Green */
  ch_rgb_g: string;
  /** Blue */
  ch_rgb_b: string;
  /** Lab lightness */
  ch_lab_l: string;
  /** Lab a (green–red) */
  ch_lab_a: string;
  /** Lab b (blue–yellow) */
  ch_lab_b: string;
  /** Cyan % */
  ch_cmyk_c: string;
  /** Magenta % */
  ch_cmyk_m: string;
  /** Yellow % */
  ch_cmyk_y: string;
  /** Black % */
  ch_cmyk_k: string;
  /** Hue */
  ch_okhsl_h: string;
  /** Saturation */
  ch_okhsl_s: string;
  /** Lightness */
  ch_okhsl_l: string;
}
/** The English defaults. */
export declare const DEFAULT_STRINGS: Readonly<PickerStrings>;

export declare class PicaPicaPicker extends HTMLElement {
  /**
   * Applied colour "#RRGGBB". Like `<input>.value`: an assignment applies at once and fires nothing. It keeps
   * the identity of the selected or applied swatch with that hex, else the active palette's match. Attribute: `current`.
   */
  current: string;
  /** Applied swatch by id. An id no palette has yet applies when one does; one assigned with `current` wins. Attribute: `selected-id`. */
  selectedId: string | null;
  /** The not-yet-committed selection. */
  readonly selected: PickerSelection;
  /** Swatch palettes, one tab each. `[]` is none; null restores the built-ins (Basic, PICO-8, Game Boy). */
  get palettes(): Palette[];
  set palettes(v: Palette[] | null);
  /** Swatches marked "in use" (corner mark): an id marks it in every palette, `{ id, paletteId }` in one. */
  inUse: MarkEntry[];
  /** Swatches marked "chosen" (tick), like `inUse`. Never changes the grid order. */
  chosen: MarkEntry[];
  /** Resolves once the DOM shows every change made so far (assignments are applied in one batch). */
  readonly updateComplete: Promise<void>;
  /**
   * Resolves once nearest-colour names are available and shown. The XKCD names load on demand at first
   * connect (import "pica-pica-picker/xkcd" to install them at once); other name sources resolve at once.
   */
  readonly namesReady: Promise<void>;
  /** Replace any visible or ARIA text; unset keys keep the English default. Reading gives every key in force. */
  get strings(): PickerStrings;
  set strings(v: Partial<PickerStrings> | null | undefined);

  /** The palette tab shown. Assigning one shows it; the person may switch later; null returns to `defaultPalette`. Attribute: `palette`. */
  get palette(): string | null;
  set palette(v: string | null);
  /** Starting palette id, used while `palette` is unassigned. Attribute: `default-palette`. */
  defaultPalette: string | null;
  /** Lock to one view with no tabs. Attribute: `only`. */
  only: PickerLock | null;
  /** Title text. Attribute: `heading`. */
  heading: string | null;
  /** Show the title row. Attribute: `show-heading="false"`. */
  showHeading: boolean;
  /** Hide the tab row (palette then comes from `palette`). Attribute: `show-tabs="false"`. */
  showTabs: boolean;
  /** Show the hex field. Attribute: `show-hex="false"`. */
  showHex: boolean;
  /** Show the colour name. Attribute: `show-name="false"`. */
  showName: boolean;
  /** Name for colours that are not swatches: XKCD names, the nearest palette swatch, or none. Attribute: `name-source`. */
  nameSource: NameSource;
  /** Lighter/darker + saturation readouts and the comparison chip. Attribute: `show-compare="false"`. */
  showCompare: boolean;
  /** OK/Cancel step. false: every pick commits at once (a drag once, on release). Attribute: `confirm="false"`. */
  confirm: boolean;
  /** 44 px targets (CSS variable --ppp-touch-size). Attribute: `touch`. */
  touch: boolean;
  /** Accent colour for selected buttons and OK; a hex also sets a readable on-accent text colour. Attribute: `accent`. */
  accent: string | null;
  /** "auto" follows prefers-color-scheme; "dark" or "light" fixes it. Attribute: `theme`. Style with `:state(dark)`, `:state(light)`. */
  theme: "auto" | "dark" | "light";
  /** Show an eyedropper button that fires `eyedropper`. Attribute: `eyedropper`. */
  eyedropper: boolean;
  /** Show the name and code search. Attribute: `show-search="false"`. */
  showSearch: boolean;
  /** Sort buttons in display order. Attribute: `sort-options="default light hue"`. */
  sortOptions: Array<BuiltinSort | CustomSort>;
  /** Starting sort: a sort id, "-" prefix for descending. Default "default" (palette order). */
  defaultSort: string;
  /** Similar buttons on at start. Attribute: `default-similar="hue light"`. */
  defaultSimilar: Array<"hue" | "sat" | "light">;
  /** Starting tolerance, 3–40 (default 15). Attribute: `default-tolerance`. */
  defaultTolerance: number;
  /** The sort shown, in defaultSort form. Assignable like `current`; null returns to `defaultSort`. */
  get sort(): string;
  set sort(v: string | null);
  /** Similar buttons on. Assignable; null returns to `defaultSimilar`. */
  get similar(): SimilarFilter[];
  set similar(v: SimilarFilter[] | null);
  /** The similar tolerance, 3–40. Assignable; null returns to `defaultTolerance`. */
  get tolerance(): number;
  set tolerance(v: number | null);
  /** "Similar" filters shown. Attribute: `filter-options="hue light"`. */
  filterOptions: SimilarFilter[];
  /** "filter" hides non-matching swatches; "fade" keeps them in place, dimmed. */
  similarMode: "filter" | "fade";
  /** Fixed similarity bands; replaces the tolerance slider. lightness/saturation in OKLab units (L 0–1, chroma), hue in degrees. */
  similarBands: { lightness?: number; hue?: number; saturation?: number } | null;
  /** Units for similarBands and the built-in similar filter. Attribute: `similar-units`. */
  similarUnits: "oklab" | "okhsl";
  /** Your own similarity rule (property only). Return true to keep the swatch. */
  similarTest:
    | ((
        ref: SimilarColor,
        swatch: SimilarColor & { id: string; name: string; code: string; paletteId: string },
        filter: {
          hue: boolean;
          saturation: boolean;
          lightness: boolean;
          tolerance: number;
          bands: { lightness: number; saturation: number; hue: number };
          units: "oklab" | "okhsl";
        }
      ) => boolean)
    | null;
  /** OKLCH chroma below which a colour counts as grey. Default 0.03. */
  greyChroma: number;
  /** In-use marks: `edit` shows them and lets the person toggle them, `show` only shows them, `off` hides them. Attribute: `in-use-mode`. */
  inUseMode: InUseMode;
  /** Slider sets in display order; [] or "none" for none. Attribute: `model-options="rgb lab"`. */
  modelOptions: Model[];
  /** Starting slider set, used while `model` is unassigned. */
  defaultModel: Model;
  /** The slider set shown. Assignable; null returns to `defaultModel`. */
  get model(): Model;
  set model(v: Model | null);
  /** Mixer add-on: the shape of the mixing field. Attribute: `shape`. */
  shape: "triangle" | "square" | "pentagon" | "hexagon" | "circle";
  /** Mixer add-on: mix like light or like paint. Attribute: `mix-mode`. */
  mixMode: "light" | "paint";
  /** Mixer add-on: 0–100, how much of the lightness slider's travel goes to mid-tones; 0 is linear. Attribute: `lightness-bias`. */
  lightnessBias: number;
  /** Mixer: hide corner handles. Attribute: `lock-corners`. */
  lockCorners: boolean;
  /** Mixer: the shape doesn't turn; outside colors show where they sit on the wheel. Attribute: `lock-position`. */
  lockPosition: boolean;

  /** Confirm the selection: fires `commit` and makes it current. */
  commit(): void;
  /** Drop the selection: fires `cancel` and goes back to the current colour. */
  cancel(): void;
  /**
   * Exact swatch name, else "≈ nearest" per nameSource. "" for none, and for an XKCD nearest name until
   * the names have loaded (see namesReady).
   */
  colorName(hex: string): string;

  addEventListener<K extends keyof PicaPicaPickerEventMap>(
    type: K,
    listener: (this: PicaPicaPicker, ev: PicaPicaPickerEventMap[K]) => any,
    options?: boolean | AddEventListenerOptions
  ): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof PicaPicaPickerEventMap>(
    type: K,
    listener: (this: PicaPicaPicker, ev: PicaPicaPickerEventMap[K]) => any,
    options?: boolean | EventListenerOptions
  ): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    "pica-pica-picker": PicaPicaPicker;
  }
}

export * from "./palettes.js";
export * from "./color.js";

/** Color data given to `similarTest`. OKLCH L 0–1, C chroma, h degrees; okhsl values 0–1 (hue in turns). */
export interface SimilarColor {
  hex: string;
  L: number;
  C: number;
  h: number;
  okhsl: { h: number; s: number; l: number };
}
