# D012 · Persistent shell, region updates, one windowed grid

Date: 2026-12-04 · Goal: G-002 M3 · Status: active (superseded by: —)
Context: Every option change rebuilt the shadow DOM, and the grid kept one styled subtree per swatch: 556 ms rebuild, 456 ms sort, 4.6 kB per swatch at 10,000 swatches.
Decision: The shell is built once and its regions update in place; the swatch grid always renders only the rows in view, one childless button per cell, in visual order; styles are one shared constructable sheet.
Force: judgment — backed by the measurements above, not compelled by them.
Rejected: lit-html (a runtime dependency, D001); `content-visibility` (node memory and the `order` restyle stay); windowing above a threshold (two code paths); `innerHTML` with focus restore (the rebuild cost stays).
Consequence: Nothing rebuilds the shell after the first render; a change marks a region dirty. Grid code may not assume a cell exists for every swatch. Browser floor: Chrome/Edge 111, Firefox 113, Safari 16.4.
Evidence: docs/reviews/2026-12-04-full-evaluation.md; docs/reviews/2026-12-04-architecture-plan.md
