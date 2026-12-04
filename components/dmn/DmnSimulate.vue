<template>
  <DiagramModeler
    ref="tileRef"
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
    openMode="simulate"
    panelMode="simulate"
    @rendered="simulateOnTile"
  >
    <!-- The tile's form above its table, as before Open existed: a run shows its result until an input changes. -->
    <template #top>
      <p v-if="data.tile.error.value" class="text-red-500">{{ data.tile.error.value }}</p>
      <DecisionInputs v-if="data.tile.simulation.value" :data="data" :simulation="data.tile.simulation.value" @submit="runOnTile">
        <button type="submit" class="sim-run" title="Run the simulation (an empty input counts as no value)">Simulate</button>
        <button type="button" class="sim-reset" @click="data.reset()">Reset</button>
      </DecisionInputs>
    </template>
    <template #panel="{ inWorkspace }">
      <template v-if="!inWorkspace && tileRun">
        <DecisionResult v-if="'result' in tileRun" :result="tileRun.result" />
        <p v-else class="text-red-500">{{ tileRun.error }}</p>
      </template>
    </template>
    <template #workspacePanel>
      <DecisionWorkspacePanel :data="data" :view="data.workspace" />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import '../../src/dmn/dmn.css'
import { DecisionData } from '../../src/dmn/DecisionData'
import { DecisionTableNotation } from '../../src/dmn/DecisionTableNotation'
import { DmnModelerNotation } from '../../src/dmn/DmnModelerNotation'
import { RuleHighlighter } from '../../src/dmn/RuleHighlighter'
import DecisionInputs from '../../src/dmn/ui/DecisionInputs.vue'
import DecisionResult from '../../src/dmn/ui/DecisionResult.vue'
import DecisionWorkspacePanel from '../../src/dmn/ui/DecisionWorkspacePanel.vue'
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
// The input values, shared by the tile's table and the workspace's.
const data = new DecisionData()
const tileRef = ref<{ $el: HTMLElement } | null>(null)
const preview = computed(() => new DecisionTableNotation(props.decisionId, new DiagramTheme(theme.value)))
// Open starts the workspace in Simulate on the same table: the dmn-js editor, evaluated on every edit.
const notation = computed(() => new DmnModelerNotation({ data, opensTable: true, decisionId: props.decisionId }, new DiagramTheme(theme.value)))

// Set by Simulate on the tile, cleared by any change of the values: the tile shows its run only in between.
const hasRunOnTile = ref(false)
const tileRun = computed(() => (hasRunOnTile.value ? data.tile.run.value : null))

watch(data.values, () => { hasRunOnTile.value = false })
watch(tileRun, highlightTile, { flush: 'post' })

function runOnTile(): void {
  hasRunOnTile.value = true
}

// Every rendered table (the file, a theme switch, an edit handed back on Done) is simulated anew and marked again.
function simulateOnTile(source: string): void {
  data.tile.open(source, props.decisionId)
  highlightTile()
}

function highlightTile(): void {
  const root = tileRef.value?.$el
  if (!root) return
  const highlighter = new RuleHighlighter(root)
  const run = tileRun.value
  if (run && 'result' in run) highlighter.highlight(run.result.reportedRuleIndices, run.result.matchedRuleIndices)
  else highlighter.clear()
}
</script>

<style>
/* The form sits above the table, inside the tile's card. */
.dmn-simulate .sim-inputs {
  padding: var(--diagram-js-tile-inset, 8px);
}

.dmn-simulate .sim-result {
  margin: 5px;
}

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
