# Deploy log — pica-pica-picker

| Date       | Commit  | What changed                                             | How verified                                                                                                                                      |
| ---------- | ------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-03 | fd859be | First public release 0.7.0; configurator on GitHub Pages | Pages and CI runs green; live page loaded in Chromium: picker, Mixer, header image, commit logged, no errors or 4xx                               |
| 2026-12-03 | ad9af34 | 0.7.0 published to npm, approved by the Owner            | `npm install pica-pica-picker` in a clean folder: 0.7.0, component and colour imports work; jsDelivr npm URL 200                                  |
| 2026-12-04 | 70b3711 | Configurator for 0.7.1 on GitHub Pages; tag v0.7.1       | CI and Pages green; live page headless: generated Threads code complete, 640 cells, no errors or 4xx                                              |
| 2026-12-04 | 70b3711 | 0.7.1 published to npm                                   | `npm view`: latest 0.7.1; clean install imports root, `/color`, `/palettes`; jsDelivr 0.7.1 index.js and mixer.js 200                             |
| 2026-12-04 | 727c3cd | Configurator for 0.8.0 on GitHub Pages; tag v0.8.0       | Pages workflow green; npm 0.8.0 publish staged, awaiting the Owner's approval on npmjs.com (D007)                                                 |
| 2026-12-04 | 727c3cd | 0.8.0 published to npm, approved by the Owner            | `npm view`: latest 0.8.0; clean install imports `/color` (incl. `maxChroma`) and `/palettes`, 4 `.d.ts`; jsDelivr 0.8.0 index.js and mixer.js 200 |
| 2026-12-05 | 7e4bc4b | Configurator for 0.9.0 on GitHub Pages; tag v0.9.0       | Pages workflow green; CI green on all 7 jobs; npm 0.9.0 publish staged, awaiting the Owner's approval on npmjs.com (D007)                         |
| 2026-12-05 | 7e4bc4b | 0.9.0 published to npm, approved by the Owner            | `npm view`: latest 0.9.0 (checked 2026-12-11); clean install imports `/color`; jsDelivr 0.9.0 `dist/index.min.js` 200                             |
| 2026-12-11 | 7344d81 | Configurator with the touch-scroll fix on GitHub Pages   | Pages workflow green; CI green; not yet on npm                                                                                                    |
