<template>
  <DiagramTile :frame="props.frame" :theme="theme" :style="{ width: props.width, height: containerHeight }">
    <!-- A decision table is as wide as its tile: `frame="none"` only drops the card. -->
    <LiveDiagram
      class="dmn-table-wrapper"
      :class="{ 'hide-annotations': !props.showAnnotations, 'hide-drd-button': !props.showDrdButton, 'dmn-theme-dark': theme === 'dark' }"
      :style="{ '--dmn-table-font-size': props.fontSize }"
      :notation="notation"
      :filePath="props.dmnFilePath"
      width="100%"
      height="100%"
    />
  </DiagramTile>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/dmn/dmn.css'
import { DecisionTableNotation } from '../../src/dmn/DecisionTableNotation'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import type { TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramTile from '../../src/shared/ui/DiagramTile.vue'
import LiveDiagram from '../../src/shared/ui/LiveDiagram.vue'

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
}>(), {
  width: '100%',
  height: 'auto',
  fontSize: '12px',
  showAnnotations: false,
  showDrdButton: false,
})

const containerHeight = computed(() => props.height === 'auto' ? '500px' : props.height)
const theme = new DocumentTheme(() => props.theme).name
const notation = computed(() => new DecisionTableNotation(props.decisionId, new DiagramTheme(theme.value)))
</script>
