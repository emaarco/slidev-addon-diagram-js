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
    :openable="props.fullscreen"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/bpmn/bpmn.css'
import { BpmnTokenSimulationNotation } from '../../src/bpmn/BpmnTokenSimulationNotation'
import { BpmnTokenSimulationWorkspaceNotation } from '../../src/bpmn/BpmnTokenSimulationWorkspaceNotation'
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
  // Offers Open: the simulation in the workspace window.
  fullscreen?: boolean
  maxScale?: number
  engine?: Engine
  scenariosFilePath?: string
  theme?: DiagramThemeName
  frame?: TileFrame
}>(), {
  width: '100%',
  height: 'auto',
  fullscreen: true,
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
// Open shows the same simulation in the workspace window, read-only.
const workspaceNotation = computed(() => new BpmnTokenSimulationWorkspaceNotation(notation.value))
</script>
