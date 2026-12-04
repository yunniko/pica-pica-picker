// Optional add-on: `import 'pica-pica-picker/mixer'` adds the Mixer tab (experimental).
// A hue ring with a rotatable shape (triangle, square, pentagon, hexagon or circle). Corners are hues;
// inside, they mix like light (perceptual, toward grey) or like paint (Kubelka–Munk via spectral.js).
// Lightness is a separate slider whose distribution favours mid tones (option lightnessBias 0–100).
// The parts live in mixer/: geometry, gamut, pigments, image and the panel itself. The Mixer talks to the
// picker only through PickerHost; registering is internal and versioned (D014). This module exports nothing.
import "./pica-pica-picker.js";
import { registerMixer, MIXER_PROTOCOL } from "./view/context.js";
import { Mixer } from "./mixer/panel.js";

registerMixer({
  protocol: MIXER_PROTOCOL,
  label: "Mixer",
  title: "Mixer — shapes inside a hue ring (experimental)",
  mount: (picker, host) => new Mixer(picker, host),
});
