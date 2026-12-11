# Contributing

Thanks for helping. Bug reports, small fixes and palette data are all welcome.

## Reporting

- **A bug**: open an issue with the bug form. Say which browser and version you used and what you
  expected to see; a link to a page or a short snippet that shows the problem helps most.
- **An idea**: open an issue with the feature form before writing code, so we can agree on the shape
  first. The picker has no runtime dependencies and needs no build step, and changes keep it that way.
- **A security problem**: don't open an issue; see [SECURITY.md](SECURITY.md).

## Working on the code

You need Node 22, the version CI uses.

```sh
npm ci
npx playwright install chromium   # firefox webkit too, for the full browser run
npm run serve                     # http://localhost:4173/demo/
```

Before you open a pull request:

```sh
npm test                 # Prettier, ESLint, tsc, knip, API and package checks, unit, types, Chromium e2e
npm run test:e2e:all     # optional: Chromium, Firefox and WebKit
```

`npm run format` fixes formatting. A change to the public API also changes the matching `.d.ts`
file (`npm run check:api` tells you when they disagree). `src/icons.js`, `src/mixer/icons.js` and
`src/xkcd.js` are generated: change `scripts/gen-icons.mjs` or `scripts/gen-xkcd.mjs` and run
`npm run gen`.

[HANDOVER.md](HANDOVER.md) explains how the code is laid out and which rules the checks don't
catch; `docs/decisions/` records why things are the way they are.

## Pull requests

- One change per pull request, with a test that fails without it.
- Add a line under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md) when users will notice the change.
- By contributing you agree that your work is released under the project's [MIT licence](LICENSE).
