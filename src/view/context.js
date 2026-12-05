// The boundary between the element and the modules that draw it. The element builds one context
// and stores it under a module-private symbol; views and the Mixer receive it instead of reaching
// into the element's private fields.
import { warnOnce } from "../core/diagnostics.js";

export const CONTEXT = Symbol("pica-pica-picker context");

/** @typedef {{ [CONTEXT]: PickerContext }} ContextOwner a picker element, as its own modules see it */
/**
 * What the Mixer may use of the picker (D014). Internal: it changes with MIXER_PROTOCOL, never in public.
 * @typedef {object} PickerHost
 * @property {() => string} selection the selected hex
 * @property {(name: string) => any} option
 * @property {(name: string, v: unknown) => void} setOption store a value the person chose in the Mixer
 * @property {(hex: string, drag?: boolean) => void} select
 * @property {() => void} endDrag a drag or key step ended (commits it when confirm is off)
 * @property {(key: string, fn: () => void) => void} frame
 * @property {() => void} flush
 * @property {(key: string) => string} t
 * @property {(type: string, detail: unknown) => void} emit
 * @property {() => void} update redraw the picker's values
 * @property {(el: Element | null) => boolean} focused
 * @property {{ corners: { shape: string, corners: import("../mixer/geometry.js").Corner[] } | null }} panelState kept across re-mounts
 */
/** @typedef {{ update(): void, destroy?(): void }} MountedMixer */
/** @typedef {{ protocol: number, label?: string, title?: string, mount: (picker: PickerHost, host: HTMLElement) => MountedMixer }} MixerRegistration */

/** Bumped whenever PickerHost or MixerRegistration changes; a Mixer built for another protocol is refused. */
export const MIXER_PROTOCOL = 1;

const shared = /** @type {Record<symbol, any>} */ (/** @type {unknown} */ (globalThis));
const KEY = Symbol.for("pica-pica-picker/registry@" + MIXER_PROTOCOL);
/**
 * The registered Mixer add-on and the connected pickers it is offered to. It is shared through a global
 * keyed by protocol, so a Mixer loaded from another copy of the package (a CDN and a bundle) still reaches
 * the element that won `customElements.define`, and a Mixer from an incompatible copy does not.
 * @type {{ mixer: MixerRegistration | null, live: Set<PickerContext> }}
 */
export const registry = (shared[KEY] ??= { mixer: null, live: new Set() });

/**
 * Register the Mixer (called by `pica-pica-picker/mixer`) and redraw every connected picker.
 * @param {MixerRegistration} mixer
 */
export function registerMixer(mixer) {
  if (mixer.protocol !== MIXER_PROTOCOL) {
    warnOnce(
      "mixer-protocol",
      `mixer: protocol ${mixer.protocol} does not match this picker's ${MIXER_PROTOCOL}; load the Mixer from the same version`
    );
    return;
  }
  registry.mixer = mixer;
  registry.live.forEach((ctx) => ctx.render());
}

/**
 * The Mixer's view of a picker.
 * @param {PickerContext} ctx
 * @returns {PickerHost}
 */
export function hostFor(ctx) {
  return {
    selection: () => ctx.s.sel,
    option: ctx.get,
    setOption: ctx.setOption,
    select: (hex, drag = false) => ctx.select(hex, {}, drag),
    endDrag: ctx.endDrag,
    frame: ctx.frame,
    flush: ctx.flush,
    t: ctx.t,
    emit: ctx.emit,
    update: ctx.update,
    focused: ctx.focused,
    panelState: ctx.mixerState,
  };
}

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
 * @property {MountedMixer | null} mixer the mounted Mixer, if its panel was built
 * @property {{ sel: string, text: string } | null} hexError a rejected hex entry, shown until the selection moves
 * @property {number} ver bumped when every region's text changes (the strings)
 * @property {PickerHost["panelState"]} mixerState what the Mixer keeps across re-mounts
 * @property {(name: string) => any} get
 * @property {(name: string, v: unknown) => void} setOption store a value the person chose in the Mixer, without re-rendering
 * @property {(setting: import("./current-values.js").Setting) => void} touch the person changed a setting; its default-* option no longer applies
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
 * @property {(sw: NormSwatch) => boolean} isInUse
 * @property {(sw: NormSwatch) => boolean} isChosen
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
