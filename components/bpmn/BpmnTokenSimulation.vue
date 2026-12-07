<template>
  <DiagramModeler
    class="bpmn-token-simulation"
    :notation="workspaceNotation"
    :preview="notation"
    :filePath="props.bpmnFilePath"
    :width="props.width"
    :height="containerHeight"
    :theme="theme"
    :frame="props.frame"
    :save="props.save"
    :openable="props.fullscreen"
  >
    <!-- Bottom-left, on the tile and in the workspace: Simulate with its controls, and with data the data pill, whose
         scenario and values ▶ starts with. -->
    <template #data="{ placement }">
      <TokenSimulationControls :simulation="simulations[placement]" :placement="placement" />
      <BpmnDataPill v-if="data" :data="data" :placement="placement" />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/bpmn/bpmn.css'
import { BpmnModelerNotation } from '../../src/bpmn/BpmnModelerNotation'
import { BpmnScenarioData } from '../../src/bpmn/BpmnScenarioData'
import { BpmnTokenSimulationNotation } from '../../src/bpmn/BpmnTokenSimulationNotation'
import type { Engine } from '../../src/bpmn/engines/bpmnEngines'
import { TokenSimulation } from '../../src/bpmn/TokenSimulation'
import BpmnDataPill from '../../src/bpmn/ui/BpmnDataPill.vue'
import TokenSimulationControls from '../../src/bpmn/ui/TokenSimulationControls.vue'
import { parseMaxScale } from '../../src/bpmn/utils/parseMaxScale'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import type { TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramModeler from '../../src/shared/ui/DiagramModeler.vue'

const props = withDefaults(defineProps<{
  bpmnFilePath: string
  width?: string
  height?: string
  // Offers Open: the workspace window with the simulation switched on; Stop there edits the process.
  fullscreen?: boolean
  maxScale?: number
  engine?: Engine
  scenariosFilePath?: string
  theme?: DiagramThemeName
  frame?: TileFrame
  // Save in the workspace writes the tile's file (`slidev dev`) or a copy (Save as). Off, edits stay in memory.
  save?: boolean
}>(), {
  width: '100%',
  height: 'auto',
  fullscreen: true,
  save: false,
})

const containerHeight = props.height === 'auto' ? '500px' : props.height
const maxScale = parseMaxScale(props.maxScale)

// With an engine and scenarios the run decides the gateways from the data: one state for the tile and the workspace.
const data = props.engine && props.scenariosFilePath
  ? new BpmnScenarioData(() => ({ scenariosFilePath: props.scenariosFilePath, controls: 'auto' }))
  : null
const dataSimulation = data ? { engine: props.engine!, data } : undefined
// The controls of the tile and of the workspace, each over its own diagram's simulation.
const simulations = { tile: new TokenSimulation(), workspace: new TokenSimulation() }

const theme = new DocumentTheme(() => props.theme).name
const notation = computed(() => new BpmnTokenSimulationNotation({ maxScale, dataSimulation, theme: new DiagramTheme(theme.value), simulation: simulations.tile }))
// Open runs the same simulation (with its data) in the modeler, switched on; Stop leaves the diagram to edit.
const workspaceNotation = computed(() => new BpmnModelerNotation({
  tokenSimulation: true,
  transactionBoundaries: false,
  dataSimulation,
  simulations,
  simulateOnOpen: true,
  maxScale,
}, new DiagramTheme(theme.value)))
</script>
