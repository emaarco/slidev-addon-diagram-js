# DMN

[← Back to the overview](../README.md)

![Example DMN diagram in Slidev](./dmn-example.png)

Four components for DMN decisions: a static DRD viewer, a decision-table renderer, a live table simulator, and a full modeler.

## `<DmnDrd>` — Static DRD viewer

Renders Decision Requirements Diagrams as static SVG images. Perfect for PDF exports and presentations.

```vue
<DmnDrd
  dmnFilePath="./my-decisions.dmn"
  width="100%"
  height="400px"
/>
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `dmnFilePath` | `string` | *required* | Path to the `.dmn` file (relative to `public/`) |
| `width` | `string` | `'100%'` | Maximum width of the diagram |
| `height` | `string` | `'auto'` | Height of the diagram |
| `fontSize` | `string` | `'12px'` | Font size of the diagram labels |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws strokes and labels light on transparent fills, for dark slides. Colours set on elements in the model are kept. |

## `<DmnTable>` — Decision table

Renders DMN Decision Tables directly in the slide. Perfect for presenting business rules and decision logic.

```vue
<DmnTable
  dmnFilePath="./my-decisions.dmn"
  width="100%"
  decisionId="Decision_Dish"
/>
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `dmnFilePath` | `string` | *required* | Path to the `.dmn` file (relative to `public/`) |
| `width` | `string` | `'100%'` | Width of the table container |
| `height` | `string` | `'auto'` | Height of the table container (defaults to 500px when 'auto') |
| `decisionId` | `string` | *first found* | ID of the decision to display (optional, defaults to the first decision table) |
| `fontSize` | `string` | `'12px'` | The table's native font size; the tile fits the whole table from it (up to 1.3×, scrolling below 0.6×) |
| `showAnnotations` | `boolean` | `false` | Show the annotations column when a rule has an annotation; without any it stays hidden |
| `showDrdButton` | `boolean` | `false` | Show or hide the built-in "View DRD" button |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws the table light on dark, for dark slides. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it. A decision table is as wide as its tile, so the tile does not shrink. See [Frame and accent](./interactive.md#frame-and-accent). |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. See [Save](./interactive.md#save). |

**Simulate** (bottom-left) switches the simulation on, as on [`<DmnSimulate>`](#dmnsimulate--live-decision-simulation): its inputs sit beside the button and the matched rule lights up. **Open** opens the DMN modeler on the same table in a window over the slide, to edit rules live, with the simulation in the tile's state and its values. Done shows the edited table on the slide.

## `<DmnSimulate>` — Live decision simulation

Renders a Decision Table that is simulated from the start and evaluates it live. Fill in the inputs bottom-left, next to **Stop**, and the matching rule row is highlighted in the accent while the result shows after the inputs (`→ dish = Steak`, `Rule 4`). Because DMN is declarative (no wandering token like BPMN), this is the DMN equivalent of a token simulation: feed inputs in, watch which rule fires. The simulation, its inputs and its result are those of [`@emaarco/dmn-js-simulation`](https://github.com/emaarco/dmn-js-simulation), which evaluates FEEL expressions with the [feelin](https://github.com/nikku/feelin) engine. See [The DMN simulation](./interactive.md#the-dmn-simulation).

It evaluates as you type; an empty input is no value, which a rule's `-` (any value) still matches. An input whose rules test for text values (`"Fall"`, `"Winter"`) is a select of them; ↺ resets every input; a hit policy the matches break (UNIQUE with two matches) says so after the result. A table shows only its own columns: a column a required decision answers (as Beverages needs Dish in the demo deck's [`dinner.dmn`](../demo/public/dinner.dmn)) is an input of its own here; [`<DmnModeler>`](#dmnmodeler--live-modeler) simulates the whole requirement diagram and chains them. **Stop** switches the simulation off.

**Open** (top-right of the table) shows the same table in a window over the slide, with the simulation on (unless you stopped it) and the inputs you set: the table is the dmn-js editor there, so you can change a cell, add a rule or switch the hit policy, and the highlighted rule follows every edit. Done (or Esc) brings the edited table and the inputs back to the slide.

```vue
<DmnSimulate
  dmnFilePath="./my-decisions.dmn"
  width="100%"
  height="340px"
/>
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `dmnFilePath` | `string` | *required* | Path to the `.dmn` file (relative to `public/`) |
| `width` | `string` | `'100%'` | Width of the container |
| `height` | `string` | `'340px'` | Height of the decision table |
| `decisionId` | `string` | *first found* | ID of the decision to simulate (defaults to the first decision table) |
| `fontSize` | `string` | `'12px'` | The table's native font size; the tile fits the whole table from it (up to 1.3×, scrolling below 0.6×) |
| `fullscreenFontSize` | `string` | `'12px'` | Kept for decks that set it; the workspace window sizes its table itself |
| `showAnnotations` | `boolean` | `false` | Show the annotations column when a rule has an annotation; without any it stays hidden |
| `showDrdButton` | `boolean` | `false` | Show or hide the built-in "View DRD" button |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws the table and the simulation's inputs light on dark, for dark slides. The workspace behind Open follows. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it. A decision table is as wide as its tile, so the tile does not shrink. See [Frame and accent](./interactive.md#frame-and-accent). |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. See [Save](./interactive.md#save). |

> **Hit policies:** the full DMN set is supported — `UNIQUE`, `ANY`, `PRIORITY`, `FIRST`, `COLLECT` (incl. `SUM`/`MIN`/`MAX`/`COUNT` aggregation), `RULE ORDER` and `OUTPUT ORDER`. The rule(s) the policy actually reports are highlighted in the accent; rules that merely matched but were dropped (e.g. under `FIRST`/`PRIORITY`) are shown in grey. `PRIORITY` and `OUTPUT ORDER` use the output's `<outputValues>` list as the priority order. `UNIQUE`/`ANY` name the violation after the result when their constraint is broken. Input cells are evaluated as FEEL unary tests via [feelin](https://github.com/nikku/feelin); an empty cell matches any value.
>
> The appendix of the [demo deck](https://emaarco.github.io/slidev-addon-diagram-js/) has one slide per hit policy ([`demo/public/hit-policies/`](../demo/public/hit-policies)) demonstrating each behaviour live.

## `<DmnModeler>` — Live modeler

Embeds an interactive DMN modeler for live editing. A thumbnail of the DRD is shown in the slide (the graph only: the box with the definitions' name shows in the window); clicking **Open** opens the model in a window over the slide where you can rearrange the DRD and drill into a decision to edit its table (dmn-js' table icon on the decision, or the outline); the back arrow returns to the DRD. **Simulate** (bottom-left, on the slide's DRD and in the window) runs the whole requirement diagram: its input data get fields beside the button, every decision is evaluated in dependency order, and each one that fired shows its result in a chip under it (`desiredDish = "Steak"`). Drilling into a decision keeps the simulation on and shows that run's rows; on a table its own inputs sit beside the button. The window opens with the simulation in the slide's state and the input data's values; on **Done** (or Esc), any changes and the values are reflected back in the slide thumbnail. Ideal for workshops, trainings, and collaborative sessions.

```vue
<DmnModeler
  dmnFilePath="./my-decisions.dmn"
  width="100%"
  height="500px"
/>
```

Or start with a blank canvas:

```vue
<DmnModeler height="500px" />
```

Pass `engine="camunda"` to mount the Camunda properties panel side-by-side with the canvas, so you can edit ids, names, and Camunda-specific execution properties live:

```vue
<DmnModeler dmnFilePath="./my-decisions.dmn" engine="camunda" height="500px" />
```

In the workspace, the **Properties** button hides and shows the panel — handy when you need the full canvas width.

A decision table gives its inputs and outputs the width their text needs and shares the rest, so no cell wraps while the table has room; a wider table scrolls sideways. Its columns are not resizable, and column widths stored in the file are ignored. The annotations column stays narrow until a rule has an annotation.

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `dmnFilePath` | `string` | — | Optional path to a `.dmn` file (relative to `public/`). Omit for a blank diagram. |
| `width` | `string` | `'100%'` | Width of the modeler container |
| `height` | `string` | `'500px'` | Height of the modeler container |
| `engine` | `'camunda'` | — | Optional engine. Mounts a `dmn-js-properties-panel` configured for Camunda. Omit for a panel-less modeler. |
| `propertiesPanelOpen` | `boolean` | `false` | Shows the properties panel expanded when the modeler opens. It starts collapsed by default; the toolbar button toggles it either way. |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws strokes and labels light on transparent fills, for dark slides. Colours set on elements in the model are kept. The workspace behind Open follows: window, canvas, palette, menus, decision tables and properties panel. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it and fits the tile to the drawn diagram, so the controls sit at its corners. See [Frame and accent](./interactive.md#frame-and-accent). |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. In `slidev dev` Save writes the file in `public/` and Save as puts a copy into the deck or onto this computer; a built deck saves onto this computer. See [Save](./interactive.md#save). |
