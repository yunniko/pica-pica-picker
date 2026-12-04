// The boundary between the element and the modules that draw it. The element builds one context
// and stores it under a module-private symbol; views and the Mixer receive it instead of reaching
// into the element's private fields.

export const CONTEXT = Symbol("pica-pica-picker context");

/** @typedef {{ [CONTEXT]: PickerContext }} ContextOwner a picker element, as the Mixer sees it */
/** @typedef {{ label?: string, title?: string, mount: (picker: ContextOwner, host: HTMLElement) => { update(): void } }} MixerRegistration */

/**
 * The registered Mixer add-on (see `registerMixer`), shared by every picker.
 * @type {{ mixer: MixerRegistration | null }}
 */
export const registry = { mixer: null };

/** @typedef {import("../core/palette-model.js").NormSwatch} NormSwatch */
/** @typedef {import("../core/palette-model.js").NormPalette} NormPalette */
/** @typedef {import("../core/selection.js").SelectOpts} SelectOpts */
/** @typedef {{ mode: "all" | "mixer" | "sw", model?: string | null, pal?: NormPalette, label: string | null }} Lock */
/** @typedef {import("./grid.js").GridState} GridState */
/**
 * @typedef {object} PickerContext
 * @property {HTMLElement & { current: string, commit(): void, cancel(): void, colorName(hex: string): string }} el
 * @property {ShadowRoot} root
 * @property {import("../core/selection.js").ViewState} s
 * @property {{ mode: string, model: string | null } | null} built what the shadow DOM was last built for
 * @property {GridState | null} grid
 * @property {{ update(): void, destroy?(): void } | null} mixer the mounted Mixer, if its panel was built
 * @property {{ sel: string, text: string } | null} hexError a rejected hex entry, shown until the selection moves
 * @property {number} ver bumped when every region's text changes (the strings)
 * @property {{ shape: string, corners: import("../mixer/geometry.js").Corner[] } | null} mixerCorners corners kept across Mixer re-mounts
 * @property {(name: string) => any} get
 * @property {(name: string, v: unknown) => void} setQuiet set an option without re-rendering (the Mixer's own controls)
 * @property {(key: string) => string} t
 * @property {() => NormPalette[]} palettes
 * @property {() => NormPalette} activePalette
 * @property {() => Lock | null} lock
 * @property {() => "all" | "mixer" | "sw"} mode
 * @property {() => string[]} models
 * @property {() => string | null} model
 * @property {() => import("../core/options.js").SortOption[]} sorts
 * @property {() => string[]} filters
 * @property {() => number} grey
 * @property {(id: string | null | undefined, paletteId?: string | null) => NormSwatch | null} swatchById
 * @property {(hex: string) => { id?: string, paletteId?: string }} idFor
 * @property {(hex: string, opts: SelectOpts, drag?: boolean) => void} select
 * @property {() => void} endDrag
 * @property {(sw: NormSwatch | null | undefined) => void} toggleUse
 * @property {(id: string) => boolean} isInUse
 * @property {(id: string) => boolean} isChosen
 * @property {() => void} update
 * @property {() => void} render
 * @property {(type: string, detail: unknown) => void} emit
 * @property {() => void} emitSort
 * @property {() => void} emitSimilar
 * @property {(key: string, fn: () => void) => void} frame
 * @property {(key: string, ms: number, fn: () => void) => void} later debounced, cancelled on disconnect
 * @property {() => void} flush
 * @property {(sel: string) => any} q
 * @property {(el: Element | null) => boolean} focused
 */
