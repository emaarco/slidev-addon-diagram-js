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
    openMode="model"
  >
    <!-- Simulate in the workspace: the open decision's inputs in the data pill, or the decisions to pick on a DRD. -->
    <template #data="{ placement, mode }">
      <DecisionDataPill v-if="placement === 'workspace' && mode === 'simulate'" :data="data" :view="data.workspace" placement="workspace" />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/dmn/dmn.css'
import { DecisionData } from '../../src/dmn/DecisionData'
import { DecisionTableNotation } from '../../src/dmn/DecisionTableNotation'
import { DmnModelerNotation } from '../../src/dmn/DmnModelerNotation'
import DecisionDataPill from '../../src/dmn/ui/DecisionDataPill.vue'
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
const preview = computed(() => new DecisionTableNotation(props.decisionId, new DiagramTheme(theme.value)))
// Simulate in the workspace, over values of its own.
const data = new DecisionData()
// A decision table is as wide as its tile: `frame="none"` only drops the card. Open shows the same table in the DMN
// modeler, with Simulate next to Model.
const notation = computed(() => new DmnModelerNotation({ data, opensTable: true, decisionId: props.decisionId }, new DiagramTheme(theme.value)))
</script>
