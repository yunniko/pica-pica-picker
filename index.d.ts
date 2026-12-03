/** A swatch. `id` defaults to the hex; `code` is searchable (e.g. a thread number). */
export interface Swatch {
  id?: string;
  name: string;
  hex: string;
  code?: string;
}
/** A palette. Swatches may be given as `swatches` or `colors`. */
export interface Palette {
  id: string;
  name: string;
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
  L: number;
  C: number;
  h: number;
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
  /** Cancel pressed, Escape, or cancel() called. Detail is the unchanged current. */
  cancel: CustomEvent<PickerSelection>;
  /** A swatch was marked / unmarked as in use. Fires at once, independent of OK/Cancel. */
  inusechange: CustomEvent<{ id: string; paletteId: string; hex: string; inUse: boolean; all: string[] }>;
  /** The user switched palette tab. */
  palettechange: CustomEvent<{ id: string }>;
  /** The eyedropper button was pressed (only with the `eyedropper` attribute). Set `current` with the result. */
  eyedropper: CustomEvent<{}>;
  /** Mixer add-on: shape or mix mode changed. */
  shapechange: CustomEvent<{ shape: string }>;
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

export declare const DEFAULT_STRINGS: Record<string, string>;

export declare class PicaPicaPicker extends HTMLElement {
  /** Applied colour "#RRGGBB". Setting it resets the selection (as a free colour). Attribute: `current`. */
  current: string;
  /** Applied swatch by id; the picker opens with it selected and scrolled into view. Attribute: `selected-id`. */
  selectedId: string | null;
  /** The not-yet-committed selection. */
  readonly selected: PickerSelection;
  /** Swatch palettes, one tab each. Defaults to Basic, PICO-8, Game Boy. */
  palettes: Palette[];
  /** Swatch ids marked "in use" (corner mark). */
  inUse: string[];
  /** Swatch ids marked "chosen" (tick). Never changes the grid order. */
  chosen: string[];
  /** Replace any visible or ARIA text; see DEFAULT_STRINGS for keys. */
  strings: Partial<Record<string, string>>;

  /** Controlled active palette id. Attribute: `palette`. */
  palette: string | null;
  /** Uncontrolled starting palette id. Attribute: `default-palette`. */
  defaultPalette: string | null;
  /** Lock to one view with no tabs. Attribute: `only`. */
  only: PickerLock | null;
  /** Title text. Attribute: `heading`. */
  heading: string | null;
  showHeading: boolean;
  /** Hide the tab row (palette then comes from `palette`). Attribute: `show-tabs="false"`. */
  showTabs: boolean;
  showHex: boolean;
  showName: boolean;
  nameSource: NameSource;
  /** Lighter/darker + saturation readouts and the comparison chip. Attribute: `show-compare="false"`. */
  showCompare: boolean;
  /** OK/Cancel step. false: every pick commits at once (a drag once, on release). Attribute: `confirm="false"`. */
  confirm: boolean;
  /** 44 px targets (CSS variable --ppp-touch-size). Attribute: `touch`. */
  touch: boolean;
  accent: string | null;
  /** Show an eyedropper button that fires `eyedropper`. Attribute: `eyedropper`. */
  eyedropper: boolean;
  showSearch: boolean;
  /** Sort buttons in display order. Attribute: `sort-options="default light hue"`. */
  sortOptions: Array<BuiltinSort | CustomSort>;
  /** Starting sort: a sort id, "-" prefix for descending. Default "default" (palette order). */
  defaultSort: string;
  /** Similar buttons on at start. Attribute: `default-similar="hue light"`. */
  defaultSimilar: Array<"hue" | "sat" | "light">;
  /** Starting tolerance, 3–40 (default 15). Attribute: `default-tolerance`. */
  defaultTolerance: number;
  /** Current sort, in defaultSort form (read-only). */
  readonly sort: string;
  /** Similar buttons currently on (read-only). */
  readonly similar: Array<"hue" | "sat" | "light">;
  /** Current tolerance (read-only). */
  readonly tolerance: number;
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
  inUseMode: InUseMode;
  /** Slider sets in display order; [] or "none" for none. Attribute: `model-options="rgb lab"`. */
  modelOptions: Model[];
  defaultModel: Model;
  /** Mixer add-on settings. */
  shape: "triangle" | "square" | "pentagon" | "hexagon" | "circle";
  mixMode: "light" | "paint";
  lightnessBias: number;
  /** Mixer: hide corner handles. Attribute: `lock-corners`. */
  lockCorners: boolean;
  /** Mixer: the shape doesn't turn; outside colors show where they sit on the wheel. Attribute: `lock-position`. */
  lockPosition: boolean;

  commit(): void;
  cancel(): void;
  /** Exact swatch name, else "≈ nearest" per nameSource ("" for none). */
  colorName(hex: string): string;

  static registerMixer(mixer: {
    label?: string;
    title?: string;
    mount: (picker: PicaPicaPicker, host: HTMLElement) => { update(): void };
  }): void;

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

export declare const BASIC: Palette;
export declare const PICO8: Palette;
export declare const GAMEBOY: Palette;
export declare const DEFAULT_PALETTES: Palette[];

export declare function normalizeHex(input: string): string | null;
export declare function hexToRgb(hex: string): [number, number, number];
export declare function rgbToHex(rgb: number[]): string;
export declare function hexToHsv(hex: string): { h: number; s: number; v: number };
export declare function hsvToHex(hsv: { h: number; s: number; v: number }): string;
export declare function hexToOklab(hex: string): { L: number; a: number; b: number };
export declare function hexToOklch(hex: string): { L: number; C: number; h: number };
export declare function oklabDistance2(p: { L: number; a: number; b: number }, q: { L: number; a: number; b: number }): number;
export declare function compareColors(
  current: string,
  next: string
): { lightness: number; saturation: number | null; currentIsGrey: boolean; nextIsGrey: boolean };
export declare function hexToLab(hex: string): [number, number, number];
export declare function labToRgb(L: number, a: number, b: number): [number, number, number];
export declare function isInGamut(rgb: number[]): boolean;
export declare function hexToCmyk(hex: string): [number, number, number, number];
export declare function cmykToRgb(c: number, m: number, y: number, k: number): [number, number, number];
export declare function hexToOkhsl(hex: string, prevHue?: number): [number, number, number];
export declare function okhslToRgb(h: number, s: number, l: number): [number, number, number];

/** Color data given to `similarTest`. OKLCH L 0–1, C chroma, h degrees; okhsl values 0–1 (hue in turns). */
export interface SimilarColor {
  hex: string;
  L: number;
  C: number;
  h: number;
  okhsl: { h: number; s: number; l: number };
}
