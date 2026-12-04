// Types for "pica-pica-picker/mixer". Importing the module registers the Mixer tab on every picker.
// It exports nothing: the Mixer talks to the picker through an internal, versioned interface (D014).
// Its interface text is replaced through the picker's `strings`, so it adds its keys there.
export {};

declare module "pica-pica-picker" {
  interface PickerStrings {
    /** Color mixer */
    mixer_field?: string;
    /** Hue {0}°, {1}, mixed like {2} */
    mixer_fieldValue?: string;
    /** Shape */
    mixer_shapes?: string;
    /** Triangle */
    mixer_triangle?: string;
    /** Square */
    mixer_square?: string;
    /** Pentagon */
    mixer_pentagon?: string;
    /** Hexagon */
    mixer_hexagon?: string;
    /** Circle */
    mixer_circle?: string;
    /** Mixing */
    mixer_mix?: string;
    /** Mix like light: toward grey */
    mixer_light?: string;
    /** Mix like paint: blue + yellow = green */
    mixer_paint?: string;
    /** light */
    mixer_lightWord?: string;
    /** paint */
    mixer_paintWord?: string;
    /** Lock corners (drag corner handles to reshape) */
    mixer_lockCorners?: string;
    /** Corners locked */
    mixer_cornersLocked?: string;
    /** Lock position (shape stops turning) */
    mixer_lockPosition?: string;
    /** Position locked: colors from elsewhere show where they sit on the wheel */
    mixer_positionLocked?: string;
    /** Lightness */
    mixer_lightness?: string;
    /** Corner {0} */
    mixer_corner?: string;
    /** Hue {0}° from corner 1, {1}% from the center */
    mixer_cornerValue?: string;
    /** Selected color (set outside the mixer) */
    mixer_outside?: string;
  }
}
