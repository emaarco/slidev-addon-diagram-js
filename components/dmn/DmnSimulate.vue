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
    @rendered="simulateOnTile"
  >
    <!-- On the tile the inputs sit in a value row under the table's header, a required decision's own inputs in the
         data pill; in the workspace, while Simulate runs, every input sits in the pill (the table there is the editor). -->
    <template #data="{ placement, mode }">
      <template v-if="placement === 'tile'">
        <DecisionValueRow :data="data" :view="data.tile" :root="tileElement" :renderCount="renderCount" />
        <DecisionDataPill :data="data" :view="data.tile" besideValueRow placement="tile" />
      </template>
      <DecisionDataPill v-else-if="mode === 'simulate'" :data="data" :view="data.workspace" placement="workspace" />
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
import DecisionDataPill from '../../src/dmn/ui/DecisionDataPill.vue'
import DecisionValueRow from '../../src/dmn/ui/DecisionValueRow.vue'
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
const tileElement = computed(() => tileRef.value?.$el ?? null)
// Counts the renders of the tile's table: the value row is added to every newly rendered table.
const renderCount = ref(0)
const preview = computed(() => new DecisionTableNotation(props.decisionId, new DiagramTheme(theme.value)))
// Open starts the workspace in Simulate on the same table: the dmn-js editor, evaluated on every edit.
const notation = computed(() => new DmnModelerNotation({ data, opensTable: true, decisionId: props.decisionId }, new DiagramTheme(theme.value)))

watch(data.tile.result, highlightTile, { flush: 'post' })

// Every rendered table (the file, a theme switch, an edit handed back on Done) is simulated anew and marked again.
function simulateOnTile(source: string): void {
  data.tile.open(source, props.decisionId)
  renderCount.value++
  highlightTile()
}

// The result is the table: the reported rules, and those that matched but the hit policy dropped.
function highlightTile(): void {
  const root = tileRef.value?.$el
  if (!root) return
  const highlighter = new RuleHighlighter(root)
  const result = data.tile.result.value
  if (result) highlighter.highlight(result.reportedRuleIndices, result.matchedRuleIndices)
  else highlighter.clear()
}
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
