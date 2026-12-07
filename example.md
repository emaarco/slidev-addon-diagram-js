---
theme: '@miragon/slidev-toolkit'
colorSchema: light
highlighter: shiki
transition: slide-up
layout: cover
eyebrow: Slidev Addon
---

# Diagrams in **Slidev**

Drop your model files straight into the deck. No screenshots, no manual exports.

---
layout: hero
eyebrow: Why this addon
accent: blue
---

# Model once, embed the **real** diagram.

Static SVG, live simulation, or an editable modeler; rendered from the file your modeler saves.

---
layout: content
title: One addon, five notations
eyebrow: Overview
accent: blue
---

| Notation | Static | Simulation | Modeler |
|---|---|---|---|
| BPMN | `Bpmn` | `BpmnTokenSimulation` | `BpmnModeler` |
| | | `BpmnPathSimulation` | |
| | | `BpmnExplore` | |
| DMN | `DmnDrd`, `DmnTable` | `DmnSimulate` | `DmnModeler` |
| Team Topologies | `TeamTopologies` | | `TeamTopologiesModeler` |
| Wardley Maps | `WardleyMap` | `WardleyMapExplore` | `WardleyMapModeler` |
| Event Storming | `EventStorming` | | `EventStormingModeler` |

<!--
Every notation is rendered from its source file. Pick the component that fits the moment.
-->

---
layout: content
title: Follows the deck's dark mode
eyebrow: Overview
accent: blue
---

Without a `theme`, every diagram is dark while `<html>` has the `dark` class (Slidev's dark mode) and redraws when it switches. <DarkModeToggle />

<SplitView>
<template #visual>
<Bpmn bpmnFilePath="/newsletter.bpmn" height="260px" />
</template>

<TeamTopologies teamTopologiesFilePath="/online-shop.tt" height="260px" />
</SplitView>

---
layout: section
eyebrow: Processes
accent: blue
---

# BPMN

A static diagram, an animated token flow, or a live modeler for your processes.

---
layout: bpmn
title: Static BPMN diagrams
eyebrow: Bpmn
accent: blue
diagram: /newsletter.bpmn
mode: static
height: 300px
---

Rendered as a clean, static SVG. Best for PDF exports and print.

---
layout: content
title: The Bpmn component
eyebrow: Bpmn
accent: blue
---

Renders a `.bpmn` file as a static, inline SVG. Ideal for print and PDF export.

| Prop | Type | Description |
|---|---|---|
| `bpmnFilePath` | string | Path to the file (required) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default auto) |

`<Bpmn bpmnFilePath="/newsletter.bpmn" height="300px" theme="dark" />`

---
layout: bpmn
title: Interactive token simulation
eyebrow: Bpmn-Token-Simulation
accent: blue
diagram: /newsletter.bpmn
mode: token
height: 325px
---

Animated token flow makes the process clear to your audience: **Simulate**, then play on the start event.

---
layout: content
title: The BpmnTokenSimulation component
eyebrow: Bpmn-Token-Simulation
accent: blue
---

Plays an animated token through the process: **Simulate** bottom-left, then play, reset, speed and the log. Open runs it in the workspace; Stop there edits the process.

| Prop | Type | Description |
|---|---|---|
| `bpmnFilePath` | string | Path to the file (required) |
| `fullscreen` | boolean | Show Open (default true) |
| `maxScale` | number | Cap the auto-zoom factor |
| `height` | string | Canvas height (default auto) |

`<BpmnTokenSimulation bpmnFilePath="/newsletter.bpmn" height="325px" />`

---
layout: content
title: Data simulation (Zeebe)
eyebrow: Bpmn-Token-Simulation
accent: blue
---

With `engine="zeebe"`, FEEL decides the path from the data in the pill; **Simulate**, then play starts with it. `{ }` shows the run's variables.

<BpmnTokenSimulation bpmnFilePath="/bike-order.bpmn" engine="zeebe" scenariosFilePath="/bike-order.scenarios.json" height="290px" />

---
layout: content
title: Data simulation (Camunda 7)
eyebrow: Bpmn-Token-Simulation
accent: blue
---

With `engine="camunda7"`, the scenario mocks the score and JUEL picks the flow.

<BpmnTokenSimulation bpmnFilePath="/loan-approval.bpmn" engine="camunda7" scenariosFilePath="/loan-approval.scenarios.json" height="300px" />

---
layout: content
title: Path simulation
eyebrow: Bpmn-Path-Simulation
accent: blue
---

Move the order total in the data pill: the gateways decide at once, no token needed.

<DiagramFrame padding="compact">
<BpmnPathSimulation bpmnFilePath="/bike-order.bpmn" scenariosFilePath="/bike-order.scenarios.json" :controls="['orderTotal', 'creditworthy']" :ranges="{ orderTotal: { max: 8000, step: 100 } }" height="280px" />
</DiagramFrame>

---
layout: content
title: Path simulation on clicks
eyebrow: Bpmn-Path-Simulation
accent: blue
---

With `steps`, each click changes the data: a large order, then extras.

<DiagramFrame padding="compact">
<BpmnPathSimulation bpmnFilePath="/bike-order.bpmn" :variables="{ orderTotal: 1290, creditworthy: true, approved: true, insurance: false, accessories: [] }" :steps="[{ orderTotal: 6800 }, { insurance: true, accessories: ['lock'] }]" controls="none" height="280px" />
</DiagramFrame>

---
layout: content
title: Path simulation (Camunda 7)
eyebrow: Bpmn-Path-Simulation
accent: blue
---

<SplitView ratio="1.3/1">
<template #visual>
<DiagramFrame padding="compact">
<BpmnPathSimulation bpmnFilePath="/loan-approval.bpmn" engine="camunda7" :variables="{ score: 640 }" height="240px" />
</DiagramFrame>
</template>

- `engine="camunda7"` reads **JUEL**
- The slider spans the `700` it is compared with
- No token simulation, so it fits a **column**

</SplitView>

---
layout: content
title: Walk through a process
eyebrow: Bpmn-Explore
accent: blue
---

Each click zooms to a `bpmn:Group`, which only frames the shot and stays hidden.

<DiagramFrame padding="compact">
<BpmnExplore bpmnFilePath="/bike-order-groups.bpmn" :steps="['Credit check', 'Manual review', 'Extras', 'all']" height="301px" />
</DiagramFrame>

---
layout: content
title: Edit the model, watch the path
eyebrow: Bpmn-Modeler
accent: blue
---

`pathSimulation` on the modeler: **Open** it, switch to **Path**, change a condition, and the path follows.

<DiagramFrame padding="compact">
<BpmnModeler bpmnFilePath="/bike-order.bpmn" engine="zeebe" pathSimulation scenariosFilePath="/bike-order.scenarios.json" :controls="['orderTotal', 'creditworthy']" :ranges="{ orderTotal: { max: 8000, step: 100 } }" height="250px" />
</DiagramFrame>

---
layout: content
title: The BpmnPathSimulation component
eyebrow: Bpmn-Path-Simulation
accent: blue
---

Marks the path the gateways take for the given data, without a token.

| Prop | Type | Description |
|---|---|---|
| `engine` | `zeebe`, `camunda7` | FEEL or JUEL conditions |
| `variables` | object | The data to start from |
| `scenariosFilePath` | string | Or a scenario file |
| `scenario` | id, `none` | The scenario to start with |
| `controls` | list | The data pill's inputs |

`<BpmnPathSimulation bpmnFilePath="/bike-order.bpmn" height="300px" />`

<!--
Two more props: `controls` also takes `auto` (the default) and `none`, and `steps` sets the variables per slide click (see "Path simulation on clicks").
-->

---
layout: content
title: Dark theme
eyebrow: Bpmn
accent: blue
---

With `theme="dark"`, strokes and labels turn light on transparent fills, for dark slides.

<DarkBackdrop>
  <Bpmn bpmnFilePath="/newsletter.bpmn" height="300px" theme="dark" />
</DarkBackdrop>

---
layout: bpmn
title: Live BPMN modeler
eyebrow: Bpmn-Modeler
accent: blue
diagram: /newsletter.bpmn
mode: modeler
engine: zeebe
height: 325px
---

Edit the diagram live in a workshop, with an engine-specific properties panel. In the workspace, ⌘K finds an element and `XML` shows the source.

---
layout: content
title: The BpmnModeler component
eyebrow: Bpmn-Modeler
accent: blue
---

A full modeler canvas for workshops. Set an `engine` for its properties panel.

| Prop | Type | Description |
|---|---|---|
| `bpmnFilePath` | string | The file (omit for a blank canvas) |
| `engine` | `zeebe`, `camunda7` | Adds the matching properties panel |
| `tokenSimulation` | boolean | Simulate on the tile and in the workspace |
| `frame` | `card`, `none` | Its own card, or none and fit to the diagram |
| `save` | boolean | Save and Save as… in the workspace |

`<BpmnModeler bpmnFilePath="/newsletter.bpmn" engine="zeebe" />`

<!--
One more prop: `transactionBoundaries` overlays the Camunda 7 transaction boundaries (with engine="camunda7").
-->

---
layout: content
title: Dark theme
eyebrow: Bpmn-Modeler
accent: blue
---

With `theme="dark"`, the workspace behind Open turns dark too: window, canvas, palette, menus and properties panel.

<DarkBackdrop>
  <BpmnModeler bpmnFilePath="/newsletter.bpmn" engine="zeebe" tokenSimulation height="270px" theme="dark" />
</DarkBackdrop>

---
layout: content
title: Without a frame
eyebrow: Bpmn-Modeler
accent: blue
---

Every interactive component draws a quiet card of its own. `frame="none"` drops it and fits the tile to the diagram, so Open sits at its corner.

<BpmnModeler bpmnFilePath="/newsletter.bpmn" height="260px" frame="none" />

---
layout: content
title: Save
eyebrow: Bpmn-Modeler
accent: blue
---

With `save`, Save in the workspace behind Open writes the tile's file into `public/` (in `slidev dev`), and Save as… in its More menu asks where. This one starts blank, so Save asks too.

<BpmnModeler save height="240px" />

---
layout: section
eyebrow: Decisions
accent: blue
---

# DMN

A requirement diagram, a decision table, a live simulation, or a modeler for your decisions.

---
layout: dmn
title: Static requirement diagrams
eyebrow: Dmn-Drd
accent: blue
diagram: /example.dmn
mode: drd
height: 300px
fontSize: 11px
---

The Decision Requirements Diagram as a clean static SVG. Ideal for print and PDF.

---
layout: content
title: The DmnDrd component
eyebrow: Dmn-Drd
accent: blue
---

Renders the DRD of a `.dmn` file as a static, inline SVG. Ideal for print and PDF export.

| Prop | Type | Description |
|---|---|---|
| `dmnFilePath` | string | Path to the file (required) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default auto) |
| `fontSize` | string | Diagram font size (default 12px) |

`<DmnDrd dmnFilePath="/example.dmn" height="300px" />`

---
layout: content
title: Dark theme
eyebrow: Dmn-Drd
accent: blue
---

With `theme="dark"`, strokes and labels of the DRD turn light, for dark slides.

<DarkBackdrop>
  <DmnDrd dmnFilePath="/example.dmn" height="300px" theme="dark" />
</DarkBackdrop>

---
layout: dmn
title: Static decision tables
eyebrow: Dmn-Table
accent: blue
diagram: /example.dmn
mode: table
height: 275px
fontSize: 10px
---

The decision table itself, every rule laid out row by row. **Simulate** bottom-left tries it out.

---
layout: content
title: The DmnTable component
eyebrow: Dmn-Table
accent: blue
---

Renders a decision table directly as HTML, so the rules stay crisp and readable.

| Prop | Type | Description |
|---|---|---|
| `dmnFilePath` | string | Path to the file (required) |
| `decisionId` | string | Which decision to show (default the first) |
| `showAnnotations` | boolean | Show the annotations column (default false) |
| `showDrdButton` | boolean | Add a View DRD button (default false) |
| `fontSize`, `height` | string | Font size (12px), height (auto) |

`<DmnTable dmnFilePath="/example.dmn" />`

---
layout: dmn
title: Live decision simulation
eyebrow: Dmn-Simulate
accent: green
diagram: /example.dmn
mode: simulate
height: 250px
fontSize: 9px
---

Pick the inputs next to **Stop** and watch the matching rule light up. **Open** it to change a rule and see the result follow.

---
layout: content
title: The DmnSimulate component
eyebrow: Dmn-Simulate
accent: green
---

Feed inputs in, evaluate them with FEEL, highlight the firing rule.

| Prop | Type | Description |
|---|---|---|
| `dmnFilePath` | string | Path to the file (required) |
| `decisionId` | string | Which decision to evaluate (default the first) |
| `showDrdButton` | boolean | Add a View DRD button |
| `showAnnotations` | boolean | Show the annotations column |
| `save` | boolean | Save the edited table from the workspace |

`<DmnSimulate dmnFilePath="/example.dmn" height="300px" />`

<!--
One more prop: `fontSize` sets the table's font size.
-->

---
layout: content
title: Decisions that build on each other
eyebrow: Dmn-Modeler
accent: green
---

Beverages needs Dish. **Simulate** the diagram: each decision that fires shows its answer.

<DiagramFrame padding="compact">
<DmnModeler dmnFilePath="/dinner.dmn" height="270px" />
</DiagramFrame>

---
layout: content
title: Dark theme
eyebrow: Dmn-Table
accent: blue
---

With `theme="dark"`, decision tables turn light on dark, for dark slides.

<DarkBackdrop>
  <DmnTable dmnFilePath="/example.dmn" height="300px" theme="dark" />
</DarkBackdrop>

---
layout: content
title: Dark theme
eyebrow: Dmn-Simulate
accent: green
---

`<DmnSimulate>` takes the same `theme="dark"`: the simulation's inputs and the highlighted rule follow along.

<DarkBackdrop>
  <DmnSimulate dmnFilePath="/example.dmn" height="210px" fontSize="10px" theme="dark" />
</DarkBackdrop>

---
layout: dmn
title: Live DMN modeler
eyebrow: Dmn-Modeler
accent: blue
diagram: /example.dmn
mode: modeler
engine: camunda
height: 320px
---

Edit the decision live in a workshop, with an optional Camunda properties panel.

---
layout: content
title: The DmnModeler component
eyebrow: Dmn-Modeler
accent: blue
---

A full modeler canvas for workshops. Omit the file for a blank canvas, or set an `engine` for its properties panel.

| Prop | Type | Description |
|---|---|---|
| `dmnFilePath` | string | Path to the file (omit for a blank canvas) |
| `engine` | camunda | Adds the Camunda properties panel |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default 500px) |

`<DmnModeler dmnFilePath="/example.dmn" engine="camunda" />`

---
layout: content
title: Dark theme
eyebrow: Dmn-Modeler
accent: blue
---

With `theme="dark"`, the DRD preview turns light on dark, and the workspace behind Open follows: requirement diagram, decision tables and properties panel.

<DarkBackdrop>
  <DmnModeler dmnFilePath="/example.dmn" engine="camunda" height="270px" theme="dark" />
</DarkBackdrop>

---
layout: section
eyebrow: Teams
accent: blue
---

# Team Topologies

A static diagram or a live modeler for your teams and how they interact.

---
layout: bpmn
title: Static Team Topologies diagrams
eyebrow: Team-Topologies
accent: blue
---

<TeamTopologies teamTopologiesFilePath="/online-shop.tt" height="300px" />

::caption::

Rendered as a clean, static SVG. Best for PDF exports and print.

---
layout: content
title: The TeamTopologies component
eyebrow: Team-Topologies
accent: blue
---

Renders a Team Topologies document as a static, inline SVG. Ideal for print and PDF export.

| Prop | Type | Description |
|---|---|---|
| `teamTopologiesFilePath` | string | Path to the file (required) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default auto) |
| `theme` | light / dark | Light lines and text for dark slides |

`<TeamTopologies teamTopologiesFilePath="/online-shop.tt" />`

---
layout: content
title: Dark theme
eyebrow: Team-Topologies
accent: blue
---

With `theme="dark"`, text, lines and grid turn light on a dark canvas. Notation colours stay as they are.

<DarkBackdrop>
  <TeamTopologies teamTopologiesFilePath="/online-shop.tt" height="270px" theme="dark" />
</DarkBackdrop>

---
layout: bpmn
title: Live Team Topologies modeler
eyebrow: Team-Topologies-Modeler
accent: blue
---

<TeamTopologiesModeler teamTopologiesFilePath="/online-shop.tt" height="300px" />

::caption::

Edit the diagram live in a workshop: Open it, and the preview picks up your changes on Done.

---
layout: content
title: The TeamTopologiesModeler component
eyebrow: Team-Topologies-Modeler
accent: blue
---

A preview with a full modeler behind Open; edits show on Done.

| Prop | Type | Description |
|---|---|---|
| `teamTopologiesFilePath` | string | Path to the file (omit for a blank canvas) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default 500px) |
| `theme` | light / dark | Dark preview and workspace |

`<TeamTopologiesModeler teamTopologiesFilePath="/online-shop.tt" />`

---
layout: content
title: Dark theme
eyebrow: Team-Topologies-Modeler
accent: blue
---

With `theme="dark"`, the workspace behind Open turns dark too: window, canvas, palette and context pad.

<DarkBackdrop>
  <TeamTopologiesModeler teamTopologiesFilePath="/online-shop.tt" height="270px" theme="dark" />
</DarkBackdrop>

---
layout: section
eyebrow: Strategy
accent: blue
---

# Wardley Maps

A static map or a live modeler for your value chain and how it evolves.

---
layout: bpmn
title: Static Wardley Maps
eyebrow: Wardley-Map
accent: blue
---

<WardleyMap wardleyMapFilePath="/tea-shop.owm" height="300px" />

::caption::

Rendered as a clean, static SVG. Best for PDF exports and print.

---
layout: content
title: The WardleyMap component
eyebrow: Wardley-Map
accent: blue
---

Renders a Wardley Map written in OWM text as a static, inline SVG. Ideal for print and PDF export.

| Prop | Type | Description |
|---|---|---|
| `wardleyMapFilePath` | string | Path to the file (required) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default auto) |
| `theme` | light / dark | Light lines and text for dark slides |

`<WardleyMap wardleyMapFilePath="/tea-shop.owm" height="300px" />`

---
layout: content
title: Dark theme
eyebrow: Wardley-Map
accent: blue
---

With `theme="dark"`, text, lines and grid turn light on a dark canvas. Notation colours stay as they are.

<DarkBackdrop>
  <WardleyMap wardleyMapFilePath="/tea-shop.owm" height="270px" theme="dark" />
</DarkBackdrop>

---
layout: bpmn
title: Walk through a Wardley Map
eyebrow: Wardley-Map-Explore
accent: blue
---

<WardleyMapExplore wardleyMapFilePath="/tea-shop.owm" height="300px" start="Cup of Tea" :steps="[
  { from: 'Cup of Tea', reveal: 'dependencies' },
  { from: 'Hot Water', reveal: 'dependencies', chain: true },
  { from: 'Cup of Tea', reveal: 'dependents' },
]" />

::caption::

Each click reveals one step of the value chain; what it adds is outlined.

---
layout: content
title: The WardleyMapExplore component
eyebrow: Wardley-Map-Explore
accent: blue
---

Builds a map up with the slide's clicks, starting at one component.

| Prop | Type | Description |
|---|---|---|
| `wardleyMapFilePath` | string | Path to the file (required) |
| `start` | string | First component, by name (required) |
| `steps` | array | One per click: `{ from, reveal, chain? }` or `'all'` |
| `width`, `height`, `theme` | string | As for `WardleyMap` |

`reveal`: `'dependencies'` or `'dependents'`, with `chain: true` the whole chain.

---
layout: bpmn
title: Live Wardley Map modeler
eyebrow: Wardley-Map-Modeler
accent: blue
---

<WardleyMapModeler wardleyMapFilePath="/tea-shop.owm" height="300px" />

::caption::

Edit the diagram live in a workshop: Open it, and the preview picks up your changes on Done.

---
layout: content
title: The WardleyMapModeler component
eyebrow: Wardley-Map-Modeler
accent: blue
---

A preview with a full modeler behind Open; edits show on Done.

| Prop | Type | Description |
|---|---|---|
| `wardleyMapFilePath` | string | Path to the file (omit for a blank canvas) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default 500px) |
| `theme` | light / dark | Dark preview and workspace |

`<WardleyMapModeler wardleyMapFilePath="/tea-shop.owm" height="300px" />`

---
layout: content
title: Dark theme
eyebrow: Wardley-Map-Modeler
accent: blue
---

With `theme="dark"`, the workspace behind Open turns dark too: window, canvas, palette and context pad.

<DarkBackdrop>
  <WardleyMapModeler wardleyMapFilePath="/tea-shop.owm" height="270px" theme="dark" />
</DarkBackdrop>

---
layout: section
eyebrow: Domains
accent: blue
---

# Event Storming

A static board or a live modeler for the events, commands and policies of your domain.

---
layout: bpmn
title: Static Event Storming boards
eyebrow: Event-Storming
accent: blue
---

<EventStorming eventStormingFilePath="/order-checkout.storm" height="300px" />

::caption::

Rendered as a clean, static SVG. Best for PDF exports and print.

---
layout: content
title: The EventStorming component
eyebrow: Event-Storming
accent: blue
---

Renders an Event Storming board as a static, inline SVG. Ideal for print and PDF export.

| Prop | Type | Description |
|---|---|---|
| `eventStormingFilePath` | string | Path to the file (required) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default auto) |
| `theme` | light / dark | Light lines and text for dark slides |
| `typeCaptions` | boolean | Sticky type under each text (default true) |

`<EventStorming eventStormingFilePath="/order-checkout.storm" />`

---
layout: bpmn
title: Without type captions
eyebrow: Event-Storming
accent: blue
---

<EventStorming eventStormingFilePath="/order-checkout.storm" height="300px" :typeCaptions="false" />

::caption::

With `:typeCaptions="false"` the stickies show only their text. The colour already tells the type.

---
layout: content
title: Dark theme
eyebrow: Event-Storming
accent: blue
---

With `theme="dark"`, text, lines and grid turn light on a dark canvas. Notation colours stay as they are.

<DarkBackdrop>
  <EventStorming eventStormingFilePath="/order-checkout.storm" height="270px" theme="dark" />
</DarkBackdrop>

---
layout: bpmn
title: Live Event Storming modeler
eyebrow: Event-Storming-Modeler
accent: blue
---

<EventStormingModeler eventStormingFilePath="/order-checkout.storm" height="300px" />

::caption::

Edit the diagram live in a workshop: Open it, and the preview picks up your changes on Done.

---
layout: content
title: The EventStormingModeler component
eyebrow: Event-Storming-Modeler
accent: blue
---

A preview with a full modeler behind Open; edits show on Done.

| Prop | Type | Description |
|---|---|---|
| `eventStormingFilePath` | string | Path to the file (omit for a blank canvas) |
| `width` | string | Canvas width (default 100%) |
| `height` | string | Canvas height (default 500px) |
| `theme` | light / dark | Dark preview and workspace |

`<EventStormingModeler eventStormingFilePath="/order-checkout.storm" />`

---
layout: content
title: Dark theme
eyebrow: Event-Storming-Modeler
accent: blue
---

With `theme="dark"`, the workspace behind Open turns dark too: window, canvas, palette and context pad.

<DarkBackdrop>
  <EventStormingModeler eventStormingFilePath="/order-checkout.storm" height="270px" theme="dark" />
</DarkBackdrop>

---
layout: section
eyebrow: Appendix
accent: green
---

# DMN hit policies

How does a table decide which rule wins when several match? DmnSimulate implements the full DMN set.

---
layout: dmn
title: UNIQUE
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/unique.dmn
mode: simulate
height: 225px
fontSize: 10px
---

At most one rule may match. The ranges never overlap, so a Spend of 3000 picks exactly one tier.

---
layout: dmn
title: FIRST
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/first.dmn
mode: simulate
height: 225px
fontSize: 10px
---

Rules overlap and the first match wins. An OrderTotal of 600 matches all three, but only 20 percent fires.

---
layout: dmn
title: PRIORITY
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/priority.dmn
mode: simulate
height: 225px
fontSize: 10px
---

The highest-priority output wins. A Score of 550 matches all three, yet Decline wins, not the first row.

---
layout: dmn
title: ANY
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/any.dmn
mode: simulate
height: 225px
fontSize: 10px
---

Several rules may match, as long as they agree. An Age of 25 matches both, and both say Granted.

---
layout: dmn
title: COLLECT
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/collect.dmn
mode: simulate
height: 225px
fontSize: 10px
---

Gather all matching outputs as a list. A Cart of 250 collects every applicable promotion.

---
layout: dmn
title: COLLECT with SUM
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/collect-sum.dmn
mode: simulate
height: 225px
fontSize: 10px
---

An aggregation collapses the matches into one number. A Cart of 250 sums the loyalty points to 35.

---
layout: dmn
title: RULE ORDER
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/rule-order.dmn
mode: simulate
height: 225px
fontSize: 10px
---

Like COLLECT, but the list keeps the table order. A Temp of 40 returns Heat, then Extreme Heat.

---
layout: dmn
title: OUTPUT ORDER
eyebrow: Hit Policy
accent: green
diagram: /hit-policies/output-order.dmn
mode: simulate
height: 225px
fontSize: 10px
---

All matches, sorted by output priority. A Temp of 40 flips to Extreme Heat, then Heat.

---
layout: person
name: Marco Schäck
photo: /marco.png
eyebrow: The developer behind it
accent: blue
side: left
---

Open-source engineer building solutions around BPMN, DMN and process automation in general, as **emaarco**. Find me on [<CarbonLogoLinkedin />LinkedIn](https://linkedin.com/in/schaeckm), [<CarbonLogoMedium />Medium](https://medium.com/@emaarco) and [<CarbonLogoGithub />GitHub](https://github.com/emaarco).
