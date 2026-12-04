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
    openMode="simulate"
  >
    <!-- With data: the data pill inside the tile, and in the workspace while Simulate runs; ▶ starts with it. -->
    <template v-if="data" #data="{ placement, mode }">
      <BpmnDataPill v-if="placement === 'tile' || mode === 'simulate'" :data="data" :placement="placement" />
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
import BpmnDataPill from '../../src/bpmn/ui/BpmnDataPill.vue'
import { parseMaxScale } from '../../src/bpmn/utils/parseMaxScale'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import type { TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramModeler from '../../src/shared/ui/DiagramModeler.vue'

const props = withDefaults(defineProps<{
  bpmnFilePath: string
  width?: string
  height?: string
  // Offers Open: the workspace window in Simulate, with Model next to it.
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

const theme = new DocumentTheme(() => props.theme).name
const notation = computed(() => new BpmnTokenSimulationNotation({ maxScale, dataSimulation, theme: new DiagramTheme(theme.value) }))
// Open runs the same simulation (with its data) in the modeler: Simulate, and Model to edit the diagram.
const workspaceNotation = computed(() => new BpmnModelerNotation({
  tokenSimulation: true,
  transactionBoundaries: false,
  dataSimulation,
  maxScale,
}, new DiagramTheme(theme.value)))
</script>
