# Contributing

Thanks for helping with slidev-addon-diagram-js! Bug reports, ideas and pull requests are all welcome. For a larger change, open an [issue](https://github.com/emaarco/slidev-addon-diagram-js/issues) first so we can agree on the approach.

## Set up

You need Node 20 or newer.

```bash
git clone https://github.com/emaarco/slidev-addon-diagram-js.git
cd slidev-addon-diagram-js
npm install
```

The demo deck (`demo/slides.md`) shows every component and is the manual test deck. It runs on Slidev's default theme with only its own type and layout (`demo/style.css`: Geist, headings, centred cover and chapter slides) and sets no `--diagram-js-*` variable, so every diagram shows what a user's deck gets out of the box, and it loads the addon through `addons: ['@/..']` (the repository root), the way a user's deck loads it from npm. The demo models live in `demo/public/`. The Miragon look is shown and checked in [Miragon/brand-toolbox](https://github.com/Miragon/brand-toolbox) (`kits/slidev/deck`, chapter `04-diagrams`), which uses the addon under `@miragon/slidev-toolkit`.

The dev server runs behind [portless](https://portless.sh), a pinned devDependency, for a stable `.localhost` URL that also works per git worktree. Install its proxy once per machine (needs sudo once):

```bash
npx portless service install
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | the demo deck via portless → `https://slidev-addon-diagram-js.localhost` (in a git worktree `https://<worktree>.slidev-addon-diagram-js.localhost`) |
| `npm run dev:app` | the demo deck's Slidev server directly, without portless |
| `npm run build` | builds the demo deck into `demo/dist` |
| `npm run build:packed` | packs the addon (`npm pack`), installs the tarball into a copy of the demo deck, builds it there and opens every slide in Chromium: a component or `src/` file missing from `files` fails it, and so does a slide with a console error or a diagram that is not drawn. Needs `npx playwright install chromium` once |
| `npm run build:pages` | builds the demo deck for GitHub Pages (`--base /slidev-addon-diagram-js/`, into `demo/dist`) |
| `npm run export` / `npm run screenshot` | exports the demo deck to PDF / PNG, the quickest way to check the static viewers |
| `npm test` / `npm run test:watch` | the vitest suites under `tests/` (jsdom) |
| `npm run lint` | oxlint: correctness rules and the class-first rules of `tools/oxlint/` |
| `npm run lint:deps` | dependency-cruiser: module boundaries from `.dependency-cruiser.cjs` |
| `npm run knip` / `npm run knip:fix` | unused files, exports and dependencies |
| `npm run lint:bpmn` | bpmnlint: the demo models in `demo/public/` against the strict Miragon rules (a new model goes into the script under its engine) |

## Checks

The `Build` workflow runs on every pull request: its `build` job runs `lint`, `lint:deps`, `lint:bpmn`, `knip`, `test` and `build`, its `build-packed` job `build:packed`. Run them locally before you push.

## Project layout

| Folder | Holds |
|---|---|
| `components/<notation>/` | the public Vue components; Slidev registers every file here as a global, so nothing else may live there |
| `src/<notation>/` | one notation class per role, implementing the interfaces in `src/shared/lib/notation.ts` |
| `src/shared/` | the diagram-js infrastructure every notation uses |
| `tests/` | mirrors `components/`, `src/` and `tools/` |
| `docs/` | one page per notation, linked from the README, and `interactive.md` for what the interactive components share |
| `demo/` | the demo deck (`slides.md`) and its models (`public/`); not published |

Imports only point down (`components/` → `src/<notation>/` → `src/shared/`), and one notation never imports another. Adding a notation means a `components/<name>/` folder, a `src/<name>/` notation class, its entries in `vite.config.ts` `optimizeDeps.include` and tests; `src/wardley-maps/` is the smallest example. [AGENTS.md](./AGENTS.md) describes the architecture in detail.

## Pull requests

- Write the PR title as a [Conventional Commit](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`, `docs: …`); the `PR Title` workflow checks it, and it becomes the commit message on squash merge.
- Add or update tests for behaviour you change, and update the notation's page in `docs/` when its props change.
- Visible changes are easiest to review with a screenshot of the demo deck.

## Releases

Releases are automated with [release-please](https://github.com/googleapis/release-please). Conventional commits on `main` feed a release PR with the version bump and changelog; merging it tags the release, publishes to npm with provenance and deploys the demo deck to GitHub Pages.

To try a change in a real deck before it is released, run the `Release` workflow manually on the branch with a `beta_version` such as `2.2.0-beta.0`. It publishes that branch under the `beta` dist-tag without moving `latest`; a deck then pins the exact version (`npm i slidev-addon-diagram-js@2.2.0-beta.0`).
