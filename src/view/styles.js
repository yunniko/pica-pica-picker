// The picker's stylesheet (one per shadow root).

export const STYLE = `
:host{--ppp-bg:#26272D;--ppp-bg-sunken:#1B1C20;--ppp-border:#3A3B42;--ppp-button:#2F3037;--ppp-text:#E6E6EA;--ppp-muted:#9A9AA5;--ppp-accent:#4C8DFF;--ppp-on-accent:#FFFFFF;--ppp-warn:#F5A524;--ppp-focus:var(--ppp-accent);
  --ppp-control-size:22px;--ppp-cell-size:20px;--ppp-touch-size:44px;--ppp-grid-height:110px;
  --ctrl:var(--ppp-control-size);--cell:var(--ppp-cell-size);--fs:11px;--ico:14px;--ico-s:10px;--sv-h:112px;--hue-h:12px;--grid-h:var(--ppp-grid-height);--chip-w:48px;--chip-h:24px;
  display:block;box-sizing:border-box;background:var(--ppp-bg);color:var(--ppp-text);font:400 var(--fs)/1.3 Inter,system-ui,sans-serif;padding:8px;user-select:none;-webkit-user-select:none}
:host([touch]:not([touch="false"])){--ctrl:var(--ppp-touch-size);--cell:var(--ppp-touch-size);--fs:13px;--ico:18px;--ico-s:14px;--sv-h:150px;--hue-h:var(--ppp-touch-size);--grid-h:calc(var(--ppp-touch-size) * 4 + 14px);--chip-w:72px;--chip-h:36px}
:host([hidden]){display:none}
*{box-sizing:border-box}
[hidden]{display:none !important}
.invisible{visibility:hidden}
.root{display:flex;flex-direction:column;gap:6px}
.sec{display:flex;flex-direction:column;gap:6px}
.mono{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace}
.muted{color:var(--ppp-muted)}
.ic{width:var(--ico);height:var(--ico);flex:none;display:block}
.ic.s{width:var(--ico-s);height:var(--ico-s)}
.row{display:flex;align-items:center;gap:2px;min-width:0;min-height:var(--ctrl)}
.lead{display:flex;color:var(--ppp-muted);width:calc(var(--ico) + 6px);flex:none}
button{font:600 var(--fs) Inter,system-ui,sans-serif;height:var(--ctrl);min-width:var(--ctrl);padding:0 5px;border-radius:2px;display:inline-flex;align-items:center;justify-content:center;gap:3px;white-space:nowrap;cursor:pointer;border:1px solid var(--ppp-border);background:var(--ppp-button);color:#C9C9D1}
button[aria-pressed="true"].seg{border-color:var(--ppp-accent);background:var(--ppp-accent);color:var(--ppp-on-accent)}
:focus-visible{outline:2px solid var(--ppp-focus);outline-offset:1px}
input{font:400 var(--fs) 'JetBrains Mono',ui-monospace,monospace;height:var(--ctrl);border:1px solid var(--ppp-border);border-radius:2px;background:var(--ppp-bg-sunken);color:var(--ppp-text);padding:0 6px;min-width:0}
.heading{color:var(--ppp-muted);font-weight:600;padding:2px 2px 0}
.tabs{display:flex;align-items:center;gap:2px;min-height:var(--ctrl)}
.tab{border:0;background:transparent;color:var(--ppp-muted);padding:0 8px}
.tab[aria-selected="true"]{background:var(--ppp-border);color:#fff}
.tab.icon{padding:0 6px}
.divider{width:1px;align-self:stretch;margin:3px 2px;background:var(--ppp-border)}
.strip{display:flex;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--ppp-border) transparent}
.strip .tab{flex:none}
.spacer{flex:1}
.sv{position:relative;height:var(--sv-h);border-radius:2px;cursor:crosshair;touch-action:none}
.svk{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.track{position:relative;height:var(--ctrl)}
.track.hue{height:var(--hue-h)}
.bar{position:absolute;left:0;right:0;top:50%;height:min(12px,calc(var(--ctrl) * .45));transform:translateY(-50%);border-radius:2px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.hue .bar{height:min(14px,100%);background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}
.knob{position:absolute;top:50%;height:min(20px,calc(var(--ctrl) * .8));width:6px;margin-left:-3px;transform:translateY(-50%);border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.track input[type=range]{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;padding:0;border:0}
.track:focus-within .knob{box-shadow:0 0 0 1px #000,0 0 0 3px var(--ppp-focus)}
.hexrow{display:flex;align-items:center;gap:8px;min-height:var(--ctrl)}
.hex{width:76px}
.cname{margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.models{border-top:1px solid var(--ppp-border);padding-top:6px}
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
.tol{flex:1;min-width:0;margin:0 6px;height:var(--ctrl);accent-color:var(--ppp-accent);padding:0;border:0;background:none}
.tolv{width:3ch;text-align:right}
.dimc{opacity:.4}
.grid{position:relative;height:var(--grid-h);overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--cell),1fr));grid-auto-rows:var(--cell);gap:2px;align-content:start;padding:2px;background:var(--ppp-bg-sunken);border-radius:2px;outline-offset:-2px}
.cell{position:relative;height:var(--cell);min-width:0;padding:0;border:0;border-radius:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.cell.sel{outline:2px solid #fff;outline-offset:-2px;box-shadow:inset 0 0 0 3px #000;z-index:1}
.cell:focus-visible{outline:2px solid var(--ppp-focus);outline-offset:0;z-index:2}
.cell.fade{opacity:.18}
.cell .use{position:absolute;top:2px;right:2px;width:5px;height:5px;display:none}
.cell.inuse .use{display:block}
.cell .tick{position:absolute;left:1px;bottom:1px;width:max(9px,calc(var(--cell) * .45));height:max(9px,calc(var(--cell) * .45));display:none}
.cell.chosen .tick{display:block}
.empty{grid-column:1/-1;padding:12px 0;text-align:center;color:var(--ppp-muted)}
.info{display:flex;align-items:center;gap:8px;height:var(--ctrl)}
.isw{width:var(--ctrl);height:var(--ctrl);flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.15)}
.iname{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.iuse{padding:0}
.iuse[aria-pressed="true"]{border-color:var(--ppp-accent);background:transparent;color:var(--ppp-accent)}
footer{display:flex;align-items:center;gap:8px;border-top:1px solid var(--ppp-border);padding-top:8px;min-height:calc(var(--ctrl) + 9px)}
.chip{width:var(--chip-w);height:var(--chip-h);flex:none;display:block}
.deltas{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;height:calc(2 * 1.3em + 2px);justify-content:center}
.deltas span{display:flex;align-items:center;gap:4px;white-space:nowrap;overflow:hidden}
.deltas .ic{color:var(--ppp-muted)}
.ok{border:0;background:var(--ppp-accent);color:var(--ppp-on-accent);padding:0 10px 0 6px}
`;
