// Types for "pica-pica-picker/react": JSX typing for <pica-pica-picker> in React 19. Types only; there
// is no runtime module. Import it once (`import type {} from "pica-pica-picker/react"`) and register the
// element as usual with `import "pica-pica-picker"`. React 19 sets props the element has as properties,
// and turns `on<name>` props into listeners for the event named exactly <name>, so events are
// `oncommit`, `onpreview`… in lower case (D017).
import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { PicaPicaPicker, PicaPicaPickerEventMap, PickerStrings } from "pica-pica-picker";

type IfEquals<X, Y, A, B> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? A : B;
/** Keys the element adds to HTMLElement that can be assigned and are not methods. */
type WritableKeys<T> = {
  [K in keyof T]-?: T[K] extends (...a: any[]) => any ? never : IfEquals<{ [Q in K]: T[K] }, { -readonly [Q in K]: T[K] }, K, never>;
}[Exclude<keyof T, keyof HTMLElement>];

/** The picker's options and current values, as React props. */
export type PicaPicaPickerProps = Partial<Omit<Pick<PicaPicaPicker, WritableKeys<PicaPicaPicker>>, "strings">> & {
  strings?: Partial<PickerStrings> | null;
} & {
  [K in keyof PicaPicaPickerEventMap as `on${K}`]?: (ev: PicaPicaPickerEventMap[K]) => void;
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "pica-pica-picker": DetailedHTMLProps<HTMLAttributes<PicaPicaPicker>, PicaPicaPicker> & PicaPicaPickerProps;
    }
  }
}
