<template>
  <DiagramModeler
    :notation="notation"
    :filePath="props.dmnFilePath"
    :width="props.width"
    :height="props.height"
    :propertiesPanelOpen="props.propertiesPanelOpen"
    :theme="theme"
    :frame="props.frame"
    :save="props.save"
    :class="{ 'dmn-theme-dark': theme === 'dark' }"
    :workspaceClass="{ 'dmn-theme-dark': theme === 'dark' }"
  >
    <!-- Bottom-left, on the tile's DRD and in the workspace: Simulate and, while it is on, the inputs of the DRD's input
         data (or of the open table); the decisions that fired show their result. -->
    <template #data="{ placement }">
      <DecisionSimulationControls :simulation="simulations[placement]" :placement="placement" />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/dmn/dmn.css'
import { DecisionSimulation } from '../../src/dmn/DecisionSimulation'
import { DmnModelerNotation } from '../../src/dmn/DmnModelerNotation'
import type { Engine } from '../../src/dmn/engines/dmnEngines'
import DecisionSimulationControls from '../../src/dmn/ui/DecisionSimulationControls.vue'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import type { TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramModeler from '../../src/shared/ui/DiagramModeler.vue'

const props = withDefaults(defineProps<{
  dmnFilePath?: string
  width?: string
  height?: string
  engine?: Engine
  propertiesPanelOpen?: boolean
  theme?: DiagramThemeName
  frame?: TileFrame
  save?: boolean
}>(), {
  width: '100%',
  height: '500px',
  save: false,
  propertiesPanelOpen: false,
})

const theme = new DocumentTheme(() => props.theme).name
// The simulation of the tile's DRD, off until Simulate, and of the workspace, which opens in the tile's state.
const simulations = DecisionSimulation.pair()
const notation = computed(() => new DmnModelerNotation({ engine: props.engine, simulations }, new DiagramTheme(theme.value)))
</script>

