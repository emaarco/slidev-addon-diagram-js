---
theme: default
title: slidev-addon-diagram-js
info: The components of slidev-addon-diagram-js on Slidev's default theme, with the addon's own defaults.
addons:
  - '@/..'
transition: slide-up
fonts:
  sans: Geist
  mono: Geist Mono
  weights: '300,400,500,600'
layout: cover
---

###### slidev-addon-diagram-js

# Diagrams in Slidev

Your model files, rendered on the slide. This deck sets only its own type on Slidev's default theme: every diagram shows the addon's look out of the box.

<!--
The deck loads the addon from the repository root (`addons: ['@/..']`), the way a deck loads it from npm.
-->

---

###### Overview

# One addon, five notations

BPMN, DMN, Team Topologies, Wardley Maps and Event Storming: each has a static viewer for exports and a modeler behind **Open**, BPMN and DMN also a simulation.

Every component and its props: [the components table](https://github.com/emaarco/slidev-addon-diagram-js#-supported-notations). What all interactive tiles share (Open, Save, the card and the accent): [Interactive components](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/interactive.md).

---

###### Overview

# Follows the deck's dark mode

Without a [`theme`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmn--static-viewer), every diagram is dark while the deck is: press `d` or the toggle in the navigation bar.

<div class="grid grid-cols-2 gap-4 items-center">
  <Bpmn bpmnFilePath="/newsletter.bpmn" height="260px" />
  <TeamTopologies teamTopologiesFilePath="/online-shop.tt" height="260px" />
</div>

---
layout: section
---

###### Processes

# BPMN

A static diagram, a token or path simulation, a walk-through, or a live modeler for your processes.

---

###### BPMN

# Static BPMN diagram

A static SVG, sharp in PDF and PNG exports. [`<Bpmn>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmn--static-viewer)

<Bpmn bpmnFilePath="/newsletter.bpmn" height="300px" />

---

###### BPMN

# Token simulation

**Simulate**, then play on the start event. [`<BpmnTokenSimulation>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmntokensimulation--token-simulation)

<BpmnTokenSimulation bpmnFilePath="/newsletter.bpmn" height="325px" />

---

###### BPMN

# Data simulation (Zeebe)

With `engine="zeebe"` and a scenario file, FEEL decides the path from the data in the pill. [`<BpmnTokenSimulation>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmntokensimulation--token-simulation)

<BpmnTokenSimulation bpmnFilePath="/bike-order.bpmn" engine="zeebe" scenariosFilePath="/bike-order.scenarios.json" height="290px" />

---

###### BPMN

# Data simulation (Camunda 7)

With `engine="camunda7"`, the scenario mocks the score and JUEL picks the flow. [`<BpmnTokenSimulation>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmntokensimulation--token-simulation)

<BpmnTokenSimulation bpmnFilePath="/loan-approval.bpmn" engine="camunda7" scenariosFilePath="/loan-approval.scenarios.json" height="290px" />

---

###### BPMN

# Path simulation

Move the order total in the data pill: the gateways decide at once, no token needed. [`<BpmnPathSimulation>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmnpathsimulation--path-simulation)

<BpmnPathSimulation bpmnFilePath="/bike-order.bpmn" scenariosFilePath="/bike-order.scenarios.json" :controls="['orderTotal', 'creditworthy']" :ranges="{ orderTotal: { max: 8000, step: 100 } }" height="290px" />

---

###### BPMN

# Path simulation on clicks

With `steps`, each click changes the data: a large order, then extras. [`<BpmnPathSimulation>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmnpathsimulation--path-simulation)

<BpmnPathSimulation bpmnFilePath="/bike-order.bpmn" :variables="{ orderTotal: 1290, creditworthy: true, approved: true, insurance: false, accessories: [] }" :steps="[{ orderTotal: 6800 }, { insurance: true, accessories: ['lock'] }]" controls="none" height="290px" />

---

###### BPMN

# Path simulation (Camunda 7)

`engine="camunda7"` reads JUEL; the slider spans the `700` the score is compared with. [`<BpmnPathSimulation>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmnpathsimulation--path-simulation)

<BpmnPathSimulation bpmnFilePath="/loan-approval.bpmn" engine="camunda7" :variables="{ score: 640 }" height="290px" />

---

###### BPMN

# Walk through a process

Each click zooms to a `bpmn:Group`, which only frames the shot and stays hidden. [`<BpmnExplore>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmnexplore--walk-through-a-process)

<BpmnExplore bpmnFilePath="/bike-order-groups.bpmn" :steps="['Credit check', 'Manual review', 'Extras', 'all']" height="300px" />

---

###### BPMN

# Live BPMN modeler

**Open** it to edit the process with the Zeebe properties panel; ⌘K finds an element, `XML` shows the source. [`<BpmnModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmnmodeler--live-modeler)

<BpmnModeler bpmnFilePath="/newsletter.bpmn" engine="zeebe" height="300px" />

---

###### BPMN

# Edit the model, watch the path

With `pathSimulation`, **Open** it, switch to **Path**, change a condition, and the path follows. [`<BpmnModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmnmodeler--live-modeler)

<BpmnModeler bpmnFilePath="/bike-order.bpmn" engine="zeebe" pathSimulation scenariosFilePath="/bike-order.scenarios.json" :controls="['orderTotal', 'creditworthy']" :ranges="{ orderTotal: { max: 8000, step: 100 } }" height="290px" />

---

###### BPMN

# Dark theme

`theme="dark"` pins a diagram dark, the workspace behind Open too. [`<Bpmn>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/bpmn.md#bpmn--static-viewer)

<div class="grid grid-cols-2 gap-4 p-2 rounded-xl bg-[#1E1F22] text-[#ECEDEE]">
  <Bpmn bpmnFilePath="/newsletter.bpmn" height="270px" theme="dark" />
  <BpmnModeler bpmnFilePath="/newsletter.bpmn" engine="zeebe" tokenSimulation height="270px" theme="dark" />
</div>

---

###### BPMN

# Without a frame

Every interactive tile draws a quiet card of its own; `frame="none"` drops it and fits the tile to the diagram. [Frame and accent](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/interactive.md#frame-and-accent)

<BpmnModeler bpmnFilePath="/newsletter.bpmn" height="280px" frame="none" />

---

###### BPMN

# Save

With `save`, Save in the workspace writes the tile's file into `public/` (in `slidev dev`). This one starts blank, so Save asks where. [Save](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/interactive.md#save)

<BpmnModeler save height="280px" />

---
layout: section
---

###### Decisions

# DMN

A requirement diagram, a decision table, a live simulation, or a modeler for your decisions.

---

###### DMN

# Static requirement diagram

The DRD as a static SVG, sharp in PDF and PNG exports. [`<DmnDrd>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/dmn.md#dmndrd--static-drd-viewer)

<DmnDrd dmnFilePath="/example.dmn" height="300px" fontSize="11px" />

---

###### DMN

# Decision table

Every rule, row by row; **Simulate** bottom-left tries it out. [`<DmnTable>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/dmn.md#dmntable--decision-table)

<DmnTable dmnFilePath="/example.dmn" height="290px" fontSize="10px" />

---

###### DMN

# Live decision simulation

Pick the inputs next to **Stop** and the matching rule lights up; **Open** it to change a rule. [`<DmnSimulate>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/dmn.md#dmnsimulate--live-decision-simulation)

<DmnSimulate dmnFilePath="/example.dmn" height="290px" fontSize="10px" />

---

###### DMN

# Decisions that build on each other

Beverages needs Dish. **Simulate** the diagram: each decision that fires shows its answer. [`<DmnModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/dmn.md#dmnmodeler--live-modeler)

<DmnModeler dmnFilePath="/dinner.dmn" height="290px" />

---

###### DMN

# Live DMN modeler

**Open** it to edit the decisions with the Camunda properties panel. [`<DmnModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/dmn.md#dmnmodeler--live-modeler)

<DmnModeler dmnFilePath="/example.dmn" engine="camunda" height="300px" />

---

###### DMN

# Dark theme: requirement diagrams

With `theme="dark"`, the DRD turns light on dark, and so do the workspace behind Open and its tables. [`<DmnModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/dmn.md#dmnmodeler--live-modeler)

<div class="grid grid-cols-2 gap-4 p-2 rounded-xl bg-[#1E1F22] text-[#ECEDEE]">
  <DmnDrd dmnFilePath="/example.dmn" height="270px" theme="dark" />
  <DmnModeler dmnFilePath="/example.dmn" engine="camunda" height="270px" theme="dark" />
</div>

---

###### DMN

# Dark theme: decision tables

`theme="dark"` on a table: the simulation's inputs and the highlighted rule follow along. [`<DmnSimulate>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/dmn.md#dmnsimulate--live-decision-simulation)

<div class="p-2 rounded-xl bg-[#1E1F22] text-[#ECEDEE]">
  <DmnSimulate dmnFilePath="/example.dmn" height="260px" fontSize="10px" theme="dark" />
</div>

---
layout: section
---

###### Teams

# Team Topologies

A static diagram or a live modeler for your teams and how they interact.

---

###### Team Topologies

# Static Team Topologies diagram

A static SVG, sharp in PDF and PNG exports. [`<TeamTopologies>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/team-topologies.md#teamtopologies--static-viewer)

<TeamTopologies teamTopologiesFilePath="/online-shop.tt" height="300px" />

---

###### Team Topologies

# Live Team Topologies modeler

**Open** it to edit the teams; the preview picks up your changes on Done. [`<TeamTopologiesModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/team-topologies.md#teamtopologiesmodeler--live-modeler)

<TeamTopologiesModeler teamTopologiesFilePath="/online-shop.tt" height="300px" />

---

###### Team Topologies

# Dark theme

With `theme="dark"`, text, lines and grid turn light, and so does the workspace; notation colours stay. [`<TeamTopologies>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/team-topologies.md#teamtopologies--static-viewer)

<div class="grid grid-cols-2 gap-4 p-2 rounded-xl bg-[#1E1F22] text-[#ECEDEE]">
  <TeamTopologies teamTopologiesFilePath="/online-shop.tt" height="270px" theme="dark" />
  <TeamTopologiesModeler teamTopologiesFilePath="/online-shop.tt" height="270px" theme="dark" />
</div>

---
layout: section
---

###### Strategy

# Wardley Maps

A static map, a walk along its value chain, or a live modeler.

---

###### Wardley Maps

# Static Wardley Map

A static SVG from OWM text, sharp in PDF and PNG exports. [`<WardleyMap>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/wardley-maps.md#wardleymap--static-viewer)

<WardleyMap wardleyMapFilePath="/tea-shop.owm" height="300px" />

---

###### Wardley Maps

# Walk through a Wardley Map

Each click reveals one step of the value chain; what it adds is outlined. [`<WardleyMapExplore>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/wardley-maps.md#wardleymapexplore--walk-through-a-map)

<WardleyMapExplore wardleyMapFilePath="/tea-shop.owm" height="300px" start="Cup of Tea" :steps="[
  { from: 'Cup of Tea', reveal: 'dependencies' },
  { from: 'Hot Water', reveal: 'dependencies', chain: true },
  { from: 'Cup of Tea', reveal: 'dependents' },
]" />

---

###### Wardley Maps

# Live Wardley Map modeler

**Open** it to edit the map; the preview picks up your changes on Done. [`<WardleyMapModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/wardley-maps.md#wardleymapmodeler--live-modeler)

<WardleyMapModeler wardleyMapFilePath="/tea-shop.owm" height="300px" />

---

###### Wardley Maps

# Dark theme

With `theme="dark"`, text, lines and grid turn light, and so does the workspace; notation colours stay. [`<WardleyMap>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/wardley-maps.md#wardleymap--static-viewer)

<div class="grid grid-cols-2 gap-4 p-2 rounded-xl bg-[#1E1F22] text-[#ECEDEE]">
  <WardleyMap wardleyMapFilePath="/tea-shop.owm" height="270px" theme="dark" />
  <WardleyMapModeler wardleyMapFilePath="/tea-shop.owm" height="270px" theme="dark" />
</div>

---
layout: section
---

###### Domains

# Event Storming

A static board or a live modeler for the events, commands and policies of your domain.

---

###### Event Storming

# Static Event Storming board

A static SVG, sharp in PDF and PNG exports. [`<EventStorming>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/event-storming.md#eventstorming--static-viewer)

<EventStorming eventStormingFilePath="/order-checkout.storm" height="300px" />

---

###### Event Storming

# Without type captions

With `:typeCaptions="false"` the stickies show only their text; the colour already tells the type. [`<EventStorming>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/event-storming.md#eventstorming--static-viewer)

<EventStorming eventStormingFilePath="/order-checkout.storm" height="300px" :typeCaptions="false" />

---

###### Event Storming

# Live Event Storming modeler

**Open** it to edit the board; the preview picks up your changes on Done. [`<EventStormingModeler>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/event-storming.md#eventstormingmodeler--live-modeler)

<EventStormingModeler eventStormingFilePath="/order-checkout.storm" height="300px" />

---

###### Event Storming

# Dark theme

With `theme="dark"`, text, lines and grid turn light, and so does the workspace; notation colours stay. [`<EventStorming>`](https://github.com/emaarco/slidev-addon-diagram-js/blob/main/docs/event-storming.md#eventstorming--static-viewer)

<div class="grid grid-cols-2 gap-4 p-2 rounded-xl bg-[#1E1F22] text-[#ECEDEE]">
  <EventStorming eventStormingFilePath="/order-checkout.storm" height="270px" theme="dark" />
  <EventStormingModeler eventStormingFilePath="/order-checkout.storm" height="270px" theme="dark" />
</div>

---
layout: section
---

###### Appendix

# Appendix: DMN hit policies

How does a table decide which rule wins when several match? `<DmnSimulate>` implements the full DMN set.

---

###### Hit policy

# UNIQUE

At most one rule may match. The ranges never overlap, so a Spend of 3000 picks exactly one tier.

<DmnSimulate dmnFilePath="/hit-policies/unique.dmn" height="260px" fontSize="10px" />

---

###### Hit policy

# FIRST

Rules overlap and the first match wins. An OrderTotal of 600 matches all three, but only 20 percent fires.

<DmnSimulate dmnFilePath="/hit-policies/first.dmn" height="260px" fontSize="10px" />

---

###### Hit policy

# PRIORITY

The highest-priority output wins. A Score of 550 matches all three, yet Decline wins, not the first row.

<DmnSimulate dmnFilePath="/hit-policies/priority.dmn" height="260px" fontSize="10px" />

---

###### Hit policy

# ANY

Several rules may match, as long as they agree. An Age of 25 matches both, and both say Granted.

<DmnSimulate dmnFilePath="/hit-policies/any.dmn" height="260px" fontSize="10px" />

---

###### Hit policy

# COLLECT

Gather all matching outputs as a list. A Cart of 250 collects every applicable promotion.

<DmnSimulate dmnFilePath="/hit-policies/collect.dmn" height="260px" fontSize="10px" />

---

###### Hit policy

# COLLECT with SUM

An aggregation collapses the matches into one number. A Cart of 250 sums the loyalty points to 35.

<DmnSimulate dmnFilePath="/hit-policies/collect-sum.dmn" height="260px" fontSize="10px" />

---

###### Hit policy

# RULE ORDER

Like COLLECT, but the list keeps the table order. A Temp of 40 returns Heat, then Extreme Heat.

<DmnSimulate dmnFilePath="/hit-policies/rule-order.dmn" height="260px" fontSize="10px" />

---

###### Hit policy

# OUTPUT ORDER

All matches, sorted by output priority. A Temp of 40 flips to Extreme Heat, then Heat.

<DmnSimulate dmnFilePath="/hit-policies/output-order.dmn" height="260px" fontSize="10px" />

---
layout: center
class: text-center
---

<div class="w-36 h-36 mx-auto mb-6 rounded-full overflow-hidden">
  <img src="/marco.png" alt="Marco Schäck" class="w-full h-full object-cover scale-200 origin-[50%_32%]" />
</div>

###### The developer behind it

# Marco Schäck

<p class="max-w-md mx-auto">Open-source engineer building solutions around BPMN, DMN and process automation, as <b>emaarco</b>.</p>

[LinkedIn](https://linkedin.com/in/schaeckm) · [Medium](https://medium.com/@emaarco) · [GitHub](https://github.com/emaarco)
