<template>
  <DiagramModeler
    class="dmn-table-wrapper"
    :class="{ 'hide-annotations': !props.showAnnotations, 'hide-drd-button': !props.showDrdButton, 'dmn-theme-dark': theme === 'dark' }"
    :style="{ '--dmn-table-font-size': props.fontSize }"
    :notation="notation"
    :preview="preview"
    :filePath="props.dmnFilePath"
    :width="props.width"
    :height="containerHeight"
    :theme="theme"
    :frame="props.frame"
    :save="props.save"
    :workspaceClass="{ 'dmn-theme-dark': theme === 'dark' }"
  >
    <!-- Bottom-left, on the tile and in the workspace: Simulate and, while it is on, the library's inputs beside it. -->
    <template #data="{ placement }">
      <DecisionSimulationControls :simulation="simulations[placement]" :placement="placement" />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/dmn/dmn.css'
import { DecisionSimulation } from '../../src/dmn/DecisionSimulation'
import { DecisionTableNotation } from '../../src/dmn/DecisionTableNotation'
import { DmnModelerNotation } from '../../src/dmn/DmnModelerNotation'
import DecisionSimulationControls from '../../src/dmn/ui/DecisionSimulationControls.vue'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import type { TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramModeler from '../../src/shared/ui/DiagramModeler.vue'

const props = withDefaults(defineProps<{
  dmnFilePath: string
  width?: string
  height?: string
  decisionId?: string
  fontSize?: string
  showAnnotations?: boolean
  showDrdButton?: boolean
  theme?: DiagramThemeName
  frame?: TileFrame
  save?: boolean
}>(), {
  width: '100%',
  height: 'auto',
  fontSize: '12px',
  showAnnotations: false,
  showDrdButton: false,
  save: false,
})

const containerHeight = computed(() => props.height === 'auto' ? '500px' : props.height)
const theme = new DocumentTheme(() => props.theme).name
// The simulation of the tile, off until Simulate, and of the workspace, which opens in the tile's state.
const simulations = DecisionSimulation.pair()
const preview = computed(() => new DecisionTableNotation(simulations.tile, props.decisionId, new DiagramTheme(theme.value)))
// A decision table is as wide as its tile: `frame="none"` only drops the card. Open shows the same table in the DMN
// modeler.
const notation = computed(() => new DmnModelerNotation({ simulations, opensTable: true, decisionId: props.decisionId }, new DiagramTheme(theme.value)))
</script>
