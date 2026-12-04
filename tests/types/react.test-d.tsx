// Compile-only checks for the "pica-pica-picker/react" JSX types (D017). Run: npm run test:types.
import type {} from "pica-pica-picker/react";
import type { PicaPicaPicker } from "pica-pica-picker";

const ref = { current: null as PicaPicaPicker | null };
export const ok = (
  <pica-pica-picker
    ref={ref}
    current="#123456"
    confirm={false}
    sortOptions={["hue", "light"]}
    defaultSort="-hue"
    strings={{ ok: "Použít" }}
    oncommit={(e) => e.detail.hex.toUpperCase()}
    oninusechange={(e) => e.detail.inUse}
    className="picker"
  />
);
// @ts-expect-error not an option
export const bad1 = <pica-pica-picker sortt="hue" />;
// @ts-expect-error read-only: the picker sets it
export const bad2 = <pica-pica-picker updateComplete={Promise.resolve()} />;
// @ts-expect-error the detail is a PickerSelection
export const bad3 = <pica-pica-picker oncommit={(e) => e.detail.nope} />;
// @ts-expect-error not a string key
export const bad4 = <pica-pica-picker strings={{ okay: "x" }} />;
