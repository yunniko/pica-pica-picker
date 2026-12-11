// The picker's stylesheet: one constructable sheet shared by every picker (D012), colours only through
// `--ppp-*` tokens with dark and light presets (D015). The presets are data so a unit test can check
// their contrast; the only colour literals outside token declarations are the black and white rings
// drawn over user colours.

/** Theme presets: token → colour. Text pairs keep 4.5:1, control edges and states 3:1 (D015). */
export const THEMES = {
  dark: {
    bg: "#26272D",
    "bg-sunken": "#1B1C20",
    button: "#2F3037",
    "button-text": "#E6E6EA",
    text: "#E6E6EA",
    muted: "#A3A3AE",
    border: "#777883",
    rule: "#3A3B42",
    selected: "#3F4049",
    accent: "#4C8DFF",
    "on-accent": "#0B1020",
    warn: "#F5A524",
    "cell-edge": "rgba(255,255,255,.1)",
  },
  light: {
    bg: "#FFFFFF",
    "bg-sunken": "#F1F2F5",
    button: "#F6F7F9",
    "button-text": "#1F2024",
    text: "#1F2024",
    muted: "#5D606B",
    border: "#868994",
    rule: "#DCDDE2",
    selected: "#E3E5EA",
    accent: "#2563EB",
    "on-accent": "#FFFFFF",
    warn: "#9A5700",
    "cell-edge": "rgba(0,0,0,.14)",
  },
};

/** @param {Record<string, string>} t @param {string} scheme */
const tokens = (t, scheme) =>
  Object.entries(t)
    .map(([k, v]) => `--ppp-${k}:${v};`)
    .join("") + `color-scheme:${scheme};`;

// Tick marks over light and dark swatches (pseudo-elements, so a cell stays one node).
const tick = (/** @type {string} */ fg, /** @type {string} */ edge) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M20 6L9 17l-5-5' fill='none' stroke='${edge}' stroke-width='7' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M20 6L9 17l-5-5' fill='none' stroke='${fg}' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`;

export const STYLE = `
:host{${tokens(THEMES.light, "light")}
  --ppp-control-size:22px;--ppp-cell-size:20px;--ppp-touch-size:44px;--ppp-grid-height:110px;
  --hue-grad:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);
  --ctrl:var(--ppp-control-size);--cell:var(--ppp-cell-size);--fs:11px;--ico:14px;--ico-s:10px;--sv-h:112px;--hue-h:12px;--grid-h:var(--ppp-grid-height);--chip-w:48px;--chip-h:24px;
  display:block;box-sizing:border-box;min-width:240px;background:var(--ppp-bg);color:var(--ppp-text);font:400 var(--fs)/1.3 Inter,system-ui,sans-serif;padding:8px;user-select:none;-webkit-user-select:none}
@media (prefers-color-scheme:dark){:host(:not(:state(light))){${tokens(THEMES.dark, "dark")}}}
:host(:state(dark)){${tokens(THEMES.dark, "dark")}}
:host(:state(touch)){--ctrl:var(--ppp-touch-size);--cell:var(--ppp-touch-size);--fs:13px;--ico:18px;--ico-s:14px;--sv-h:150px;--hue-h:var(--ppp-touch-size);--grid-h:calc(var(--ppp-touch-size) * 4 + 14px);--chip-w:72px;--chip-h:36px;min-width:300px}
:host([hidden]){display:none}
*{box-sizing:border-box}
[hidden]{display:none !important}
.invisible{visibility:hidden}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.root{display:flex;flex-direction:column;gap:6px;container-type:inline-size}
.sec{display:flex;flex-direction:column;gap:6px}
.mono{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace}
.muted{color:var(--ppp-muted)}
.ic{width:var(--ico);height:var(--ico);flex:none;display:block}
.ic.s{width:var(--ico-s);height:var(--ico-s)}
.row{display:flex;align-items:center;gap:2px;min-width:0;min-height:var(--ctrl)}
.lead{color:var(--ppp-muted);font-weight:600;margin-right:4px;flex:none}
button{font:600 var(--fs) Inter,system-ui,sans-serif;height:var(--ctrl);min-width:var(--ctrl);padding:0 5px;border-radius:2px;display:inline-flex;align-items:center;justify-content:center;gap:3px;white-space:nowrap;cursor:pointer;border:1px solid var(--ppp-border);background:var(--ppp-button);color:var(--ppp-button-text)}
button[aria-pressed="true"].seg{border-color:var(--ppp-accent);background:var(--ppp-accent);color:var(--ppp-on-accent)}
:focus-visible{outline:2px solid var(--ppp-focus,var(--ppp-accent));outline-offset:1px}
input{font:400 var(--fs) 'JetBrains Mono',ui-monospace,monospace;height:var(--ctrl);border:1px solid var(--ppp-border);border-radius:2px;background:var(--ppp-bg-sunken);color:var(--ppp-text);padding:0 6px;min-width:0}
input[aria-invalid="true"]{border-color:var(--ppp-warn)}
.heading{color:var(--ppp-muted);font-weight:600;padding:2px 2px 0}
.tabs{display:flex;align-items:center;gap:2px;min-height:var(--ctrl)}
.tablist{display:flex;align-items:center;gap:2px;flex:1;min-width:0}
.grp{display:inline-flex;gap:2px;flex:none}
.tab{border:0;border-bottom:2px solid transparent;border-radius:2px 2px 0 0;background:transparent;color:var(--ppp-muted);padding:0 8px}
.tab[aria-selected="true"]{background:var(--ppp-selected);color:var(--ppp-text);border-bottom-color:var(--ppp-accent)}
.tab.icon{padding:0 6px}
.divider{width:1px;align-self:stretch;margin:3px 2px;background:var(--ppp-rule)}
.strip{display:flex;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--ppp-rule) transparent}
.strip .tab{flex:none}
.spacer{flex:1}
.sv{position:relative;height:var(--sv-h);border-radius:2px;cursor:crosshair;touch-action:pan-y}
.svk{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.track{position:relative;height:var(--ctrl);cursor:pointer;touch-action:pan-y}
.track.hue{height:var(--hue-h)}
.bar{position:absolute;left:0;right:0;top:50%;height:min(12px,calc(var(--ctrl) * .45));transform:translateY(-50%);border-radius:2px;box-shadow:inset 0 0 0 1px var(--ppp-cell-edge)}
.hue .bar{height:min(14px,100%);background:var(--hue-grad)}
.knob{position:absolute;top:50%;height:min(20px,calc(var(--ctrl) * .8));width:6px;margin-left:-3px;transform:translateY(-50%);border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.track input[type=range]{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;padding:0;border:0;pointer-events:none}
.track:focus-within .knob{box-shadow:0 0 0 1px #000,0 0 0 3px var(--ppp-focus,var(--ppp-accent))}
.hexrow{display:flex;align-items:center;gap:8px;min-height:var(--ctrl)}
.hex{width:76px;flex:none}
.cname{margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.cname.err{color:var(--ppp-warn)}
.models{border-top:1px solid var(--ppp-rule);padding-top:6px}
.gamut{margin-left:auto;color:var(--ppp-warn);font-size:calc(var(--fs) - 1px)}
.slider{display:flex;align-items:center;gap:6px}
.slider .lbl{width:12px;color:var(--ppp-muted);font-weight:600}
.slider .track{flex:1}
.slider .num{width:48px;padding:0 4px;text-align:right}
.search{position:relative}
.search .ic{position:absolute;left:6px;top:50%;transform:translateY(-50%);color:var(--ppp-muted)}
.search input{width:100%;padding-left:calc(var(--ico) + 12px);font-family:Inter,system-ui,sans-serif}
.count{margin-left:auto;color:var(--ppp-muted);min-width:5ch;text-align:right}
.clear{margin-left:4px}
.tolw{flex:1;min-width:40px;margin:0 6px;display:flex;cursor:pointer;touch-action:pan-y}
.tolv{width:4.5ch;text-align:right}
.dimc{opacity:.4}
.grid{position:relative;height:var(--grid-h);overflow-y:auto;padding:2px;background:var(--ppp-bg-sunken);border-radius:2px;outline-offset:-2px}
.win{position:relative}
.probe{position:absolute;top:0;left:0;visibility:hidden;width:var(--cell);height:var(--cell);pointer-events:none}
.cell{position:absolute;top:0;left:0;width:var(--cw);height:var(--cell);min-width:0;padding:0;border:0;border-radius:0;box-shadow:inset 0 0 0 1px var(--ppp-cell-edge)}
.cell.sel{box-shadow:inset 0 0 0 2px #fff,inset 0 0 0 3px #000;z-index:1}
.cell:focus-visible{outline:2px solid var(--ppp-focus,var(--ppp-accent));outline-offset:1px;z-index:2}
.cell.fade{opacity:.18}
.cell.inuse::before{content:"";position:absolute;top:2px;right:2px;width:5px;height:5px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.6)}
.cell.lt.inuse::before{background:#000;box-shadow:0 0 0 1px rgba(255,255,255,.6)}
.cell.chosen::after{content:"";position:absolute;left:1px;bottom:1px;width:max(9px,calc(var(--cell) * .45));height:max(9px,calc(var(--cell) * .45));background:${tick("%23fff", "rgba(0,0,0,.6)")} center/contain no-repeat}
.cell.lt.chosen::after{background-image:${tick("%23000", "rgba(255,255,255,.6)")}}
.empty{padding:12px 0;text-align:center;color:var(--ppp-muted)}
.info{display:flex;align-items:center;gap:8px;height:var(--ctrl)}
.isw{width:var(--ctrl);height:var(--ctrl);flex:none;box-shadow:inset 0 0 0 1px var(--ppp-cell-edge)}
.iname{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.iuse{padding:0}
.iuse[aria-pressed="true"]{border-color:var(--ppp-accent);background:transparent;color:var(--ppp-accent)}
.placeholder{padding:16px 4px;color:var(--ppp-muted);text-align:center}
.foot{display:flex;align-items:center;gap:8px;border-top:1px solid var(--ppp-rule);padding-top:8px;min-height:calc(var(--ctrl) + 9px)}
.chip{width:var(--chip-w);height:var(--chip-h);flex:none;display:block}
.chip .frame{fill:none;stroke:var(--ppp-cell-edge)}
.deltas{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;height:calc(2 * 1.3em + 2px);justify-content:center}
.deltas span{display:flex;align-items:center;gap:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.deltas .ic{color:var(--ppp-muted)}
.ok{border:0;background:var(--ppp-accent);color:var(--ppp-on-accent);padding:0 10px 0 6px}
@container (max-width:300px){
  .row{flex-wrap:wrap}
  .count{min-width:0}
  .hex{width:68px}
  .tablist{flex-wrap:wrap}
  .strip{flex-basis:100%}
  .foot{flex-wrap:wrap;row-gap:6px}
  .deltas{flex-basis:calc(100% - var(--chip-w) - 8px)}
  .foot>button:first-of-type{margin-left:auto}
}
@media (forced-colors:active){
  .cell,.sv,.bar,.isw,.chip,.svk,.knob,.mixer-host canvas{forced-color-adjust:none}
  button[aria-pressed="true"].seg,.ok{forced-color-adjust:none;background:Highlight;color:HighlightText;border-color:Highlight}
  .tab[aria-selected="true"]{border-bottom-color:Highlight;outline:1px solid CanvasText}
  .cell.fade{opacity:.35}
}
`;

/** @type {CSSStyleSheet | null} */
let shared = null;
/** The stylesheet, constructed once on first use (never at import, so SSR can load this module). */
export function sheet() {
  if (!shared) {
    shared = new CSSStyleSheet();
    shared.replaceSync(STYLE);
  }
  return shared;
}
