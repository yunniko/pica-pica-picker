// Types for "pica-pica-picker/mixer". Importing the module registers the Mixer tab on every picker;
// the Mixer class itself is exported only for advanced use (a custom registerMixer wrapper).
import type { PicaPicaPicker } from "./index.js";

export declare class Mixer {
  constructor(picker: PicaPicaPicker, host: HTMLElement);
  /** Redraw from the picker's current selection. */
  update(): void;
}
