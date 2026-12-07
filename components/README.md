# `components/` — the addon's public surface

Slidev auto-registers **every component in this directory as a global** in the
consuming slide deck (via `unplugin-vue-components`; the addon root's
`components/` dir is scanned by `@slidev/cli`, subfolders included). So a file
here becomes usable in any `.md` slide **without an import**:

```md
<Bpmn bpmnFilePath="/diagram.bpmn" />
<BpmnTokenSimulation bpmnFilePath="/diagram.bpmn" />
<BpmnExplore bpmnFilePath="/diagram.bpmn" :steps="['Group_1', 'all']" />
<BpmnModeler engine="zeebe" />
<DmnDrd dmnFilePath="/decision.dmn" />
<DmnTable dmnFilePath="/decision.dmn" />
<DmnSimulate dmnFilePath="/decision.dmn" />
<DmnModeler engine="camunda" />
<TeamTopologies teamTopologiesFilePath="/teams.tt" />
<TeamTopologiesModeler teamTopologiesFilePath="/teams.tt" />
<WardleyMap wardleyMapFilePath="/map.owm" />
<WardleyMapExplore wardleyMapFilePath="/map.owm" start="Customer" />
<WardleyMapModeler wardleyMapFilePath="/map.owm" />
<EventStorming eventStormingFilePath="/board.storm" />
<EventStormingModeler eventStormingFilePath="/board.storm" />
```

That makes this folder the addon's **public API** — put a component here only if
end users should mount it directly.

## Consequences

- **One subfolder per modeler.** `components/bpmn/`, `components/dmn/`,
  `components/team-topologies/` and so on group the components of one modeler;
  a new modeler gets its own subfolder.
- **Registered by filename, not path.** The subfolder is not part of the name:
  `components/bpmn/Bpmn.vue` is the global `<Bpmn>`. A helper placed here
  (`components/ui/Button.vue`, or any `.ts` file) would leak into every deck as
  a global too. Don't hide internals here.
- **Internal building blocks live in [`../src/`](../src).** Shared UI and
  infrastructure go in `src/shared/` (`ui/*`, `lib/*`), modeler-specific logic
  such as notation classes and engine wiring in `src/<modeler>/`. They are
  imported explicitly and never touch the consumer's global namespace.

## Current components

| Component | Purpose |
|---|---|
| `bpmn/Bpmn.vue` | Static SVG rendering (off-screen render, best for PDF export) |
| `bpmn/BpmnTokenSimulation.vue` | Interactive viewer with animated token-flow simulation |
| `bpmn/BpmnExplore.vue` | Process walked through click by click, zooming from one `bpmn:Group` to the next |
| `bpmn/BpmnModeler.vue` | Live BPMN modeler; optional `engine` prop mounts a properties panel |
| `dmn/DmnDrd.vue` | Static SVG rendering of the DRD (off-screen render, best for PDF export) |
| `dmn/DmnTable.vue` | Renders a DMN decision table directly in the DOM, with Simulate |
| `dmn/DmnSimulate.vue` | Renders a decision table simulated from the start: its inputs bottom-left, the matched rule highlighted (DMN's answer to BPMN token simulation) |
| `dmn/DmnModeler.vue` | Live DMN modeler with Simulate on its DRD; optional `engine` prop mounts a properties panel |
| `team-topologies/TeamTopologies.vue` | Static SVG rendering of a Team Topologies document |
| `team-topologies/TeamTopologiesModeler.vue` | Preview plus the Team Topologies modeler behind Open |
| `wardley-maps/WardleyMap.vue` | Static SVG rendering of a Wardley Map |
| `wardley-maps/WardleyMapExplore.vue` | Wardley Map built up click by click along its value chain |
| `wardley-maps/WardleyMapModeler.vue` | Preview plus the Wardley Map modeler behind Open |
| `event-storming/EventStorming.vue` | Static SVG rendering of an Event Storming board |
| `event-storming/EventStormingModeler.vue` | Preview plus the Event Storming modeler behind Open |

## Open: the workspace

Every interactive tile (`BpmnModeler`, `BpmnTokenSimulation`, `BpmnPathSimulation`, `DmnModeler`, `DmnTable`,
`DmnSimulate`, `TeamTopologiesModeler`, `WardleyMapModeler`, `EventStormingModeler`) has one **Open** button in its
top-right corner.
It opens a window over the slide: a tab with the file name (a dot after an edit), a location field (the file, the
diagram's name, the selected element), the canvas with the palette top-left and a zoom panel bottom-right (− · % · + ·
fit), the properties panel on the right where the component has an `engine`, and **Done**. Esc or Done return to the
slide; edits re-render the tile. While the window is open the keys go to the modeler, not to the slide navigation.
⌘ / Ctrl + `+`, `-` and `0` zoom the diagram in the panel's steps and to 100 %, ⇧1 fits it; while a text field has
the focus they stay the browser's.

The row above the canvas also holds:

- **Modes**: a switch when the slide offers more than editing. **Model** edits the diagram; **Path** marks the path the
  data takes and follows every edit (BPMN). In Path the **data pill** sits bottom-left, the same pill as on the tile
  (see [The data pill](#the-data-pill)). The BPMN token simulation and the DMN simulation are no mode: see
  [The token simulation](#the-token-simulation) and [The DMN simulation](#the-dmn-simulation).
- **Back** (DMN): a DMN file opens on its requirement diagram (a file without one on its table). dmn-js' drill-down
  icon or the outline opens a decision's table, the arrow returns.
- **Outline** (left, ⌘K / Ctrl+K opens it with its filter focused): the diagram's elements grouped by kind — BPMN
  groups, pools, lanes, events, sub-processes, tasks and gateways; DMN decisions (a click opens the table), input data,
  knowledge sources and business knowledge models, on a table its rules first;
  teams by type and interactions by mode; Wardley components by evolution stage; Event Storming stickies by type. Hover
  rings an element on the canvas, a click selects it and moves it into view, Enter in the filter takes the first match.
- **Source** (`XML`, `JSON`, `OWM` or `Storm`): the file as text, read-only, with line numbers. It follows every edit
  and marks the selected element. The BPMN and DMN layout (DI) is folded until **Show layout**; **Copy** copies it.
- **More** (`⋯`): **Export as PNG** (twice the size, on white) and **Export as SVG** (always light), **Copy** the
  source, and with `save` the File group with Save and Save as….

With `transactionBoundaries` (Camunda 7) a **Boundaries** chip bottom-left, before Simulate and the data pill, hides
and shows them.

Esc closes a dialog first, then the data pill's drawer, the simulation's log or Variables panel, the More menu, the
outline and the source, then the window.

Where Open starts: `BpmnTokenSimulation` in Model with the token simulation switched on, `BpmnPathSimulation` in Path
with its data, the modelers in Model. The DMN components open in Model with the simulation in the state the tile is
in (`DmnSimulate` and `DmnTable` on their table, with the values typed on the tile).
`BpmnModeler` shows the Simulate button with `tokenSimulation` and offers Path with `pathSimulation`.
`BpmnTokenSimulation`'s `:fullscreen="false"` hides Open; the Explore components have no Open. Done hands the edits
back to the tile: `DmnSimulate` then simulates the edited table.


## The token simulation

`BpmnTokenSimulation` and `BpmnModeler tokenSimulation` (on the tile unless `pathSimulation` takes the preview, and in
the workspace) start the bottom-left row with **Simulate**: glass with a play icon while off, filled with **Stop** while
on (`T` on the workspace canvas switches too; Stop resets the run). While it is on, the view gets a thin accent frame
(muted while paused), editing is locked in the workspace, and a toolbar sits right of the button: ▶ starts a run at the
process's start event (with the data pill's scenario and values when there is data), then pauses and resumes it; ↺
resets it; `½×` · `1×` · `2×` sets the speed; the log button opens the **simulation log**, a panel docked right in the
view with one row per element a token enters (the newest marked) in the colour of its instance. With data (`engine` +
`scenariosFilePath`, or `pathSimulation` on `BpmnModeler tokenSimulation`) and not on "No data", the `{ }` button next to it opens the
data simulation's **Variables** in the same place: the run's variables, its issues, and Edit to change them as JSON. One
panel shows at a time; the Stop button closes it. In the workspace the keys work on the focused canvas and the titles name them:
`T` Simulate / Stop, Space pause and resume, `R` reset, `L` the log. The plugin's own toggle, palette, speed bar and
log are hidden; its ▶ on a start event or a waiting event and its gateway choices (where no data decides) stay on the
diagram.

## The data pill

`BpmnPathSimulation`, `BpmnModeler` with `pathSimulation`, and `BpmnTokenSimulation` / `BpmnModeler tokenSimulation`
with `engine` + `scenariosFilePath` carry their data in a pill inside the tile, bottom-left, as high as Open and at
the same inset; the tile keeps the height it was given, and the diagram fits above the pill. The pill holds the
scenario (when there is a choice), the inputs inline when all of them fit (at most two on a tile), else `N inputs` /
`+N`, which opens a drawer over the lower diagram with every input and **Reset**. Esc, the chevron or a click outside
close the drawer. A changed value gets a dot. In the workspace the same pill sits bottom-left (up to three inputs
inline) in Path, and always where the token simulation runs with data. Tile and workspace share one state: a value set
on the slide is there in the workspace, and back after Done.

The result is the diagram: the marked path, and on a gateway that waits for a variable or cannot decide an amber
marker whose tooltip says why (`Credit OK? needs orderTotal`). The token simulation's ▶ starts at once with the pill's
scenario and values; on **No data** it runs as the plain click-through.

The DMN components have no data pill: their inputs come from the simulation itself (see
[The DMN simulation](#the-dmn-simulation)).

## The DMN simulation

`DmnSimulate`, `DmnTable` and `DmnModeler` simulate their decisions with
[`@emaarco/dmn-js-simulation`](https://github.com/emaarco/dmn-js-simulation) (FEEL, every DMN hit policy, DRD chaining):
its own inputs, result and highlight, in the addon's bottom-left row. **Simulate** comes first, the same button as the
token simulation's (on from the start on `DmnSimulate`); while it is on, the view gets the thin accent frame and the
library's row sits right of the button: one field per input (a select where the rules test for text values), then
`→ output = value` and `Rule n`, and Reset (↺). It evaluates as you type. On a decision table the matched rule gets an
accent band with a bar on its number; a rule that matched but the hit policy dropped is grey. On a requirement diagram
(`DmnModeler`, its tile and the workspace) the fields are the input data, every decision that fired gets an outlined
chip under it (`dish = "Steak"`), and drilling into a decision in the workspace keeps the simulation on and shows that
run's rows. A diagram without a decision or an input data offers no Simulate.

The workspace opens in the tile's state and with the values typed on the tile, on a table as on a requirement
diagram; Done takes the workspace's values back to the tile, also those of the diagram while a decision is drilled
into. A tile drawn again (a theme switch, an edit brought back) keeps its values. Values belong to an input of the DMN
file (its id), not to a variable: a value typed into one table does not fill another table's input of the same name.
A table shows only its own columns: a column a required decision answers is an input of its own there (the
requirement diagram chains them). The library's colours, font, radii and shadows come from the addon's variables (see
[Frame and accent](#frame-and-accent)); its `--dmn-sim-*` variables are set on the tile and the workspace, so a
`--dmn-sim-*` set on `:root` does not reach it.

## Save

Edits in the workspace live in the running presentation until the deck reloads.
Add `save` to an interactive component (`BpmnModeler`, `BpmnTokenSimulation`, `BpmnPathSimulation`, `DmnModeler`,
`DmnTable`, `DmnSimulate`, `TeamTopologiesModeler`, `WardleyMapModeler`, `EventStormingModeler`) to keep them:

```vue
<BpmnModeler bpmnFilePath="/newsletter.bpmn" save />
```

The workspace then shows **Save** left of Done, and Save and **Save as…** in More (⌘S / Ctrl+S and
⇧⌘S / Ctrl+Shift+S). The Save slot says where you stand: `Save` after an edit, `✓ Saved` when the file
matches, `Saving…` while it writes, `Save…` for a new diagram, `Save as…` for a built deck with edits.
Outcomes show as toasts at the bottom of the window. Done never saves. Where a file can go depends on where
the deck runs, not on the slide:

- **`slidev dev`:** Save writes the tile's own file in `public/`. The addon's
  `vite.config.ts` adds a dev-server endpoint for it. It only writes `.bpmn`,
  `.dmn`, `.tt`, `.owm` and `.storm` files inside `public/`, and only for a
  browser on the same machine that opened the deck as `localhost`,
  `127.0.0.1` or a `*.localhost` name: `slidev --remote` does not let the audience
  write into your repository (set `DIAGRAM_JS_SAVE_REMOTE=true` on the dev
  server to allow it). If the file changed on disk since the slide read it,
  for example in your editor or through git, Save asks before it overwrites
  (Cancel · Save as… · Overwrite).
- **Built deck** (`slidev build`, GitHub Pages): there is no server, so only
  Save as is offered.
- **Save as** in `slidev dev` asks where: **In the deck** takes a path in
  `public/` (the extension is added, a path that leaves `public/` is refused,
  an existing file is named before it is replaced) and shows the prop that
  points the slide at it, with Copy. The tile shows the new file for the rest
  of the session, and the next Save writes it. **On this computer** opens the
  browser's save picker (Chromium), else downloads a copy. A built deck goes
  straight to this computer. A picked file becomes the tile's target: the next
  Save writes it, also in a built deck. A new diagram (no file prop) is
  suggested as `new-diagram.<ext>`, a file as `<name>-copy.<ext>` next to it.

Save writes the model only: the same text as the file. BPMN scenarios files
and the values in the data pill are not written. A copy saved with
Save as into `public/` does not change the slide: point its file prop at the
new file to keep it after a reload.

After **Done** a tile with unsaved edits shows a dot on Open (**Open · unsaved**
while hovered). Reloading or closing the page then asks first, as it does while
the workspace is open. Without `save` the workspace says **Not saved** after an
edit, and ⌘S shows a hint instead of the browser saving the page.

## Frame and accent

The interactive components (`BpmnModeler`, `BpmnTokenSimulation`,
`BpmnPathSimulation`, `BpmnExplore`, `DmnModeler`, `DmnTable`, `DmnSimulate`,
`TeamTopologiesModeler`, `WardleyMapModeler`, `EventStormingModeler`) draw
their diagram and controls in one tile. Out of the box the tile draws a quiet
card from the deck's text colour, so it fits any Slidev theme, light or dark:

- background `color-mix(in srgb, currentColor 2.5%, transparent)`
- border `1px solid color-mix(in srgb, currentColor 13%, transparent)`
- radius `12px`, no shadow, controls (Open) `8px` from the edges

Restyle it from your deck's `style.css`, no `:deep` or `!important` needed:

| Variable | Default |
|---|---|
| `--diagram-js-tile-background` | the 2.5% tint above |
| `--diagram-js-tile-border` | the 13% line above |
| `--diagram-js-tile-radius` | `12px` |
| `--diagram-js-tile-shadow` | `none` |
| `--diagram-js-tile-inset` | `8px`: distance of the controls to the tile's edges |
| `--diagram-js-accent` | see below |

```css
/* A layout that frames diagrams itself: no card inside its frame. */
.my-diagram-frame {
  --diagram-js-tile-background: transparent;
  --diagram-js-tile-border: none;
  --diagram-js-tile-shadow: none;
}
```

**`frame` prop.** `frame="card"` (default) draws the card. `frame="none"` drops
it and shrinks the tile to the width of the drawn diagram, centred, so the
controls sit at the diagram's corners. Where the diagram already fills the
width (a wide diagram, the decision tables of `DmnTable` and `DmnSimulate`),
`none` only drops the card. The bpmn.io watermark stays visible either way, in
the bottom-right corner on the data pill's row; a decision table's rules end above it. A decision table fits its tile
whole (up to 1.3× its `fontSize`), stretched to the width, with Open in its head row; in the workspace the zoom panel
scales it from 100 %.

**Accent, colours and font.** The addon ships neutral defaults and no brand. Its controls (Open, the
data pill, Simulate with the DMN simulation's inputs, the workspace window with its toasts and dialogs), the marked path
and the matched DMN rule
read a few variables. Set them on `:root`: the workspace is teleported to `<body>`, so a variable set on a slide
element does not reach it.

| Variable | Default | Used for |
|---|---|---|
| `--diagram-js-accent` / `-accent-dark` | the theme's `--slidev-theme-primary` | icons, marked path, matched DMN rule, sliders, focus ring, primary buttons |
| `--diagram-js-surface` / `-surface-dark` | white / `#1E1F22` | buttons, forms, the workspace window, toasts, dialogs |
| `--diagram-js-text` / `-text-dark` | `#1F2328` / `#ECEDEE` | text; muted text and contours are mixed from it |
| `--diagram-js-line` / `-line-dark` | `#E2E4E8` / `#3A3C40` | hairlines and borders |
| `--diagram-js-accent-fill` | the accent, darkened | filled buttons, so their white label stays readable |
| `--diagram-js-font` | `system-ui` | the controls' font |
| `--diagram-js-font-mono` | `ui-monospace` | the source view, keys and file paths |
| `--diagram-js-radius` | `12px` | panels; small controls take half |

The `-dark` variables apply where a tile or the workspace is dark (`theme="dark"`, or the deck's dark mode).
Status colours stay: amber warnings, red errors.

```css
/* Your brand, for example */
:root {
  --diagram-js-accent: #335DE5;   --diagram-js-accent-dark: #6B8AFF;
  --diagram-js-surface: #FFFFFF;  --diagram-js-surface-dark: #282828;
  --diagram-js-text: #1D1D1D;     --diagram-js-text-dark: #FFFFFF;
  --diagram-js-line: #E6E2E2;     --diagram-js-line-dark: #464646;
  --diagram-js-accent-fill: #335DE5;
  --diagram-js-font: "Geist", sans-serif;
  --diagram-js-font-mono: "Geist Mono", monospace;
  --diagram-js-radius: 12px;
}
```

Once the Miragon toolkit sets these and turns the card off inside its `DiagramFrame` (layouts `bpmn`, `dmn`,
`mermaid`; Miragon/brand-toolbox#347), a toolkit deck needs nothing. Until then add both to the deck's `style.css`, as
this repo's example deck does.
