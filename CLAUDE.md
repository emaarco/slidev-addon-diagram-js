# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Slidev addon that displays diagram-js based models in presentations: BPMN 2.0 processes (via bpmn-js), DMN decisions (via dmn-js), and Team Topologies, Wardley Maps and Event Storming boards (via the Miragon renderers). It replaces the former `slidev-addon-bpmn` and `slidev-addon-dmn` packages and is laid out so further diagram-js modelers can be added next to them.

## Development Commands

```bash
# Run the example deck through portless for a stable, git-worktree-aware .localhost URL.
# One-time per machine: `npx portless service install` (needs sudo).
npm run dev

# Run the dev server directly, without portless (plain port, no stable URL)
npm run dev:app

# Build the example presentation
npm run build

# Export presentation to PDF
npm run export

# Export presentation to PNG screenshots
npm run screenshot

# Run the unit tests (vitest + jsdom)
npm test

# Lint the code (oxlint: correctness rules + the class-first rules below)
npm run lint

# Lint the module graph (layering + modeler isolation + utils leaves + no-circular rules)
npm run lint:deps

# Find unused files, exports and dependencies (knip)
npm run knip

# Lint the demo BPMN models (bpmnlint + @miragon/bpmnlint-plugin-rules, strict)
npm run lint:bpmn
```

## Code Hygiene

Four static-analysis gates run in the `Build` CI workflow (`.github/workflows/build.yml`):

- **`lint`** (oxlint, config in `.oxlintrc.json`) — correctness rules, `max-classes-per-file: 1`, and
  `architecture/no-top-level-functions` (`tools/oxlint/architecture-plugin.mjs`).
- **`lint:deps`** (dependency-cruiser) — enforces the module boundaries in `.dependency-cruiser.cjs`.
- **`knip`** (config in `knip.ts`) — flags unused files, exports and dependencies.
  Entry points are `setup/main.ts` (Slidev auto-loads it to register the components)
  and `components/**/*.vue` (the published surface external decks import). `@slidev/client`
  and `@slidev/types` come from the `@slidev/cli` peer dependency, and
  `@miragon/slidev-toolkit` is the theme in `example.md`'s frontmatter — all three are
  imported outside what knip can see, so they're listed under `ignoreDependencies`
  (as is `@miragon/bpmnlint-plugin-rules`, which only `.bpmnlintrc` names).
- **`lint:bpmn`** (bpmnlint) — the demo models in `public/` against `bpmnlint:recommended`,
  `@miragon/rules/strict` and the engine's `camunda-compat` layer: Zeebe models with `.bpmnlintrc`,
  Camunda 7 models with `.bpmnlintrc.camunda7.json` (one config cannot load both moddle extensions).
  The script names each model, so a new `.bpmn` in `public/` goes into `lint:bpmn` under its engine.
  `no-inclusive-gateway` is off: the bike order needs one to show the data simulation's OR join.
  Change models with the bpmn CLI (`npx -y @miragon/bpmn-cli`), not by hand; renaming an element
  also renames it in the `*.scenarios.json` next to the model (task results are keyed by element id).

**Classes first, helpers in `utils/`.** Behaviour in `.ts` files lives in classes, one per file,
named like the file. Stateless helper functions live in a `utils/` folder of their layer
(`src/shared/lib/utils/`, `src/<modeler>/utils/`) and import nothing but other utils. Constant
data objects (`engines/*.ts`, `tokenSimulationViewerModules.ts`) and type-only files
(`src/shared/lib/notation.ts`, `engines/BpmnEngine.ts`) are fine. `.vue` files are exempt: `<script setup>` is the component's
own scope. `npm run lint` rejects top-level functions elsewhere and `lint:deps` keeps `utils/` a leaf.

## Architecture

### Module layout

```
components/<modeler>/   public Vue components (Slidev registers them globally by filename)
src/                    all other production code, published with the package
  <modeler>/              one class per notation role, implementing the interfaces in src/shared/lib/notation.ts
  shared/                 diagram-js infrastructure used by every modeler
    lib/notation.ts           the interfaces a modeler implements (see below)
    lib/DiagramFileLoader.ts  fetches a diagram file + loading/error refs
    lib/StaticSvgRenderer.ts  off-screen render: container, SVG clean-up, unique ids, padding, sizing
    lib/EmbeddedViewer.ts     lifecycle of a live viewer in a slide: wait for size, render once, refit, destroy
    lib/PageStylesheet.ts     adds a stylesheet to the page and removes it again
    lib/DiagramTheme.ts       light/dark renderer colours for the bpmn-js and dmn-js previews and modelers (`theme` prop)
                              (the fullscreen modeler's dark chrome is one `--bio-*` token set in `ui/DiagramModeler.vue`)
                              (decision tables are HTML: their dark theme is the `dmn-theme-dark` class in `src/dmn/decisionTable.css`)
    lib/DarkCanvas.ts         dark theme of the Miragon renderers: repaints their light brand neutrals, follows a live modeler
    lib/DocumentTheme.ts      effective theme of a component: its `theme` prop, else the deck's mode (`html.dark`)
    lib/TileFrame.ts          the `frame` prop type (`'card' | 'none'`) and the controls' inset (`--diagram-js-tile-inset`)
    lib/Bounds.ts             a rectangle on the canvas: contains, encloses, fitted into a canvas, moved towards another
    lib/ViewboxAnimation.ts   moves a diagram-js canvas to a viewbox frame by frame (requestAnimationFrame)
    lib/DiagramFile.ts        the file behind a modeler tile with `save`: target (deck file or picked file), unsaved edits, writes
    lib/DiagramSaving.ts      Save / Save as / Overwrite in the fullscreen modeler, and the notice that says how it went
    lib/DeckSaveEndpoint.ts   browser side of the dev-server save endpoint (contract in lib/deckSave.ts)
    lib/utils/                fittedViewbox/fitDiagram (pad, clamp, centre a canvas viewbox), shrinkWrapWidth, SVG and URL helpers
    ui/StaticDiagram.vue      renders a StaticNotation from a file or a given source as SVG
    ui/LiveDiagram.vue        renders a LiveNotation in a live viewer (EmbeddedViewer + onSlideEnter)
    ui/DiagramTile.vue        root of every interactive component: card, `frame`, shrink-wrap, a `.dj-scope` (see below)
    ui/diagramRoles.css       the UI roles `--dj-*` from the public `--diagram-js-*` variables, neutral defaults (no brand)
    ui/DiagramModeler.vue     preview (static or live) + Edit button + fullscreen modeler + properties panel
    ui/FullscreenOverlay.vue  fullscreen overlay that keeps key strokes from Slidev's navigation
    ui/ToolbarButton.vue      toolbar button used by the interactive components
    ui/SaveNotice.vue         the fullscreen modeler's save notice (saved, conflict → Overwrite, failed → Save as)
    server/                   Node only: the Vite plugin `vite.config.ts` registers (DiagramSaveEndpoint, PublicDiagramFiles)
setup/main.ts           demo deck only (Slidev auto-loads <deck root>/setup/): registers the BPMN components
tools/oxlint/           the architecture lint rule
tests/                  mirrors components/ and src/
```

Only `components/` and `src/` ship; `setup/` is a Slidev convention of the demo deck, like
`example.md` and `public/`.

The vue components have to live under `components/`: Slidev only registers components from
`<root>/components` (subfolders included, by filename). Nothing but components may live there,
because every `.vue`/`.ts` file in it becomes a global in the consuming deck — see
`components/README.md`.

dependency-cruiser enforces that imports only point "down" (`components/` → `src/<modeler>/` →
`src/shared/`, with `src/shared/` as a leaf) and that **one modeler never imports another**:
`bpmn` and `dmn` only meet in `src/shared/`.

### The notation seam (`src/shared/lib/notation.ts`)

Every component is a thin wrapper that hands a notation object to a shared UI component:

| Interface | Implemented by | Used by |
|---|---|---|
| `StaticNotation` — `rendering: 'static'`, `exportSvg(source, container)` | `BpmnDiagramNotation`, `DrdDiagramNotation`, `TeamTopologiesNotation`, `WardleyMapNotation`, `EventStormingNotation` | `StaticDiagram.vue` |
| `LiveNotation` — `rendering: 'live'`, `createViewer(container)` → `LiveViewer { show, fit?, destroy }` | `BpmnModelerNotation`, `BpmnTokenSimulationNotation`, `BpmnPathSimulationNotation`, `BpmnExploreNotation`, `DmnModelerNotation`, `DecisionTableNotation`, `WardleyExploreNotation` | `LiveDiagram.vue`, `EmbeddedViewer` |
| `ModelerNotation` — `blankSource`, `fileExtension`, `hasPropertiesPanel?`, `openModeler(source, { canvas, propertiesPanel? })` → `ModelerSession { exportChanges, resized?, destroy }` | `BpmnModelerNotation`, `DmnModelerNotation`, the three Miragon notations | `DiagramModeler.vue` |

`DiagramModeler` picks the preview from the `rendering` discriminant: a live viewer for BPMN and
DMN, a static SVG otherwise. It hands the modeler a properties-panel container exactly when the
notation declares `hasPropertiesPanel`; the sessions configure a panel only when they get one.
On Close it awaits `exportChanges()`, which resolves `null` when nothing was edited, and
re-renders the preview only for a new source. BPMN tracks `commandStack.changed`; DMN and the
Miragon notations compare against the source they serialised right after import.

**Save** (`save` prop on the five modeler components, off by default) lives once in `DiagramModeler`: Save and
Save as… in the fullscreen toolbar, ⌘S / ⇧⌘S, the `SaveNotice`, `Edit · unsaved` on the tile and a `beforeunload`
prompt (also while the modeler is open: only Close hands its edits back). The source it writes is
`exportChanges() ?? <the source the modeler opened>`. In `slidev dev` `DiagramSaveEndpoint` (a Vite plugin with
`apply: 'serve'`, registered in `vite.config.ts`) answers `GET/POST <base>__diagram-js/save`: loopback clients
addressed by a loopback Host (against DNS rebinding) unless `DIAGRAM_JS_SAVE_REMOTE=true`, same-origin JSON, the five
diagram extensions inside `public/` (symlinks resolved), 5 MB, atomic write, and a 409 when the SHA-256 of the file on
disk differs from the text the tile fetched (`force` overwrites). A built deck has no endpoint, so only Save as is
offered: `showSaveFilePicker` (the picked file becomes the target, before the deck file) or a download. A write into
`public/` matches no module, so it does not reload the deck.

**Adding a modeler** = a `components/<name>/` folder for its components, a `src/<name>/`
folder with a notation class, its entries in `vite.config.ts` `optimizeDeps.include`, its file
extension in `DIAGRAM_EXTENSIONS` (`src/shared/server/PublicDiagramFiles.ts`) so Save may write it, and tests
under `tests/`. The isolation rule covers the new folder without changes. Implement
`StaticNotation` and `ModelerNotation` in one class, then wrap `src/shared/ui/StaticDiagram.vue` and
`src/shared/ui/DiagramModeler.vue` in two thin components — see `src/wardley-maps/WardleyMapNotation.ts`
and `components/wardley-maps/`.

### BPMN (`components/bpmn/`, `src/bpmn/`)

- **`Bpmn.vue`** — static SVG via `BpmnDiagramNotation` (best for PDF exports).
- **`BpmnTokenSimulation.vue`** — `LiveDiagram` with `BpmnTokenSimulationNotation`; its viewer
  (`BpmnSimulationViewer`) scales the simulation chrome via `--bts-toggle-scale`. With `engine` +
  `scenariosFilePath` it adds `@emaarco/bpmn-js-data-simulation`; the scenarios are loaded once
  when the first viewer is created. The Expand button opens a second `EmbeddedViewer` in a
  `FullscreenOverlay`.
- **`BpmnPathSimulation.vue`** — `LiveDiagram` with `BpmnPathSimulationNotation`: a plain viewer with
  the `PathSimulationModule` of `@emaarco/bpmn-js-data-simulation`, no token simulation. Its
  `BpmnPathSimulationViewer` hands itself to the component through the notation's `onShown` once it
  has imported; the component takes the viewer on LiveDiagram's `rendered` and calls `simulate()` on
  every change of the variables (a theme switch builds a new viewer and marks the path again).
  The controls (`src/bpmn/ui/PathSimulationPanel.vue`, shared with `BpmnModeler`) come from the service's `deriveVariables(values, { ranges })` (one `PathVariable` per variable the
  conditions read, a slider range for numbers, fixed by the `ranges` prop) and a scenario's values from `variablesOf(scenario, fallbacks)`. The dropdown's first entry, "No data" (`scenario="none"`
  starts there), empties the controls: they show unset (typed from the conditions upstream) while variables without a control
  keep their value from `variables` or the scenarios, the diagram is unmarked (`clear()`) until a control is set, and a gateway that only waits for `missingVariables` gets no notice. `steps` registers slide clicks
  through `useSlideContext().$clicksContext`, like the toolkit's stepped `Figure`. The marked path is
  the result; only a gateway that cannot decide gets a notice below the diagram, with its reason.
- **`BpmnExplore.vue`** — `LiveDiagram` with `BpmnExploreNotation`, the BPMN counterpart of `WardleyMapExplore`: every
  slide click frames the `bpmn:Group` of the next of `steps` (by id or caption, `'all'` for the whole process).
  `ExploreShots` maps a click to its step. `BpmnExploreViewer` reads the groups on import (`ExploreGroups`), hides them
  and their labels (marker `bpmn-explore-group`, with `!important` because diagram-js writes `display: block` inline)
  and on `focus(step, durationMs)` dims what `ExploreGroup.keepsInFocus` rejects (`bpmn-explore-dimmed`: a shape by its
  centre unless it encloses the group, a connection by all its waypoints, a label by its `labelTarget`) and moves the
  camera with `ViewboxAnimation` to the group's `Bounds.fittedInto(canvas)`; it
  sets the fade's duration (`--bpmn-explore-transition`) on its container to the move's. The clicks come from `steps`, never from the groups: Slidev clamps the
  current click to the registered total when the slide mounts, before the file has loaded, so a click count found
  after the import breaks deep links and the export with clicks (it showed only the overview). The camera animates
  only for `$renderContext` `slide`/`presenter` outside print mode and without `prefers-reduced-motion`; otherwise it
  jumps, so an export shows each shot. The demo model is `public/bike-order-groups.bpmn`, a copy of the bike order with
  groups, so the other bike-order slides draw none.
- **`BpmnModeler.vue`** — `DiagramModeler` with `BpmnModelerNotation`. `engine` (`"zeebe"` |
  `"camunda7"`) mounts the properties panel; the engine wiring lives in `src/bpmn/engines/`
  (one `BpmnEngine` file per engine, registered in `engines/bpmnEngines.ts`, which also derives
  the `Engine` type). Adding an engine = one file plus one registry entry. `tokenSimulation` adds
  the token simulation to preview and modeler. `transactionBoundaries` shows the
  `camunda-transaction-boundaries` overlay; it only takes effect with an engine whose
  `supportsTransactionBoundaries` is set (`camunda7`, which reads `camunda:asyncBefore`/`asyncAfter`).
  `BpmnModelerSession` builds the modeler config and tracks `commandStack.changed`. `pathSimulation` adds the
  `PathSimulationModule` to preview and modeler: both hand their `DiagramPathSimulation` (a `PathSimulationTarget`) to
  the component, which renders `src/bpmn/ui/PathSimulationPanel.vue` in `DiagramModeler`'s `panel` slot; the slot sits
  below the preview and is teleported into the fullscreen modeler while it is open, and every edit re-simulates.

### DMN (`components/dmn/`, `src/dmn/`)

- **`DmnDrd.vue`** — static SVG of the DRD via `DrdDiagramNotation` (opens the `drd` view, `fontSize` prop).
- **`DmnTable.vue`** — `LiveDiagram` with `DecisionTableNotation`: decision tables are HTML, not SVG,
  so they render in the DOM. Opens the table selected by `decisionId` (or the first one). Shared
  table styling is `src/dmn/decisionTable.css`.
- **`DmnSimulate.vue`** — decision table plus an input form, using `EmbeddedViewer` directly
  because the table is teleported to `<body>` in fullscreen. `DecisionSimulation` wraps
  `DmnXmlReader` / `DecisionTableEvaluator` from
  [`@emaarco/dmn-js-simulation`](https://github.com/emaarco/dmn-simulation) (FEEL via `feelin`, full
  DMN hit-policy set). `RuleHighlighter` gives reported rules the `sim-match` class and rules that
  matched but were dropped by the hit policy `sim-candidate`. One demo slide per hit policy lives
  in the appendix of `example.md` (`public/hit-policies/*.dmn`).
- **`DmnModeler.vue`** — `DiagramModeler` with `DmnModelerNotation`: live DRD preview
  (`DrdLiveViewer`, never enlarged past native size) and a fullscreen `dmn-js/lib/Modeler`. With
  `engine="camunda"` `DmnModelerSession` mounts `dmn-js-properties-panel`: a `DmnEngine`'s
  `drdModules` are nested under the modeler's **`drd:` key** (dmn-js modelers are composed of
  per-view editors), with `moddleExtensions` at the top level. Without a `dmnFilePath`
  it starts from a blank DMN.

### Team Topologies, Wardley Maps and Event Storming

Each notation has two thin components under `components/<notation>/` and one notation class under
`src/<notation>/` (`TeamTopologiesNotation`, `WardleyMapNotation`, `EventStormingNotation`)
implementing `StaticNotation` and `ModelerNotation`.

- **Team Topologies** files are JSON. They are validated with `parseDocument` from
  `@miragon/team-topologies-schema-model` before `importDocument()` and written back with
  `serializeDocument()`.
- **Wardley Maps** (OWM text) and **Event Storming** boards (`.storm` text) go through
  `importDSL()` / `exportDSL()`.
- `EventStormingNotation` exports through the renderer's `saveSVG(canvas, bounds)` with
  `boardBounds.contentBounds(16)`: the viewer's own `saveSVG()` frames a board with 120 px, which
  left it small on a slide. `typeCaptions` (`<EventStorming>` prop) is set on
  `eventStormingViewOptions` before the import.
- **`WardleyMapExplore.vue`** — `LiveDiagram` with `WardleyExploreNotation`: a `Modeler` in the renderer's explore
  mode (`wardleyExplore` service; the `Viewer` has none). `WardleyExploreViewer.walk(start, steps)` replays the walk
  from the start on every slide click (`$clicksContext`, one click per step), so a click back is a shorter walk, then
  deselects and refits the plot (a step scrolls what it reveals into view). Names resolve through `nodes()`, the
  component before a pipeline of the same name. `src/wardley-maps/wardleyExplore.css` repeats the few explore rules of
  `wardley.css` scoped to the component and hides the toolbar, chips, context pad and hint; the modeler gets a child
  container because its `destroy()` removes the container it was given.
- The read-only `Viewer` of `@miragon/wardley-renderer` and `@miragon/event-storming-renderer`
  clears a `commandStack` on import without registering one, so both notations pass diagram-js's
  command module via `additionalModules`. Drop that once the renderers register it themselves;
  each static component has a test guarding it.
- **Renderer stylesheets are only applied while a modeler is open.** They style `.djs-palette` and
  other diagram-js classes globally, so loading several of them at once breaks each other's palette
  and the BPMN/DMN modelers. The modeler components import the CSS with `?inline` and
  `DiagramModeler` attaches it (`PageStylesheet`) on open and removes it on close. The static
  viewers need no CSS: `saveSVG()` returns a self-contained SVG.
- **Dark theme:** the Miragon renderers draw fixed light colours as inline styles and have no dark mode
  (their `appearance.themes` is `["light"]`, and exports stay light). With `theme="dark"`,
  `DiagramTheme.darkCanvas()` returns a `DarkCanvas` that maps the brand neutrals (`#1D1D1D`, `#FFFFFF`,
  `#F9F7F7`, `#E6E2E2`, `#6B6666`) to dark values. Notation colours stay, and a `.djs-visual` whose first
  shape carries a notation fill (sticky, team type) is left as it is, dark text included. The static
  components paint the viewer before `saveSVG()`; a modeler session calls `follow(canvas)`, which sets
  `data-cd-theme="dark"` (the renderers' own dark `--cd-ui-*` tokens for palette and context pad) and
  repaints on every DOM change via a `MutationObserver`. Drop it once the renderers draw dark themselves.
- **BPMN and DMN CSS is one stylesheet per modeler**, imported globally by every component of that
  modeler because the live previews need it: `src/bpmn/bpmn.css` (bpmn-js, properties panel,
  token and data simulation, transaction boundaries, plus the `.bpmn-simulation-chrome` rules a `BpmnSimulationViewer`
  applies to its container) and `src/dmn/dmn.css` (dmn-js, properties panel, `decisionTable.css`).
  They pull the library CSS in via `@import`, which Vite resolves. A new library stylesheet goes
  there, not into a component. `DiagramModeler` shrinks the bpmn.io watermark of a live preview.

### Key Implementation Details

- **Static rendering** (`StaticSvgRenderer`) uses an off-screen container with a **fixed 1920x1080
  size** — this may clip large diagrams or waste space for small ones. It gives every id in an
  exported SVG a per-render suffix: the Event Storming renderer uses a fixed id for its sticky
  shadow filter; with two boards in one deck, `url(#id)` would otherwise resolve to the first
  board and stop rendering once that slide is hidden.
- **Live rendering** (`EmbeddedViewer`): Slidev preloads hidden slides with zero-size containers
  and calls both `onMounted` and `onSlideEnter`. `show()` waits up to 5s for a size, renders each
  source once, serialises concurrent calls and resolves `false` when the slide stays hidden, so
  the next `onSlideEnter` retries. A `ResizeObserver` refits the viewer.
- **Key strokes:** the renderers handle shortcuts on `document`, Slidev navigates on `window`.
  While a `FullscreenOverlay` is open it stops `keydown` at `document`, so Delete, undo and the
  arrow keys reach the modeler without changing the slide.
- Diagram file paths are resolved relative to `window.location.origin + import.meta.env.BASE_URL`
  (`src/shared/lib/utils/resolveWithinBase.ts`).
- `fitDiagram` pads a diagram by 5% of its shorter side (of the longer one, a wide and flat process lost a quarter of a
  flat canvas to the pad) and lets a small diagram grow up to 2× by default. BPMN components expose that cap as
  the `maxScale` prop; the DMN DRD preview passes `1` so it is never enlarged past its native size.
- **Theme follows the deck:** without a `theme` prop, `DocumentTheme` resolves the theme from the
  `dark` class on `<html>` (Slidev's dark mode) and watches it with a `MutationObserver`. Each
  component builds its notation as a `computed` of that theme; `StaticDiagram`, `LiveDiagram` and
  `DmnSimulate` render the current source again with the new notation. An open fullscreen modeler
  keeps the theme it was opened with.
- **Tile frame and accent** (`DiagramTile`): the root of `DiagramModeler` and of `BpmnTokenSimulation`,
  `BpmnPathSimulation`, `BpmnExplore`, `DmnTable` and `DmnSimulate`. By default it draws a card from `currentColor`
  (2.5% background, 13% border, 12px radius), restyled through `--diagram-js-tile-background`, `-border`,
  `-radius`, `-shadow` and `-inset` (controls' distance to the edges, `TILE_INSET`). `frame="none"` drops the
  card and, once the parent reports a render (`shrinkToDrawnDiagram()`), sets the tile's `max-width` to the drawn
  diagram (`shrinkWrapWidth`: viewport or letterboxed SVG plus the vertical margin on each side, wider where the bpmn.io watermark or a DRD's definitions box needs room); a new source
  calls `resetToFullWidth()` first. DMN tables never shrink.
- **No brand in the addon** (`src/shared/ui/diagramRoles.css`): the tile, the fullscreen overlay, `DmnSimulate`'s form
  (teleported in fullscreen) and `WardleyMapExplore` are `.dj-scope`s (`diagram-theme-dark` when dark). Their UI reads
  only the internal roles `--dj-*`, which come from a few public variables with neutral defaults: `--diagram-js-accent`
  / `-surface` / `-text` / `-line` (each with `-dark`), `-accent-fill`, `-font`, `-radius`. Muted text, hover, contours
  and status surfaces are mixed from them; the accent falls back to `--slidev-theme-primary`. The accent feeds
  `--bds-path-taken`, the transaction boundaries, the `ToolbarButton` icon, `PathSimulationPanel` and `DmnSimulate`'s
  Simulate button. A deck template maps its brand onto the public variables on `:root` (the fullscreen modeler is
  teleported to `<body>`); the example deck's root `style.css` does it for Miragon, and turns the card off inside the
  toolkit's `.mg-frame`, until the toolkit does both (Miragon/brand-toolbox#347).
  `tests/src/shared/ui/diagramRoles.test.ts` keeps brand tokens, the brand font and brand hex out of the components.
  Add a role only together with its first user. Public docs: `components/README.md#frame-and-accent`.
- The `engine` props are typed per modeler as the keys of its registry (`bpmnEngines`:
  `'zeebe' | 'camunda7'`, `dmnEngines`: `'camunda'`).

### Vite Configuration

The `vite.config.ts` file is **critical** for this addon to work. It lists the bpmn-js and dmn-js entry points (viewer, modeler, properties panels, simulation) and the Miragon renderers in Vite's dependency optimization to prevent runtime module resolution issues in Slidev projects.

## Package Distribution

The npm package includes only:
- `components/` directory (`bpmn/*.vue`, `dmn/*.vue`, `team-topologies/*.vue`, `wardley-maps/*.vue`, `event-storming/*.vue`)
- `src/` directory (`shared/` — including the Node-only `server/` that `vite.config.ts` imports — plus one folder per modeler with its notation classes, `engines/*`, `utils/*` and the `bpmn.css` / `dmn.css` stylesheets)
- `vite.config.ts` (required Vite configuration)

Everything else (`example.md`, `public/`, `docs/`, `setup/`, `tests/`, `tools/`) is excluded via the `files` field in package.json.

## Testing

`npm test` runs the vitest suites under `tests/`. Use `example.md` as the manual test deck — it demonstrates every component with sample diagrams (`public/newsletter.bpmn`, `public/example.dmn`, `public/hit-policies/*.dmn`, `public/online-shop.tt`, `public/tea-shop.owm`, `public/order-checkout.storm`).

The toolkit theme has `bpmn` and `dmn` layouts but none for the other notations. Their demo slides use the toolkit's `mermaid` layout: it puts the default slot into a `DiagramFrame` and takes a `::caption::`, which gives the same framed look.

## Development Process
- When working with this repository, always use semantic commit-messages (e.g. feat: add bpmn component)

## Release & Publishing

Releases are automated by the single `release-please.yml` workflow, built on
[release-please](https://github.com/googleapis/release-please). Land conventional
commits on `main` (`feat:`, `fix:`, `feat!:`) — release-please opens a
`chore(main): release X.Y.Z` PR with the version bump and `CHANGELOG.md` diff. Merging that
PR tags the commit and publishes a GitHub Release; the same workflow then runs its gated
`publish` job (`npm publish --provenance`) and `deploy-pages` job (publish the example to
GitHub Pages). The workflow exposes a `dry_run` input via `workflow_dispatch` that runs a
`publish-dry-run` job (`npm publish --dry-run`) without creating a release or publishing.

**Betas:** to try a change in a real deck before it is released, run the workflow manually on
the branch with a `beta_version` such as `2.2.0-beta.0` (the version the change will be released
as, plus `-beta.N`). The `publish-beta` job publishes that branch under the `beta` dist-tag with
provenance. The version is set in the runner only: nothing is committed, tagged or released,
`latest` does not move, and release-please keeps counting from the last stable version. A beta
run skips every other job; add `dry_run` to rehearse it. A published version can never be
reused, so the next one is `-beta.1`. A deck pins the exact version
(`npm i slidev-addon-diagram-js@2.2.0-beta.0`).
