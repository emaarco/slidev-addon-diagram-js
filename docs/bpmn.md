# BPMN

[← Back to the overview](../README.md)

![Example BPMN diagram in Slidev](./bpmn-example.png)

Five components for BPMN 2.0 processes: a static viewer for exports, an animated token simulation for walkthroughs, a path simulation for what-if questions, a camera that walks through a process group by group, and a live modeler for workshops.

## `<Bpmn>` — Static viewer

Renders BPMN diagrams as static SVG images. Perfect for PDF exports and presentations.

```vue
<Bpmn
  bpmnFilePath="./my-process.bpmn"
  width="100%"
  height="400px"
/>
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `bpmnFilePath` | `string` | *required* | Path to the `.bpmn` file (relative to `public/`) |
| `width` | `string` | `'100%'` | Maximum width of the diagram |
| `height` | `string` | `'auto'` | Height of the diagram |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws strokes and labels light on transparent fills, for dark slides. Colours set on elements in the model are kept. |

## `<BpmnTokenSimulation>` — Token simulation

Renders interactive BPMN diagrams with token simulation capabilities. Perfect for process walkthroughs and training — step through the execution with an animated token flow.

**Simulate** (bottom-left) switches the simulation on; a toolbar next to it starts a run at the start event (▶, then pause and resume), resets it, sets the speed (`½×` · `1×` · `2×`) and opens the simulation log, a panel on the right with one row per element a token enters. With data, `{ }` opens the data simulation's **Variables** in the log's place: the run's variables and issues, and Edit to change them. In the workspace `T`, Space, `R` and `L` (the log) work on the focused canvas. **Stop** switches it off and resets the run. See [The token simulation](../components/README.md#the-token-simulation).

With an `engine` and a scenario file the token simulation runs with data, via [`@emaarco/bpmn-js-data-simulation`](https://github.com/emaarco/bpmn-js-data-simulation): the data pill next to Simulate picks the scenario and shows its values (see [The data pill](../components/README.md#the-data-pill)), ▶ starts at once with them, and the engine's conditions decide instead of a click. On **No data** the run is the plain click-through. Exclusive and inclusive gateways route by their conditions, an activity with conditional outgoing flows takes every true one (Camunda 7; Zeebe refuses such a model, so the token stops there), and a parallel or sequential multi-instance activity runs once per item of its collection, or `loopCardinality` times.

```vue
<BpmnTokenSimulation bpmnFilePath="./bike-order.bpmn" engine="zeebe" scenariosFilePath="./bike-order.scenarios.json" />
```

```vue
<BpmnTokenSimulation
  bpmnFilePath="./my-process.bpmn"
  width="100%"
  height="500px"
/>
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `bpmnFilePath` | `string` | *required* | Path to the `.bpmn` file (relative to `public/`) |
| `width` | `string` | `'100%'` | Width of the diagram container |
| `height` | `string` | `'auto'` | Height of the diagram container (defaults to 500px when 'auto') |
| `fullscreen` | `boolean` | `true` | Shows **Open**: the workspace window over the slide with the simulation switched on; **Stop** there edits the process |
| `engine` | `'zeebe' \| 'camunda7'` | — | With `scenariosFilePath`: runs the data simulation, reading FEEL (Zeebe) or the JUEL subset (Camunda 7) |
| `scenariosFilePath` | `string` | — | With `engine`: the [scenario file](https://github.com/emaarco/bpmn-js-data-simulation/blob/main/docs/scenarios.md) the data pill starts from, including the items a multi-instance collection runs over and the task results |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws strokes and labels light on transparent fills, for dark slides. Colours set on elements in the model are kept. The workspace behind Open follows. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it and fits the tile to the drawn diagram, so the controls sit at its corners. See [Frame and accent](../components/README.md#frame-and-accent). |
| `maxScale` | `number` | `2` | Cap on how far a small diagram is enlarged past its native size. Lower keeps it smaller; higher lets it fill more. |
| `propertiesPanelOpen` | `boolean` | `false` | Shows the properties panel expanded when the modeler opens. It starts collapsed by default; the toolbar button toggles it either way. |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. See [Save](../components/README.md#save). |

**Open** runs the same simulation in a window over the slide, switched on, with the same controls and data pill bottom-left; **Stop** leaves the process to edit, and Done shows the edited process on the slide. `T` on the canvas switches the simulation too.

## `<BpmnPathSimulation>` — Path simulation

Shows which path a process takes for given data, without a token or an instance: the exclusive and inclusive gateways evaluate their conditions at once, the path is drawn in blue and everything off it fades. Change a variable and the path follows. It uses the path simulation of [`@emaarco/bpmn-js-data-simulation`](https://github.com/emaarco/bpmn-js-data-simulation/blob/main/docs/usage.md#path-simulation-what-if) and needs no token simulation, so it also fits a narrow column.

```vue
<BpmnPathSimulation
  bpmnFilePath="./bike-order.bpmn"
  engine="zeebe"
  :variables="{ orderTotal: 6800, creditworthy: true }"
  height="300px"
/>
```

In the tile's bottom-left corner, the data pill holds a control for every variable the conditions read, so you change the data live: a switch for a boolean, a slider for a number (up to twice the largest number it is compared with), a text field otherwise. Up to two sit in the pill when they fit; more open from `N inputs` in a drawer over the diagram (see [The data pill](../components/README.md#the-data-pill)). Start from a scenario file instead of `variables` and the pill switches between its scenarios:

```vue
<BpmnPathSimulation bpmnFilePath="./bike-order.bpmn" scenariosFilePath="./bike-order.scenarios.json" />
```

For a fixed story, give `steps`: every slide click applies the next set of variables, so the path changes click by click and the PDF export shows each step:

```vue
<BpmnPathSimulation
  bpmnFilePath="./bike-order.bpmn"
  :variables="{ orderTotal: 1290, creditworthy: true, approved: true, insurance: false, accessories: [] }"
  :steps="[{ orderTotal: 6800 }, { insurance: true, accessories: ['lock'] }]"
  controls="none"
/>
```

Like the data simulation, the path follows conditional flows that leave an activity: every true one is taken. Mappings and task results are not applied along the path, so pass every variable the conditions read (a scenario's task results are run through the output mappings once, when it is picked). A gateway that cannot decide, because a variable is missing or a condition cannot be evaluated, stops the path and turns amber, with a marker whose tooltip says why (`Credit OK? needs orderTotal`).

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `bpmnFilePath` | `string` | *required* | Path to the `.bpmn` file (relative to `public/`) |
| `engine` | `'zeebe' \| 'camunda7'` | `'zeebe'` | How conditions are read: FEEL for Zeebe, the JUEL subset for Camunda 7 |
| `variables` | `object` | `{}` | The variables to start from. A scenario overrides them. |
| `scenariosFilePath` | `string` | — | A [scenario file](https://github.com/emaarco/bpmn-js-data-simulation/blob/main/docs/scenarios.md) to start from its first scenario, with a dropdown when it holds several; its first entry, "No data", empties the controls |
| `scenario` | `string` | — | The scenario to start from, by id; `'none'` starts on "No data": every control unset and the diagram unmarked until one is set, so the model can be explained first. Variables without a control keep their value from `variables` or, failing that, the scenarios (e.g. a fixed minimum). The path grows with each value set; a gateway that still waits for a value ends it, with what it needs in its marker's tooltip. A scenario picked later fills the controls |
| `controls` | `'auto' \| 'none' \| string[]` | `'auto'` | Which variables get a control in the data pill: every variable the conditions read, none, or the listed ones (a variable an edit in the workspace adds always gets one) |
| `ranges` | `Record<string, { min?, max?, step? }>` | — | Fixed slider bounds per variable, e.g. `{ screeningScore: { max: 100 } }`; without them a slider spans up to twice the largest number the variable is compared with |
| `steps` | `object[]` | — | Variables applied one slide click after the other, each on top of the ones before |
| `width` | `string` | `'100%'` | Width of the component |
| `height` | `string` | `'400px'` | Height of the tile; the data pill sits inside it |
| `maxScale` | `number` | `2` | Cap on how far a small diagram is enlarged past its native size |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck. `'dark'` draws the diagram for dark slides and the path in the dark tile's accent. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it and fits the tile to the drawn diagram, so the controls sit at its corners. See [Frame and accent](../components/README.md#frame-and-accent). |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. See [Save](../components/README.md#save). |

**Open** opens the BPMN modeler in a window over the slide in **Path**, with the path marked and the data pill bottom-left: edit the model and the path follows; **Model** hides the path and the pill. Done shows the edited model on the slide. `engine` only says how the conditions are read, so the window has no properties panel.

The data pill takes the addon's colour variables and font, light or dark with the tile (see [Frame and accent](../components/README.md#frame-and-accent)); the path, sliders, switches and focus ring take the tile's accent. To colour only the path, set `--bds-path-taken` in the component's `style` (the tile sets it from the accent, so a value on an ancestor does not reach the path; the workspace sets it again, so there the accent decides); the fade of everything else is `--bds-path-skipped-opacity`. The `--bpmn-path-*` variables of the former control strip under the tile no longer apply.

## `<BpmnExplore>` — Walk through a process

Turns a long process into a camera ride: the slide starts with the whole process, and every slide click zooms to the `bpmn:Group` its step names and fades everything outside it. A click back zooms out again. The groups only frame the shots: they are not drawn, so draw them in any modeler around the parts you want to show. Since the shots are read from the model, they still fit after a re-layout.

```vue
<BpmnExplore bpmnFilePath="./bike-order-groups.bpmn" height="300px" :steps="['Credit check', 'Manual review', 'Extras', 'all']" />
```

A step names a group by its id or its caption; `'all'` shows the whole process again. The steps set the order, so a group can come twice and the camera can zoom out in between. Slidev needs the number of clicks before the process has loaded, so the clicks come from `steps`, not from the groups of the model; without `steps` the component shows the whole process.

An element lies in a group with its centre, a sequence flow with all its waypoints, and a label goes with its element; a pool, lane or sub-process around the group stays too. Whatever lies outside fades. The camera takes `transition` milliseconds from one shot to the next. It jumps in the slide overview, in the PDF and PNG export (one image per click) and when the system asks for reduced motion.

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `bpmnFilePath` | `string` | *required* | Path to the `.bpmn` file (relative to `public/`) |
| `steps` | `string[]` | `[]` | One per slide click: a group by id or caption, or `'all'` for the whole process. A group the process lacks is named below the diagram. |
| `transition` | `number` | `600` | How long the camera takes from one shot to the next, in milliseconds; `0` jumps |
| `width` | `string` | `'100%'` | Width of the component |
| `height` | `string` | `'400px'` | Height of the diagram |
| `maxScale` | `number` | `2` | Cap on how far the whole process or a group is enlarged past its native size |
| `theme` | `'light' \| 'dark'` | the deck's mode | As for `<BpmnPathSimulation>`. |
| `frame` | `'card' \| 'none'` | `'card'` | As for `<BpmnPathSimulation>`. See [Frame and accent](../components/README.md#frame-and-accent). |

## `<BpmnModeler>` — Live modeler

Embeds an interactive BPMN modeler for live diagram editing. Ideal for workshops, trainings, and collaborative sessions where you build diagrams step by step.

```vue
<BpmnModeler
  bpmnFilePath="./my-process.bpmn"
  width="100%"
  height="500px"
/>
```

Or start with a blank canvas (a single start event):

```vue
<BpmnModeler height="500px" />
```

Pass an `engine` to mount an engine-specific properties panel side-by-side with the canvas, so you can edit Zeebe `taskDefinition`s, Camunda 7 expressions, message names, and other technical attributes live:

```vue
<!-- Camunda 8 / Zeebe -->
<BpmnModeler bpmnFilePath="./my-process.bpmn" engine="zeebe" height="500px" />

<!-- Camunda 7 / Platform -->
<BpmnModeler bpmnFilePath="./my-process.bpmn" engine="camunda7" height="500px" />
```

In the workspace, the **Properties** button hides and shows the panel — handy when you need the full canvas width.

With `pathSimulation` the modeler marks the path the data takes, like [`<BpmnPathSimulation>`](#bpmnpathsimulation--path-simulation), with the same data pill in the preview. **Open** it and switch to **Path**: the pill sits bottom-left in the workspace with the same values; change a condition in the properties panel, add a flow or set a default, and the path follows at once (a variable the edit adds gets a control). Done keeps the edited model and the values in the preview. With `tokenSimulation` too, the token simulation decides the gateways from the same data; on **No data** it is the plain click-through. **Simulate** in the workspace leaves Path for Model, and Path switches the simulation off.

```vue
<BpmnModeler
  bpmnFilePath="./bike-order.bpmn"
  engine="zeebe"
  pathSimulation
  scenariosFilePath="./bike-order.scenarios.json"
/>
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `bpmnFilePath` | `string` | — | Optional path to a `.bpmn` file (relative to `public/`). Omit for a blank diagram. |
| `width` | `string` | `'100%'` | Width of the modeler container |
| `height` | `string` | `'500px'` | Height of the modeler container |
| `engine` | `'zeebe' \| 'camunda7'` | — | Optional engine. Mounts a `bpmn-js-properties-panel` configured for the chosen engine. Omit for a panel-less modeler. |
| `maxScale` | `number` | `2` | Cap on how far a small diagram is enlarged past its native size (e.g. a lone start event on a blank canvas). Lower keeps it smaller; higher lets it fill more. |
| `tokenSimulation` | `boolean` | `false` | Adds the token simulation to preview and workspace, with **Simulate** bottom-left (see [The token simulation](../components/README.md#the-token-simulation)). With `engine` and `scenariosFilePath`, or with `pathSimulation`, it runs with the data pill's data |
| `pathSimulation` | `boolean` | `false` | Marks the path for the data in the preview and in the workspace's **Path** mode, with the data pill, and follows every edit. Takes the preview over from `tokenSimulation`. The conditions are read in the `engine`'s expression language, FEEL without one. |
| `variables`, `scenariosFilePath`, `scenario`, `controls`, `ranges` | | | With `pathSimulation`, or `tokenSimulation` with `engine` and `scenariosFilePath`: as on [`<BpmnPathSimulation>`](#bpmnpathsimulation--path-simulation); the tile's data pill starts the token simulation too |
| `transactionBoundaries` | `boolean` | `false` | Overlays Camunda 7 transaction boundaries as bars across the sequence flows, in the accent (see [Frame and accent](../components/README.md#frame-and-accent)), overridable via `--transaction-boundary-background-color`. Only takes effect with `engine="camunda7"`. |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws strokes and labels light on transparent fills, for dark slides. Colours set on elements in the model are kept. The workspace behind Open follows: window, canvas, palette, menus and properties panel. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it and fits the tile to the drawn diagram, so the controls sit at its corners. See [Frame and accent](../components/README.md#frame-and-accent). |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. In `slidev dev` Save writes the file in `public/` and Save as puts a copy into the deck or onto this computer; a built deck saves onto this computer. See [Save](../components/README.md#save). |
