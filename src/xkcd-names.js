// `import "pica-pica-picker/xkcd"`: installs the XKCD colour names at once, so `colorName()` answers nearest
// names from the first call instead of after the table's lazy load (D013).
import { XKCD_RAW } from "./xkcd.js";
import { installXkcd } from "./core/names.js";

installXkcd(XKCD_RAW);
