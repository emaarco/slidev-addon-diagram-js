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
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/bpmn/bpmn.css'
import { BpmnModelerNotation } from '../../src/bpmn/BpmnModelerNotation'
import { BpmnTokenSimulationNotation } from '../../src/bpmn/BpmnTokenSimulationNotation'
import type { Engine } from '../../src/bpmn/engines/bpmnEngines'
import { parseMaxScale } from '../../src/bpmn/utils/parseMaxScale'
import { DiagramFileLoader } from '../../src/shared/lib/DiagramFileLoader'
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
const scenariosLoader = new DiagramFileLoader('BPMN')

const simulationOptions = {
  maxScale: parseMaxScale(props.maxScale),
  dataSimulation: props.engine && props.scenariosFilePath
    ? { engine: props.engine, loadScenarios: async () => JSON.parse(await scenariosLoader.fetchFile(props.scenariosFilePath!)) }
    : undefined,
}
const theme = new DocumentTheme(() => props.theme).name
const notation = computed(() => new BpmnTokenSimulationNotation({ ...simulationOptions, theme: new DiagramTheme(theme.value) }))
// Open runs the same simulation (with its data) in the modeler: Simulate, and Model to edit the diagram.
const workspaceNotation = computed(() => new BpmnModelerNotation({
  tokenSimulation: true,
  transactionBoundaries: false,
  dataSimulation: simulationOptions.dataSimulation,
  maxScale: simulationOptions.maxScale,
}, new DiagramTheme(theme.value)))
</script>
