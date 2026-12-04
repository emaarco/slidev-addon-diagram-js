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
    openMode="model"
    panelMode="simulate"
  >
    <template #workspacePanel>
      <DecisionWorkspacePanel :data="data" :view="data.workspace" />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import '../../src/dmn/dmn.css'
import { DecisionData } from '../../src/dmn/DecisionData'
import { DmnModelerNotation } from '../../src/dmn/DmnModelerNotation'
import type { Engine } from '../../src/dmn/engines/dmnEngines'
import DecisionWorkspacePanel from '../../src/dmn/ui/DecisionWorkspacePanel.vue'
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
// Simulate in the workspace: the decision it has open, over values of its own.
const data = new DecisionData()
const notation = computed(() => new DmnModelerNotation({ engine: props.engine, data }, new DiagramTheme(theme.value)))
</script>

