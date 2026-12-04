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
  /** Replace any visible or ARIA text; see DEFAULT_STRINGS for keys. */
  strings: Partial<Record<string, string>>;

  /** The palette tab shown. Assigning one shows it; the person may switch later; null returns to `defaultPalette`. Attribute: `palette`. */
  get palette(): string | null;
  set palette(v: string | null);
  /** Starting palette id, used while `palette` is unassigned. Attribute: `default-palette`. */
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
  /** Accent colour for selected buttons and OK; a hex also sets a readable on-accent text colour. Attribute: `accent`. */
  accent: string | null;
  /** "auto" follows prefers-color-scheme; "dark" or "light" fixes it. Attribute: `theme`. Style with `:state(dark)`, `:state(light)`. */
  theme: "auto" | "dark" | "light";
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
  inUseMode: InUseMode;
  /** Slider sets in display order; [] or "none" for none. Attribute: `model-options="rgb lab"`. */
  modelOptions: Model[];
  /** Starting slider set, used while `model` is unassigned. */
  defaultModel: Model;
  /** The slider set shown. Assignable; null returns to `defaultModel`. */
  get model(): Model;
  set model(v: Model | null);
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
