# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Project Overview

This is a Slidev addon that displays diagram-js based models in presentations: BPMN 2.0 processes (via bpmn-js), DMN decisions (via dmn-js), and Team Topologies, Wardley Maps and Event Storming boards (via the Miragon renderers). It replaces the former `slidev-addon-bpmn` and `slidev-addon-dmn` packages and is laid out so further diagram-js modelers can be added next to them.

## Development Commands

Every command (dev server, builds, export, tests, linters) and the one-time setup are in
[CONTRIBUTING.md](./CONTRIBUTING.md#commands), the only place for them.

## Code Hygiene

Four static-analysis gates run in the `Build` CI workflow (`.github/workflows/build.yml`), next to the tests and the demo
build:

- **`lint`** (oxlint, config in `.oxlintrc.json`) — correctness rules, `max-classes-per-file: 1`, and
  `architecture/no-top-level-functions` (`tools/oxlint/architecture-plugin.mjs`).
- **`lint:deps`** (dependency-cruiser) — enforces the module boundaries in `.dependency-cruiser.cjs`.
- **`knip`** (config in `knip.ts`) — flags unused files, exports and dependencies.
  The entry point is `components/**/*.vue` (the published surface external decks import). `@slidev/client`
  comes from the `@slidev/cli` peer dependency, so it is listed under `ignoreDependencies` (as are
  `@miragon/bpmnlint-plugin-rules`, which only `.bpmnlintrc` names, and `@slidev/theme-default`, which only the demo
  deck's frontmatter names).
- **`lint:bpmn`** (bpmnlint) — the demo models in `demo/public/` against `bpmnlint:recommended`,
  `@miragon/rules/strict` and the engine's `camunda-compat` layer: Zeebe models with `.bpmnlintrc`,
  Camunda 7 models with `.bpmnlintrc.camunda7.json` (one config cannot load both moddle extensions).
  The script names each model, so a new `.bpmn` in `demo/public/` goes into `lint:bpmn` under its engine.
  `no-inclusive-gateway` is off: the bike order needs one to show the data simulation's OR join.
  Change models with the bpmn CLI (`npx -y @miragon/bpmn-cli`), not by hand; renaming an element
  also renames it in the `*.scenarios.json` next to the model (task results are keyed by element id).

Its `build-packed` job runs **`build:packed`** (`tools/build-packed.mjs`): it packs the addon, installs the tarball into a
copy of `demo/` that names `slidev-addon-diagram-js` instead of `'@/..'` and builds it, so a component or `src/` file
missing from `files` fails it, as a broken `vite.config.ts` import does. A missing `vite.config.ts` does not: the build
works without it.

Then the **render check** (`tools/render-check/`, one class per file) opens every slide of that built deck in Chromium,
because vitest mocks the renderers and a build never runs the components. It fails, with a list of slide, source and
reason, on a console or uncaught error, an error a component shows, and a diagram that is missing or not drawn. The
expected diagrams come from the component tags in `slides.md` (`DiagramComponents`). `diagramsOnSlide.mjs` runs in the
browser and defines "drawn": a visible shape of the model (`.djs-shape`) in the `.static-diagram` or `.live-diagram`, for
a decision table a visible cell with text. A component that previews in other markup needs its case there. No console
message is ignored. Each slide opens in Slidev's print view (alone, without its neighbours) at click 0 and in its own
browser context.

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
    lib/OpenButtonAnchor.ts   a preview with a head row of its own (a decision table) moves the tile's Open into it: a
                              bubbling DOM event with the row's box, which DiagramModeler turns into Open's place
    lib/PillRoom.ts           the room a tile's bottom-left row takes (DiagramModeler provides it; each island, the
                              data pill and Simulate (SimulateSwitch), measures itself; the tallest counts)
    lib/PageStylesheet.ts     adds a stylesheet to the page and removes it again
    lib/DiagramTheme.ts       light/dark renderer colours for the bpmn-js and dmn-js previews and modelers (`theme` prop)
                              (the workspace's dark properties panel is one `--bio-*` token set in `ui/workspace/DiagramWorkspace.vue`)
                              (decision tables are HTML: their dark theme is the `dmn-theme-dark` class in `src/dmn/decisionTable.css`)
    lib/DarkCanvas.ts         dark theme of the Miragon renderers: repaints their light brand neutrals, follows a live modeler
    lib/DocumentTheme.ts      effective theme of a component: its `theme` prop, else the deck's mode (`html.dark`)
    lib/TileFrame.ts          the `frame` prop type (`'card' | 'none'`) and the controls' inset (`--diagram-js-tile-inset`)
    lib/Bounds.ts             a rectangle on the canvas: contains, encloses, overlaps, fitted into a canvas, moved towards another
    lib/ViewboxAnimation.ts   moves a diagram-js canvas to a viewbox frame by frame (requestAnimationFrame)
    lib/DiagramFile.ts        the file behind a modeler tile: name, path, target (deck file or picked file), unsaved edits,
                              writes (Save, Overwrite, Save as into the deck, a picked file or a download)
    lib/DiagramSaving.ts      Save / Save as / Overwrite in the workspace: the Save as dialog to show, toasts for the outcome,
                              the conflict to ask about
    lib/DeckSaveEndpoint.ts   browser side of the dev-server save endpoint (contract in lib/deckSave.ts)
    lib/DiagramJsSession.ts   ModelerSession over one diagram-js instance: edits, outline, reveal + centre, hover hint,
                              location, zoom, fit with a left inset
    lib/CanvasHint.ts         the dashed ring around the element the outline hovers
    lib/SourceDocument.ts     the source view's model: highlighted lines, element → line range, the BPMNDI/DMNDI block
    lib/DiagramExport.ts      More's Export and Copy: download SVG / PNG (2× on white), copy to the clipboard
    lib/ToastStack.ts         the workspace's toasts: up to three, one with an action stays
    lib/lucideIcons.ts        the Lucide icons of the tile and the workspace (drawn by `ui/workspace/WorkspaceIcon.vue`)
    lib/utils/                fittedViewbox/fitDiagram (pad, clamp, centre a canvas viewbox, left inset), shrinkWrapWidth,
                              saveAsPath (Save as file field, path guard), changedAgo, zoomShortcut (the workspace's
                              zoom keys), SVG and URL helpers
    ui/StaticDiagram.vue      renders a StaticNotation from a file or a given source as SVG
    ui/LiveDiagram.vue        renders a LiveNotation in a live viewer (EmbeddedViewer + onSlideEnter)
    ui/DiagramTile.vue        root of every interactive component: card, `frame`, shrink-wrap, a `.dj-scope` (see below)
    ui/diagramRoles.css       the UI roles `--dj-*` from the public `--diagram-js-*` variables, neutral defaults (no brand)
    ui/DiagramModeler.vue     the interactive tile: preview (static or live, or a separate `preview` notation) + Open +
                              the `data` slot (inside the tile and in the workspace) + the workspace
    ui/ToolbarButton.vue      the tile's Open button: 22px glass, its label slides out while the tile is hovered
    ui/SimulateSwitch.vue     Simulate / Stop, first in the bottom-left row of every simulation (BPMN tokens, DMN): 22px
                              tile / 32px workspace, filled while on, the 2px accent frame over the view (muted while
                              paused); on a tile it measures its button into `PillRoom`
    ui/DataPill.vue           the data pill (KONZEPT §13, variant A, Compact): an island of the bottom-left row, its
                              anchor takes the room the row leaves (flex 1); on a tile 22px, radius-sm; in the
                              workspace 32px, radius-md. Scenario ·
                              inline inputs (≤ 2 on a tile and only all of them, ≤ 3 in the workspace, only what fits)
                              · `N inputs` / `+N` → a drawer over the lower diagram with label-left rows and Reset; Esc
                              (capture, after a dialog over it), the chevron or a click outside close it. No summary.
                              On a tile the collapsed pill measures its room into the tile's `PillRoom`: the live
                              preview fits the diagram above it (the drawer opens over the diagram, no refit)
                              `DataFieldControl.vue` renders one input (quiet in the pill, boxed in the drawer);
                              `lib/dataPill.ts` holds its types (`DataField`, `DataScenario`)
    ui/workspace/             the workspace window (KONZEPT §11), a `.dj-scope` teleported to <body>
      DiagramWorkspace.vue      window over the slide: tab (file name, dirty dot), location row (outline · back ·
                                location · modes · source · Properties · More · Save slot · Done), canvas with the
                                palette top-left, the bottom-left row (Boundaries chip, then the `data` slot) and the
                                zoom panel bottom-right left of the bpmn.io mark (both centred on the bottom row),
                                a DRD's name box right of the palette, properties docked right; key isolation, Esc,
                                ⌘K, ⌘S / ⇧⌘S, the zoom keys
      WorkspaceOutline.vue      floating outline right of the palette: filter, groups, hover hint, click reveals
      WorkspaceSource.vue       read-only highlighted source over the canvas: line numbers, Show layout, Copy, the current
                                element marked and scrolled to
      SaveAsDialog.vue          Save as in `slidev dev`: a path in `public/` (exists warning, the prop to set) or this computer
      WorkspaceToasts.vue       the toasts bottom centre; WorkspaceDialog.vue the dialog (Esc, focus trap)
      WorkspaceIcon.vue         a Lucide icon at stroke 2.5
    server/                   Node only: the Vite plugin `vite.config.ts` registers (DiagramSaveEndpoint, PublicDiagramFiles)
demo/                   the demo deck (`slides.md`, Slidev's default theme, its own type in `style.css`) and its models (`public/`)
tools/oxlint/           the architecture lint rule
tools/build-packed.mjs  `npm run build:packed`: the demo deck against the packed addon, then the render check
tools/render-check/     opens every slide of the built deck in Chromium: is each diagram drawn?
tests/                  mirrors components/, src/ and tools/
```

Only `components/` and `src/` ship (with `vite.config.ts`); `demo/` does not.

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
| `ModelerNotation` — `blankSource`, `sourceFormat` (`XML`/`JSON`/`OWM`/`Storm`), `fileExtension` + `filePathProp` (Save as), `hasPropertiesPanel?`, `openModeler(source, { canvas, propertiesPanel? })` → `ModelerSession` | `BpmnModelerNotation`, `DmnModelerNotation`, the three Miragon notations | `DiagramWorkspace.vue` |

`ModelerSession` is what the workspace needs from a notation: `exportChanges` (the edited source, `null` when nothing
changed), `exportSource` (the current state, for Save, the source view and Copy), `exportSvg` (a light SVG for Export,
null on a decision table), `outline()` (`{ id, label, group }` in the notation's group order), `reveal(id)` (select and
move into view), `hint(id)` (the dashed `CanvasHint` ring while the outline hovers), `currentId()` (what the outline and
the source view mark), `location()` (the diagram's own name, then the selected element; the open decision on a DMN
table), `onChange(listener)` (`model` / `selection` / `view` / `zoom` / `mode`), `setLeftInset(width)` (fit, zoom and
reveal keep the palette and the outline free), `zoom()` (a decision table's font zoom; null for a literal expression) / `zoomTo(scale)` / `fit()` for the
zoom panel, optionally `modes` + `mode()` / `setMode()` (the mode switch, `WorkspaceMode` `model` / `simulate` /
`path`), `canGoBack()` / `goBack()` (the back arrow: DMN drill-down), `overlay` (a `CanvasOverlay`: the Boundaries
chip), `resized?()` and `destroy()`. BPMN and the Miragon notations build on `DiagramJsSession`,
which compares against the source serialised right after the import; DMN implements it in `DmnModelerSession`, because
dmn-js switches between one viewer per view (each with its own event bus).

**Outline** (⌘K / Ctrl+K, or the `list-tree` button): `WorkspaceOutline` floats right of the palette (over the source
view at the left edge, the source then starts right of it). Groups per notation: BPMN Groups · Pools · Lanes · Events ·
Sub-processes · Tasks · Gateways (`bpmnOutlineGroup`, a group's caption from `categoryValueRef`; reveal opens the plane
of an element in a collapsed sub-process); DMN Decisions · Input data · Knowledge sources · Business knowledge models
(reveal selects on the DRD; on a table a decision opens its own table; an element the DRD does not draw opens its
table); Team Topologies teams by type in the book's order, interactions by mode (named after the teams they touch,
`A ↔ B` / `A → B`), flows, notes; Wardley anchors, components by evolution stage (top of the chain first), pipelines,
notes (`refitsForIslands: false`: the map clamps its plot, so the outline does not refit it); Event Storming stickies by
type in the grammar's order, along the timeline. Small diagrams (≤ 24 entries) open every group, larger ones only the
group of the selection. **Source** (`XML`/`JSON`/`OWM`/`Storm` toggle): read-only over the canvas (which stays laid
out), follows every edit, folds BPMNDI/DMNDI behind Show layout, marks the current element (XML by its element, JSON by
`"id": "x"`, a DSL by `(id x)` or else the first line naming its label). **More**: File (with `save`: Save, Save as…) ·
Export (PNG, SVG) · Copy <format>; it closes on an outside click.

`DiagramModeler` is the interactive tile. It picks the preview from the `rendering` discriminant (or a separate
`preview` notation: `BpmnTokenSimulation`'s simulation viewer, `DmnTable`'s decision table), shows one **Open** button
top-right (`openable`, default true) and opens the `DiagramWorkspace` on the rendered source, in the slide's
`openMode` when the session offers it (`BpmnPathSimulation` → Path, the rest → Model); it
emits `rendered` for every source the tile renders. The workspace hands the
modeler a properties-panel container exactly when the notation declares `hasPropertiesPanel`; the sessions configure a
panel only when they get one. The `data` slot (Simulate, the data pill) renders twice: in the tile's bottom-left row
(`placement: 'tile'`, `mode` = `openMode`) and in the workspace's bottom-left row, its left edge aligned with the
palette, after the Boundaries chip (`placement: 'workspace'`, the running `mode`); the component decides per placement
and mode. Both rows are a layer over the whole view (`.diagram-modeler-bottom-left`, `.workspace-bottom-left`: padding
at the inset, flex, items at the bottom, pointer events off; each island takes them back for itself), so an island can
also place a panel or a frame against the view. Nothing hangs below the tile: it is exactly `height` tall. Done awaits
`exportChanges()` and re-renders the tile only for a new source; it never saves. **Modes** (KONZEPT §1): a segmented
switch in the location row when the session offers more than Model (only BPMN's Path: the token and the DMN
simulation run over Model); switching to Path leaves the source view. dmn-js' View DRD is hidden (the back arrow replaces it). An open that fails shows its error in the window.

**Save** (`save` prop, off by default) lives in the workspace: a Save slot left of Done with one element per state
(KONZEPT §15.3: `Save` with edits, a quiet `Saved`, `Saving…`, `Save…` for a new diagram, `Save as…` for a built deck
with edits, `Not saved` without `save`), Save and Save as… in More's File group, ⌘S / ⇧⌘S (with `save` off ⌘S says so
in a toast instead of the browser saving the page), toasts for the outcome (`DiagramSaving` → `ToastStack`), a dialog
for a conflict (Cancel · Save as… · Overwrite), `Open · unsaved` with a dot on the tile and a `beforeunload` prompt
(also while the workspace is open: only Done hands its edits back). `DiagramFile` decides what is unsaved: every edit
in the window hands it the text the edits led to (`exportChanges()`, or the opened source when they were undone), Done
the tile's resulting source; unsaved unless it is the text the tile started from or last wrote. The source Save writes
is the session's `exportSource()`. **Save as** in `slidev dev` opens `SaveAsDialog` (KONZEPT §15.5): a path in
`public/` (the copy next to the file suggested, `..` and a leading `/` refused, a warning when it exists, the prop to
set with Copy), written with `force` and then the tile's file for the session; or this computer. A built deck goes
straight to `showSaveFilePicker` (the picked file becomes the target, before the deck file) or a download. In `slidev
dev` `DiagramSaveEndpoint` (a Vite plugin with
`apply: 'serve'`, registered in `vite.config.ts`) answers `GET/POST <base>__diagram-js/save` (`GET ?path=` also says
whether that file exists, for this machine only): loopback clients
addressed by a loopback Host (against DNS rebinding) unless `DIAGRAM_JS_SAVE_REMOTE=true`, same-origin JSON, the five
diagram extensions inside `public/` (symlinks resolved), 5 MB, atomic write, and a 409 when the SHA-256 of the file on
disk differs from the text the tile fetched (`force` overwrites). A built deck has no endpoint, so only Save as is
offered. A write into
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
- **`BpmnTokenSimulation.vue`** — `DiagramModeler` with a `BpmnTokenSimulationNotation` preview (`BpmnSimulationViewer`).
  The token simulation has its own controls, in the addon only (Vue over the plugin's services): the component creates
  one `TokenSimulation` per place (`{ tile, workspace }`), the tile's viewer and the workspace's `BpmnModelerSession`
  `attach()` their plugin and `detach()` it when they go, so the controls keep their state object across a rebuilt
  viewer. `TokenSimulation` mirrors the plugin's events as refs (`active`, `running`, `paused`, `speed`, `canReset`,
  `trail`: one step per element a token enters, a start or boundary event when signalled, in its instance's colour,
  the newest 500) and runs `toggle()` (`toggleMode`), `playPause()` (no run: the plugin's own start-pad action on the
  process's leftmost plain start event, so `TokenRunStart` and the data simulation's start apply; a run:
  `pauseSimulation.toggle()`), `reset()` and `cycleSpeed()` (½ · 1 · 2). It also holds the one panel slot docked right
  (`panel`: `'log'` · `'variables'` · null, `togglePanel()`, `closePanel()`): Stop closes it, the plugin switching itself
  off and on keeps it, a detach closes it. In the workspace `L` toggles the log (a `keyboard` listener at 10001, before
  the plugin's own keys, so its hidden log never opens). `src/bpmn/ui/TokenSimulationControls.vue`
  renders the `data` slot's Simulate / Stop (`src/shared/ui/SimulateSwitch.vue`, `aria-pressed`), while on the toolbar (▶/❚❚ · ↺ · speed · Log · with data
  Variables), a 2px accent frame over the view (muted while paused) and the open panel; in the workspace the titles name
  the keys (T, Space, R, L). Both panels are `TokenSimulationPanel.vue` (raised surface, accent head with icon, title, ×):
  `TokenSimulationLog.vue` and `TokenSimulationVariables.vue`. Esc closes the open one in the workspace; on a tile the
  controls measure their button into `PillRoom`. **Variables:** with the data simulation mounted and switched on
  (`hasVariables`, from `dataSimulation.isEnabled()` and `dataSimulation.toggle`) `DataVariablesPanel` reaches the
  package's own panel (`dataSimulationPanel.panel`, a private field: a package API for it is a follow-up): while the
  Variables box is mounted, the panel's shadow host moves into it, gets `dataVariablesPanel.css` adopted after the
  package's sheet (no package head or position; the package's `--bds-*` tokens from the `--dj-*` roles, zoomed on a
  tile) and goes back into the canvas when the box closes. The package hides its panel on every switch of the
  simulation; `TokenSimulation` shows it again while the box is open. `bpmn.css` hides the plugin's
  toggle, palette (with the data simulation's Variables entry), speed bar, scopes, notifications, log, 4px frame and
  pause-point pads; its start, trigger and gateway pads stay. With `engine` + `scenariosFilePath` it adds
  `@emaarco/bpmn-js-data-simulation` and a `BpmnScenarioData` (the scenarios are loaded once): the data pill sits next
  to Simulate on the tile and in the workspace. Open (unless `fullscreen=false`) opens a `BpmnModelerNotation` with
  `tokenSimulation` (the same `dataSimulation: { engine, data }`, `simulateOnOpen`) in Model with the simulation
  switched on: Stop edits, edits go back to the tile on Done, `save` writes them. `TokenRunStart` replaces the plugin's
  start dialog (`dataStartForm.open`): ▶ starts at once with the pill's scenario and values (`runData()`; once a value
  changed, without the scenario, whose task results would overwrite it), and the data simulation is switched on only
  while there is data (the plugin asks for start data only while on; "No data" is the plain click-through). The
  plugin's own data toggle is hidden. Every token simulation (tile and workspace) adds `accentScopeColorsModule`
  (`AccentScopeColors`): the first process instance of a run in `--dj-accent`, the next ones in two greys; `bpmn.css`
  sets the plugin's primary to the accent.
- **`BpmnPathSimulation.vue`** — `DiagramModeler` with a `BpmnModelerNotation` with `pathSimulation`, like
  `BpmnModeler pathSimulation`: the tile shows `BpmnPathSimulationNotation`'s plain viewer with the
  `PathSimulationModule` of `@emaarco/bpmn-js-data-simulation`, no token simulation; Open opens the BPMN modeler in
  Path (Model · Path). `engine` is only the conditions' language: no properties panel. **One data state** for tile and
  workspace, `BpmnScenarioData` (created by the component, handed to the notation as `pathSimulation: { engine, data }`):
  the scenarios (loaded once; a failed load says why and is tried again on the next load), the scenario, the values,
  the marked path. Diagrams join with `attach(target, place, marks)`: the tile's `BpmnPathSimulationViewer` marks
  (`onShown`, `detach` in `onDestroyed`, so a theme switch's new viewer takes over), the open modeler names the
  variables while it is open (an edit adds its variable's control) and marks only in Path (`setMarking`); every
  change of the values simulates on every marking target. A target detached while the scenarios load never joins.
  `src/bpmn/ui/BpmnDataPill.vue` (over the shared `DataPill`, also used by `BpmnModeler` and `BpmnTokenSimulation`) shows
  `controlled`: the service's `deriveVariables(values, { ranges })` (one `PathVariable` per variable the
  conditions read, a slider range for numbers, fixed by the `ranges` prop) filtered by `controls` (`none` none, a list
  those plus what an edit adds), and a scenario's values from `variablesOf(scenario, fallbacks)`. The scenario select
  shows for several scenarios, or one with `scenario="none"`; its first entry, "No data", empties the controls: they
  show unset (typed from the conditions upstream) while variables without a control keep their value from `variables`
  or the scenarios, and the diagram is unmarked (`clear()`) until a control is set. `steps` registers slide clicks
  through `useSlideContext().$clicksContext`, like the toolkit's stepped `Figure`, and calls `setSteps`. The marked path
  is the result, there is no summary: `DiagramPathSimulation` hands every path to `GatewayNotices`, which gives a
  gateway that waits for a variable (`missingVariables`) or cannot decide (`stuckReason`) the
  `path-gateway--undecided` marker (amber stroke, soft amber fill instead of the plugin's red) and a Lucide
  `triangle-alert` overlay on its corner whose tooltip gives the reason (`Credit OK? needs orderTotal`).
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
  jumps, so an export shows each shot. The demo model is `demo/public/bike-order-groups.bpmn`, a copy of the bike order with
  groups, so the other bike-order slides draw none.
- **`BpmnModeler.vue`** — `DiagramModeler` with `BpmnModelerNotation`. `engine` (`"zeebe"` |
  `"camunda7"`) mounts the properties panel; the engine wiring lives in `src/bpmn/engines/`
  (one `BpmnEngine` file per engine, registered in `engines/bpmnEngines.ts`, which also derives
  the `Engine` type). Adding an engine = one file plus one registry entry. `tokenSimulation` adds
  the token simulation to preview and modeler. `transactionBoundaries` shows the
  `camunda-transaction-boundaries` overlay; it only takes effect with an engine whose
  `supportsTransactionBoundaries` is set (`camunda7`, which reads `camunda:asyncBefore`/`asyncAfter`).
  `BpmnModelerSession` (a `DiagramJsSession`) builds the modeler config and offers the modes Model · Path
  (`pathSimulation`). The token simulation is no mode: Simulate in the bottom-left row (tile unless `pathSimulation`
  takes the preview, and workspace; see `BpmnTokenSimulation`) switches it on over Model, `T` too; switched on in Path
  the session goes back to Model (`mode`), Path switches it off. With `engine` + `scenariosFilePath` the
  `DataSimulationModule` decides the gateways from the data. `transactionBoundaries` becomes the session's `overlay`,
  the Boundaries chip.
  `pathSimulation` adds the `PathSimulationModule` to preview and modeler, with one `BpmnScenarioData` as in
  `BpmnPathSimulation`: the data pill on the tile and in Path, every edit re-simulates (`modelChanged`). With
  `tokenSimulation` and data (`pathSimulation`, or `engine` + `scenariosFilePath`) the token simulation decides the
  gateways from the same data (`DataSimulationModule`, `TokenRunStart`, the conditions read as FEEL without an engine)
  and the workspace always shows the pill; with `engine` + `scenariosFilePath` alone the token simulation preview
  carries the pill too.

### DMN (`components/dmn/`, `src/dmn/`)

- **`DmnDrd.vue`** — static SVG of the DRD via `DrdDiagramNotation` (opens the `drd` view, `fontSize` prop).
- **`DmnTable.vue`** — `DiagramModeler` with a `DecisionTableNotation` preview: decision tables are HTML, not SVG,
  so they render in the DOM. Shows the table selected by `decisionId` (or the first one); Open starts the DMN modeler
  on that table (`DmnModelerOptions.opensTable`). The table's classes and font size sit on the tile,
  so they never reach the teleported workspace. Shared table styling is `src/dmn/decisionTable.css`. Simulate on the
  tile, off until clicked (see the simulation below). **The table look** (tile and workspace alike): dmn-js' table at
  its native size (`fontSize` on a tile, 13.5px in the workspace) over the full width, a wider table scrolling sideways
  (`min-width: max-content`), the head row name | Hit policy, roomy rows, the drag handle only while a row is hovered.
  The inputs and outputs take the width their text needs and share the rest: dmn-js' column widths (192px, or a width
  stored by its resize handle) are overridden and the handle is hidden, so no cell wraps while the table has room. The
  annotations are a 16em column; while no rule has one (`DecisionTableStage.markAnnotations`, on show, view change and
  every edit) it is as narrow as its label in the workspace, widening while an annotation is written, and hidden on a
  tile (shown there only with `showAnnotations` and an annotation). Every size is in em, and the zoom is the font:
  `DecisionTableStage` sets `--dmn-table-zoom` on the element dmn-js renders into, no CSS zoom, so dmn-js keeps placing
  its menus and editors. On a tile
  `DecisionTableViewer.fit(bottomInset)` fits the whole table (width and height, 0.6 to 1.3; measured at two zooms,
  because the borders do not scale; with the margins, borders and paddings between table, scroller and room; again
  once web fonts have loaded) and ends it above the bottom row
  (`--dmn-table-bottom-row`), and the head row is announced through `OpenButtonAnchor`: Open sits in it. As in dmn-js,
  the head row stays on top and `.tjs-table-container` scrolls, so the bpmn.io mark keeps its corner and dmn-js'
  menus and editors stay at their cell. In the workspace the zoom panel scales the table from 100 % (Fit: back to
  100 %; the outline opening keeps the zoom and moves the table right of it). `decisionTable.css` keeps a deck's table
  margin off `.tjs-table` (a theme may give every table one, as `@miragon/slidev-toolkit` does).
- **`DmnSimulate.vue`** — `DmnTable` with the simulation switched on from the start (`DecisionSimulation.pair(true)`).
  One demo slide per hit policy lives in the appendix of `demo/slides.md` (`demo/public/hit-policies/*.dmn`).
- **`DmnModeler.vue`** — `DiagramModeler` with `DmnModelerNotation`: live DRD preview
  (`DrdLiveViewer`, never enlarged past native size, fitted above the bottom row; without dmn-js' name box of the
  definitions, which covered a small graph, like a BPMN tile and the static `DmnDrd`) and a `dmn-js/lib/Modeler` in the
  workspace. With
  `engine="camunda"` `DmnModelerSession` mounts `dmn-js-properties-panel`: a `DmnEngine`'s
  `drdModules` are nested under the modeler's **`drd:` key** (dmn-js modelers are composed of
  per-view editors), with `moddleExtensions` at the top level. Without a `dmnFilePath`
  it starts from a blank DMN. The workspace opens on the DRD (a file without DMNDI on its first table) and drills into
  a decision with dmn-js' icon or the outline (which then lists the table's rules first); the back arrow returns with
  the decision selected. All three DMN tiles pass `workspaceClass` `dmn-theme-dark`, so a dark window draws its
  tables dark too. `demo/public/dinner.dmn` shows a DRD with a required decision.
- **The simulation** is [`@emaarco/dmn-js-simulation`](https://github.com/emaarco/dmn-js-simulation)'s, UI included:
  its modules `DmnSimulationModule.decisionTable` / `.decisionRequirementsDiagram` in each dmn-js (the tile's
  `DecisionTableViewer` / `DrdLiveViewer`, the workspace's modeler under both keys, the DRD's after the engine's
  modules), its options under dmn-js' `common.dmnSimulation` (`DecisionSimulation.config()`: `container` a function
  returning `inputsHost`, `layout: 'inline'`, `evaluateOn: 'input'`, `resetButton: 'icon'`, `badgeLabel: 'named'`,
  `badgeAlign: 'center'`, `active` = the place's state). Each component creates `DecisionSimulation.pair()`
  (`{ tile, workspace }`, like BPMN's `TokenSimulation`); the viewer or `DmnModelerSession` `attach()`es its dmn-js and
  `detach()`es it when it goes (a viewer destroyed while it imported never attaches). `DecisionSimulation` follows the
  active view's viewer (`views.changed`; the library's `dmnSimulation` service, `dmnSimulation.toggle` /
  `.availability` on the view's bus): `active`, `available` (a table always, a DRD with a decision and an input data,
  a literal expression never), `toggle()`. The on/off state belongs to the dmn-js (the library's bridge), so drilling
  into a decision keeps it and the table reflects the DRD run. The tile starts on with `pair(true)` and keeps its state
  over a rebuilt viewer; the workspace opens in the tile's state. **Values:** each view's
  `dmnSimulation` service reads and sets them by input id (`getValues()` / `setValues()`: a table's `<input>`, the
  DRD's `<inputData>`), so tile and workspace share one map of id → value per pair. It is filled from the followed
  view as dmn-js opens another (`import.render.start`, while the view it leaves still holds its values: the DRD left
  for a table, a table left for another; jsdom draws no DRD, so only the browser covers the DRD case), on `detach()` (before the dmn-js is destroyed), and from the tile when the workspace
  attaches. A new dmn-js (the rebuilt tile, the workspace opening) gives the view it opens on the remembered values
  when it holds none; the workspace's detach (Done) writes them into the tile's view (`setValues` evaluates at once, a
  reset reaches the tile too). Inside one dmn-js the library keeps them: a DRD over a drill-down and back, a table over
  an edit (re-evaluated). A table drilled into shows the DRD's run and is left alone. Values reach only the inputs of
  their id, not another table's input of the same variable nor the DRD's input data.
  `available` survives a detach, so a rebuilt tile keeps its Simulate in place. A table does not chain required decisions (a
  column a required decision answers is a plain input); the DRD does. `src/dmn/ui/DecisionSimulationControls.vue` is
  the `data` slot of all three: `SimulateSwitch` while `available`, then the inputs island (glass, 22px / 32px, radius
  sm / md, nowrap, scrolls sideways) that `inputsHost` is moved into; it shows only while the library renders a row in
  it. `src/dmn/dmnSimulation.css` (after the library's sheet in `dmn.css`) sets every `--dmn-sim-*` from a `--dj-*`
  role on `.dj-scope` (the island sets the compact sizes): the matched rule an accent band (accent 9 % on the surface)
  with the library's 3px accent bar on its index cell, a dropped candidate grey, the result as text (`→ output = value`
  mono, `Rule n` outlined), a fired decision accent with its result in an outlined chip (surface, 1.5px accent border,
  mono 600). No mode: the session offers Model only.

### Team Topologies, Wardley Maps and Event Storming

Each notation has two thin components under `components/<notation>/` and one notation class under
`src/<notation>/` (`TeamTopologiesNotation`, `WardleyMapNotation`, `EventStormingNotation`)
implementing `StaticNotation` and `ModelerNotation`.

- **Team Topologies** files are JSON. They are validated with `Topology.parse()` from
  `@miragon/team-topologies-schema-model` before `importDocument()` and written back with
  `Topology.of(document).text()`.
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
  the workspace attaches it (`PageStylesheet`) on open and removes it on Done. The static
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
  token and data simulation with the plugin's own chrome hidden, transaction boundaries) and `src/dmn/dmn.css` (dmn-js,
  properties panel, `decisionTable.css`).
  They pull the library CSS in via `@import`, which Vite resolves. A new library stylesheet goes
  there, not into a component. The one exception is a sheet for a shadow root, which a page stylesheet cannot reach:
  `src/bpmn/dataVariablesPanel.css`, imported `?inline` by `DataVariablesPanel`. The bpmn.io watermark (visible and unaltered: the bpmn.io licence) sits in the bottom
  row's right corner: on a tile `DiagramTile` shrinks it to 70 % and centres it on the 22px row of Open and the data
  pill, at the tile's inset; in the workspace it sits at the right edge, centred on the 32px row, with the zoom panel
  left of it (`:has(.bjs-powered-by)`; the Miragon renderers draw none). A decision table's rules end above that row
  (`decisionTable.css` on a tile, the canvas padding in the workspace), so the mark never covers a rule.

### Key Implementation Details

- **Static rendering** (`StaticSvgRenderer`) uses an off-screen container with a **fixed 1920x1080
  size** — this may clip large diagrams or waste space for small ones. It gives every id in an
  exported SVG a per-render suffix: the Event Storming renderer uses a fixed id for its sticky
  shadow filter; with two boards in one deck, `url(#id)` would otherwise resolve to the first
  board and stop rendering once that slide is hidden.
- **Live rendering** (`EmbeddedViewer`): Slidev preloads hidden slides with zero-size containers
  and calls both `onMounted` and `onSlideEnter`. `show()` waits up to 5s for a size, renders each
  source once, serialises concurrent calls and resolves `false` when the slide stays hidden, so
  the next `onSlideEnter` retries. A `ResizeObserver` refits the viewer. Every fit keeps the bottom inset free
  (`keepBottomFree`, `LiveViewer.fit(bottomInset)`, `fitDiagram`'s `{ bottom }`): the room the tile's bottom-left row
  takes (`PillRoom`: the data pill, Simulate), so the diagram never lies under it; with `frame="none"` the tile shrinks
  to the diagram above the row. A tile takes no keys (Open is the keyboard path): after `show()` its diagram-js canvas
  leaves the tab order (`tabindex="-1"`). A click still focuses it (diagram-js on mousedown), and Chrome would ring it:
  `LiveDiagram` sets no outline on the focused canvas. The workspace canvas takes the keys and shows no ring either.
- **Key strokes:** the renderers handle shortcuts on `document`, Slidev navigates on `window`.
  While the workspace is open it stops `keydown` at `document`, so Delete, undo and the
  arrow keys reach the modeler without changing the slide. ⌘S saves and ⇧⌘S opens Save as (never the browser's
  "Save page"), ⌘K / Ctrl+K opens the outline with its filter focused. The zoom keys (`zoomShortcutOf`: ⌘ / Ctrl +
  `+` `=`, `-` `_`, `0`, also with ⇧ and on the numpad, and ⇧1 to fit) take the zoom panel's steps, in a capture
  listener on `document`: diagram-js, which knows ⌘+ ⌘- ⌘0 on its focused canvas, never sees them, so each press acts
  once, and the page never zooms while the panel shows. While typing (the key's first target in `composedPath()`, so a
  text field in a shadow root counts: the data simulation's Variables panel), under a dialog and where no panel shows (a
  literal expression, the source view) the keys stay the browser's. Esc closes an open dialog first (its capture
  listener), then the data pill's drawer and the simulation's open panel, log or Variables (also capture listeners), then the More menu, the outline (also from its filter) and the source view, then the window (Done), but
  never while a drag, lasso or connection runs on the canvas (`.djs-drag-active`, diagram-js cancels it on keyup), with
  a popup menu open or when the modeler already handled the key (`defaultPrevented`), and the window not while typing.
- **Islands on the left:** the workspace measures the visible palette (`.djs-palette`; the token simulation hides it
  while it runs) after the first paint, on a view change and whenever a palette changes its size (a `ResizeObserver`),
  and hands palette plus open outline to `setLeftInset`. The window is its own stacking context (`isolation`), so no renderer's palette rises above
  a dialog.
- Diagram file paths are resolved relative to `window.location.origin + import.meta.env.BASE_URL`
  (`src/shared/lib/utils/resolveWithinBase.ts`).
- `fitDiagram` pads a diagram by 5% of its shorter side (of the longer one, a wide and flat process lost a quarter of a
  flat canvas to the pad) and lets a small diagram grow up to 2× by default. BPMN components expose that cap as
  the `maxScale` prop; the DMN DRD preview passes `1` so it is never enlarged past its native size.
- **Theme follows the deck:** without a `theme` prop, `DocumentTheme` resolves the theme from the
  `dark` class on `<html>` (Slidev's dark mode) and watches it with a `MutationObserver`. Each
  component builds its notation as a `computed` of that theme; `StaticDiagram` and `LiveDiagram` render the current
  source again with the new notation. An open workspace
  keeps the theme it was opened with.
- **Tile frame and accent** (`DiagramTile`): the root of `DiagramModeler` (and so of every component built on it) and
  of `BpmnExplore` and `WardleyMapExplore`. By default it draws a card from `currentColor`
  (2.5% background, 13% border, 12px radius), restyled through `--diagram-js-tile-background`, `-border`,
  `-radius`, `-shadow` and `-inset` (controls' distance to the edges, `TILE_INSET`). `frame="none"` drops the
  card and, once the parent reports a render (`shrinkToDrawnDiagram()`), sets the tile's `max-width` to the drawn
  diagram (`shrinkWrapWidth`: viewport or letterboxed SVG plus the vertical margin on each side, wider where the bpmn.io watermark needs room); a new source
  calls `resetToFullWidth()` first. DMN tables never shrink.
- **No brand in the addon** (`src/shared/ui/diagramRoles.css`): the tile, the workspace window and `WardleyMapExplore`
  are `.dj-scope`s (`diagram-theme-dark` when dark). Their UI reads
  only the internal roles `--dj-*`, which come from a few public variables with neutral defaults: `--diagram-js-accent`
  / `-surface` / `-text` / `-line` (each with `-dark`), `-accent-fill`, `-font`, `-font-mono` (the source view, keys,
  paths), `-radius`. Muted text, hover, contours
  and status surfaces are mixed from them; the accent falls back to `--slidev-theme-primary`. The accent feeds
  `--bds-path-taken`, the token simulation (`AccentScopeColors`, its primary), the transaction boundaries, the
  `ToolbarButton` icon, the mode switch, and the data pill. A deck template maps its brand onto the public variables on `:root` (the workspace is
  teleported to `<body>`); `@miragon/slidev-toolkit` >= 2.9 does it for Miragon and turns the card off inside its
  `DiagramFrame` and `window` layout.
  `tests/src/shared/ui/diagramRoles.test.ts` keeps brand tokens, the brand font and brand hex out of the components.
  Add a role only together with its first user. Public docs: `docs/interactive.md#frame-and-accent`.
- The `engine` props are typed per modeler as the keys of its registry (`bpmnEngines`:
  `'zeebe' | 'camunda7'`, `dmnEngines`: `'camunda'`).

### Vite Configuration

The `vite.config.ts` file is **critical** for this addon to work. It lists the bpmn-js and dmn-js entry points (viewer, modeler, properties panels, simulation) and the Miragon renderers in Vite's dependency optimization to prevent runtime module resolution issues in Slidev projects.

## Package Distribution

The npm package includes only:
- `components/` directory (`bpmn/*.vue`, `dmn/*.vue`, `team-topologies/*.vue`, `wardley-maps/*.vue`, `event-storming/*.vue`)
- `src/` directory (`shared/` — including the Node-only `server/` that `vite.config.ts` imports — plus one folder per modeler with its notation classes, `engines/*`, `utils/*` and the `bpmn.css` / `dmn.css` stylesheets)
- `vite.config.ts` (required Vite configuration)

Everything else (`demo/`, `docs/`, `tests/`, `tools/`) is excluded via the `files` field in package.json; `npm run build:packed`
builds the demo deck against exactly that package.

## Testing

`npm test` runs the vitest suites under `tests/`. `demo/slides.md` is the manual test deck: every component on Slidev's
default theme, without `setup/`; its `style.css` sets only type and layout (Geist via the `fonts:` frontmatter, an eyebrow
`######` over each title, centred cover, chapter and closing slides) and no `--diagram-js-*` variable, so it shows the
addon's defaults (what a theme would
mask shows here). It loads the addon with `addons: ['@/..']` (the repository root, its `components/` and
`vite.config.ts`), like a deck that installed it. Its models are in `demo/public/` (`newsletter.bpmn`, `bike-order.bpmn`
with its scenarios, `loan-approval.bpmn`, `example.dmn`, `hit-policies/*.dmn`, `dinner.dmn` (a required decision),
`online-shop.tt`, `tea-shop.owm`, `order-checkout.storm`); the save endpoint writes there in `slidev dev`. A slide shows
a feature (one component, or a static and an interactive one side by side) with one sentence and links its section in
`docs/`: props live only in `docs/`. The deck starts light
(`colorSchema: light dark`, so the system's dark mode does not decide; `d` switches); a `theme="dark"` diagram sits on a
dark slide (`class: dark-slide`), one interactive component per slide. The Miragon look (toolkit layouts, `DiagramFrame`, the
validator) is shown and checked in Miragon/brand-toolbox (`kits/slidev/deck`, chapter `04-diagrams`).

## Development Process
- When working with this repository, always use semantic commit-messages (e.g. feat: add bpmn component)

## Release & Publishing

Releases are automated by the single `release-please.yml` workflow, built on
[release-please](https://github.com/googleapis/release-please). Land conventional
commits on `main` (`feat:`, `fix:`, `feat!:`) — release-please opens a
`chore(main): release X.Y.Z` PR with the version bump and `CHANGELOG.md` diff. Merging that
PR tags the commit and publishes a GitHub Release; the same workflow then runs its gated
`publish` job (`npm publish --provenance`) and `deploy-pages` job (publish the demo deck to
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
