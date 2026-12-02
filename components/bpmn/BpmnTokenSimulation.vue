<template>
  <DiagramTile
    ref="tileRef"
    class="bpmn-token-simulation"
    :frame="props.frame"
    :theme="theme"
    :style="{ width: props.width, height: containerHeight }"
  >
    <LiveDiagram
      :notation="notation"
      :filePath="props.bpmnFilePath"
      width="100%"
      height="100%"
      @rendered="rememberRenderedSource"
    />

    <ToolbarButton
      v-if="props.fullscreen && renderedSource !== null"
      title="Open in fullscreen"
      label="Expand"
      :position="{ top: TILE_INSET, right: TILE_INSET, zIndex: 10 }"
      @click="openFullscreen"
    >
      <template #icon>
        <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 3 21 3 21 9"/>
          <polyline points="9 21 3 21 3 15"/>
          <line x1="21" y1="3" x2="14" y2="10"/>
          <line x1="3" y1="21" x2="10" y2="14"/>
        </svg>
      </template>
    </ToolbarButton>

    <FullscreenOverlay :open="isFullscreen">
      <div ref="fullscreenContainerRef" class="bpmn-token-simulation-fullscreen"></div>

      <template #toolbar>
        <ToolbarButton title="Close fullscreen" label="Close" @click="closeFullscreen">
          <template #icon>
            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </template>
        </ToolbarButton>
      </template>
    </FullscreenOverlay>
  </DiagramTile>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue'
import '../../src/bpmn/bpmn.css'
import { BpmnTokenSimulationNotation } from '../../src/bpmn/BpmnTokenSimulationNotation'
import type { Engine } from '../../src/bpmn/engines/bpmnEngines'
import { parseMaxScale } from '../../src/bpmn/utils/parseMaxScale'
import { DiagramFileLoader } from '../../src/shared/lib/DiagramFileLoader'
import { EmbeddedViewer } from '../../src/shared/lib/EmbeddedViewer'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import { TILE_INSET, type TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramTile from '../../src/shared/ui/DiagramTile.vue'
import FullscreenOverlay from '../../src/shared/ui/FullscreenOverlay.vue'
import LiveDiagram from '../../src/shared/ui/LiveDiagram.vue'
import ToolbarButton from '../../src/shared/ui/ToolbarButton.vue'

const props = withDefaults(defineProps<{
  bpmnFilePath: string
  width?: string
  height?: string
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
const fullscreenNotation = new BpmnTokenSimulationNotation(simulationOptions)

const renderedSource = ref<string | null>(null)
const isFullscreen = ref(false)
const fullscreenContainerRef = ref<HTMLDivElement | null>(null)
let fullscreenViewer: EmbeddedViewer | null = null
const tileRef = ref<InstanceType<typeof DiagramTile> | null>(null)

function rememberRenderedSource(source: string): void {
  renderedSource.value = source
  void tileRef.value?.shrinkToDrawnDiagram()
}

async function openFullscreen(): Promise<void> {
  if (renderedSource.value === null) return
  isFullscreen.value = true
  await nextTick()
  fullscreenViewer = new EmbeddedViewer(fullscreenNotation)
  await fullscreenViewer.show(fullscreenContainerRef.value!, renderedSource.value)
}

function closeFullscreen(): void {
  fullscreenViewer?.destroy()
  fullscreenViewer = null
  isFullscreen.value = false
}

onUnmounted(closeFullscreen)
</script>

<style scoped>
.bpmn-token-simulation {
  position: relative;
}

.bpmn-token-simulation-fullscreen {
  width: 100%;
  height: 100%;
}
</style>
