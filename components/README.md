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
| `dmn/DmnTable.vue` | Renders a DMN decision table directly in the DOM |
| `dmn/DmnSimulate.vue` | Renders a decision table with an input form; evaluates it with FEEL and highlights the matched rule (DMN's answer to BPMN token simulation) |
| `dmn/DmnModeler.vue` | Live DMN modeler; optional `engine` prop mounts a properties panel |
| `team-topologies/TeamTopologies.vue` | Static SVG rendering of a Team Topologies document |
| `team-topologies/TeamTopologiesModeler.vue` | Preview plus fullscreen Team Topologies modeler |
| `wardley-maps/WardleyMap.vue` | Static SVG rendering of a Wardley Map |
| `wardley-maps/WardleyMapExplore.vue` | Wardley Map built up click by click along its value chain |
| `wardley-maps/WardleyMapModeler.vue` | Preview plus fullscreen Wardley Map modeler |
| `event-storming/EventStorming.vue` | Static SVG rendering of an Event Storming board |
| `event-storming/EventStormingModeler.vue` | Preview plus fullscreen Event Storming modeler |

## Save

Edits in a modeler live in the running presentation until the deck reloads.
Add `save` to a modeler (`BpmnModeler`, `DmnModeler`, `TeamTopologiesModeler`,
`WardleyMapModeler`, `EventStormingModeler`) to keep them:

```vue
<BpmnModeler bpmnFilePath="/newsletter.bpmn" save />
```

The fullscreen modeler then shows **Save** and **Save as…** (⌘S / Ctrl+S and
⇧⌘S / Ctrl+Shift+S). Where a file can go depends on where the deck runs, not
on the slide:

- **`slidev dev`:** Save writes the tile's own file in `public/`. The addon's
  `vite.config.ts` adds a dev-server endpoint for it. It only writes `.bpmn`,
  `.dmn`, `.tt`, `.owm` and `.storm` files inside `public/`, and only for a
  browser on the same machine that opened the deck as `localhost`,
  `127.0.0.1` or a `*.localhost` name: `slidev --remote` does not let the audience
  write into your repository (set `DIAGRAM_JS_SAVE_REMOTE=true` on the dev
  server to allow it). If the file changed on disk since the slide read it,
  for example in your editor or through git, Save asks before it overwrites.
- **Built deck** (`slidev build`, GitHub Pages): there is no server, so only
  Save as is offered.
- **Save as** opens the browser's save picker (Chromium). The picked file
  becomes the tile's target: the next Save writes it, in `slidev dev` instead
  of the file in `public/`, and also in a built deck.
  Other browsers download a copy. A new diagram (no file prop) is suggested as
  `new-diagram.<ext>`, a file as `<name>-copy.<ext>`.

Save writes the model only: the same text as the file. BPMN scenarios files
and the values of the simulation controls are not written. A copy saved with
Save as into `public/` does not change the slide: point its file prop at the
new file to keep it after a reload.

After **Close** a tile with unsaved edits reads **Edit · unsaved**. Reloading
or closing the page then asks first, as it does while a modeler is open.
Without `save` nothing changes.

## Frame and accent

The interactive components (`BpmnModeler`, `BpmnTokenSimulation`,
`BpmnPathSimulation`, `BpmnExplore`, `DmnModeler`, `DmnTable`, `DmnSimulate`,
`TeamTopologiesModeler`, `WardleyMapModeler`, `EventStormingModeler`) draw
their diagram and controls in one tile. Out of the box the tile draws a quiet
card from the deck's text colour, so it fits any Slidev theme, light or dark:

- background `color-mix(in srgb, currentColor 2.5%, transparent)`
- border `1px solid color-mix(in srgb, currentColor 13%, transparent)`
- radius `12px`, no shadow, controls (Edit, Expand) `8px` from the edges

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
`none` only drops the card. The bpmn.io watermark stays visible either way.

**Accent.** The Edit and Expand icons, the path simulation's marked path,
slider, checkboxes and focus ring, and `DmnSimulate`'s Simulate button take
the tile's accent:

```
--diagram-js-accent → --miragon-blue → --slidev-theme-primary → #335DE5
```

(on a dark tile `--miragon-blue-bright` and `#6B8AFF`). Set
`--diagram-js-accent` to choose it. Without it, a deck with the Miragon
toolkit stays Miragon blue, and any other deck gets its theme's primary.
The toolkit's blue comes first because Slidev core always defines
`--slidev-theme-primary` (`#3ab9d5`) and the toolkit does not set it.
Status colours stay: amber warnings, DMN's green matched rule, the token
simulation's instance colours. The fullscreen modelers keep their own
(Miragon) colours.

The Miragon toolkit's `DiagramFrame` (layouts `bpmn`, `dmn`, `mermaid`)
already is a frame. Until the toolkit turns the tile's card off itself, add
the rule above with `.mg-frame` as the selector to the deck's `style.css`, as
this repo's example deck does.
