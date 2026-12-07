<template>
  <DiagramModeler
    class="dmn-table-wrapper dmn-simulate"
    :class="{ 'hide-annotations': !props.showAnnotations, 'hide-drd-button': !props.showDrdButton, 'dmn-theme-dark': theme === 'dark' }"
    :style="{ '--dmn-table-font-size': props.fontSize }"
    :notation="notation"
    :preview="preview"
    :filePath="props.dmnFilePath"
    :width="props.width"
    :height="props.height"
    :theme="theme"
    :frame="props.frame"
    :save="props.save"
    :workspaceClass="{ 'dmn-theme-dark': theme === 'dark' }"
  >
    <!-- Bottom-left, on the tile and in the workspace: Simulate, on from the start, and the library's inputs beside it;
         the result marks the table's rules. -->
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
  // Kept for decks that set it: the workspace window sizes its table itself.
  fullscreenFontSize?: string
  showAnnotations?: boolean
  showDrdButton?: boolean
  theme?: DiagramThemeName
  frame?: TileFrame
  // Save in the workspace writes the tile's file (`slidev dev`) or a copy (Save as). Off, edits stay in memory.
  save?: boolean
}>(), {
  width: '100%',
  height: '340px',
  fontSize: '12px',
  fullscreenFontSize: '12px',
  showAnnotations: false,
  showDrdButton: false,
  save: false,
})

const theme = new DocumentTheme(() => props.theme).name
// The simulation of the tile, on from the start, and of the workspace, which opens in the tile's state with its values.
const simulations = DecisionSimulation.pair(true)
const preview = computed(() => new DecisionTableNotation(simulations.tile, props.decisionId, new DiagramTheme(theme.value)))
// Open shows the same table in the DMN modeler: the dmn-js editor, simulated as it is edited.
const notation = computed(() => new DmnModelerNotation({ simulations, opensTable: true, decisionId: props.decisionId }, new DiagramTheme(theme.value)))
</script>

<style>
/* --- Table styling: overrides of src/dmn/decisionTable.css --- */
.dmn-simulate.dmn-table-wrapper .dmn-decision-table-container .decision-table-name {
  font-size: calc(var(--dmn-table-font-size, 12px) * 1.25) !important;
}

/* dmn-js pins the header labels' margin to fixed px; express it in `em` to keep
   the header row height proportional to the font. */
.dmn-simulate.dmn-table-wrapper .dmn-decision-table-container thead .input-label,
.dmn-simulate.dmn-table-wrapper .dmn-decision-table-container thead .input-expression,
.dmn-simulate.dmn-table-wrapper .dmn-decision-table-container thead .output-label,
.dmn-simulate.dmn-table-wrapper .dmn-decision-table-container thead .output-name {
  font-size: calc(var(--dmn-table-font-size, 12px) * 1) !important;
  margin: 1em 0.4em !important;
}
</style>
