// Each package entry's source module and the minified bundle `npm run build` makes of it. The test server
// answers the source with the bundle under PPP_DIST=1, and the snippet spec answers a CDN bundle with its
// source otherwise.
export const DIST_ENTRIES = { "src/index.js": "dist/index.min.js", "src/mixer.js": "dist/mixer.min.js" };
