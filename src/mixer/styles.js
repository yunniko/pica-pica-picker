// The Mixer's stylesheet, adopted next to the picker's own (D012). The only colour literals are the
// black and white rings drawn over user colours (D015).

const STYLE = `
.mx-field{position:relative;margin:0 auto;touch-action:pan-y;cursor:crosshair}
.mx-ring{position:absolute;inset:0;border-radius:50%}
.mx-cover{position:absolute;border-radius:50%;background:var(--ppp-bg)}
.mx-rk{position:absolute;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.mx-shape,.mx-over{position:absolute;transform-origin:50% 50%}
.mx-shape canvas{width:100%;height:100%;display:block}
.mx-over{pointer-events:none}
.mx-mark{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;box-shadow:0 0 0 1px #000}
.mx-mark.free{width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border-style:dashed}
.mx-h{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--ppp-bg);border:2px solid #fff;box-shadow:0 0 0 1px #000;box-sizing:border-box}
.mx-h:focus-visible{outline:2px solid var(--ppp-focus,var(--ppp-accent));outline-offset:2px}
.mx-field:focus-visible{outline:2px solid var(--ppp-focus,var(--ppp-accent));outline-offset:2px;border-radius:50%}
.mx-shp svg{width:var(--ico);height:var(--ico)}
.mx-row{flex-wrap:wrap}
.mx-lv{width:4.5ch;text-align:right}
@media (forced-colors:active){.mx-ring,.mx-shape,.mx-cover,.mx-rk,.mx-mark,.mx-h{forced-color-adjust:none}}
`;

/** @type {CSSStyleSheet | null} */
let SHEET = null;
/** The Mixer's constructable sheet, shared by every Mixer; built on first use. */
function mixerSheet() {
  if (!SHEET) {
    SHEET = new CSSStyleSheet();
    SHEET.replaceSync(STYLE);
  }
  return SHEET;
}

/**
 * Adopt the Mixer sheet into the shadow root holding `host`, once.
 * @param {HTMLElement} host
 */
export function adoptMixerSheet(host) {
  const root = host.getRootNode();
  if (root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(mixerSheet()))
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, mixerSheet()];
}

export { STYLE as MIXER_STYLE };
