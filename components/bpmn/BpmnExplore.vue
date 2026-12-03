<template>
  <DiagramTile
    ref="tileRef"
    class="bpmn-explore"
    :frame="props.frame"
    :theme="theme"
    :style="{ width: props.width }"
  >
    <LiveDiagram
      :notation="notation"
      :filePath="props.bpmnFilePath"
      width="100%"
      :height="props.height"
      @rendered="exploreShownViewer"
    />
    <p v-if="props.steps.length" class="bpmn-explore-caption">{{ caption }}</p>
    <p v-if="focusError" class="bpmn-explore-error">{{ focusError }}</p>
  </DiagramTile>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, useId, watch } from 'vue'
import { useSlideContext } from '@slidev/client'
import '../../src/bpmn/bpmn.css'
import { BpmnExploreNotation } from '../../src/bpmn/BpmnExploreNotation'
import type { BpmnExploreViewer } from '../../src/bpmn/BpmnExploreViewer'
import type { ExploreStep } from '../../src/bpmn/ExploreStep'
import { parseMaxScale } from '../../src/bpmn/utils/parseMaxScale'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import type { TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramTile from '../../src/shared/ui/DiagramTile.vue'
import LiveDiagram from '../../src/shared/ui/LiveDiagram.vue'

const props = withDefaults(defineProps<{
  bpmnFilePath: string
  // One shot per slide click.
  steps?: ExploreStep[]
  // How long the camera takes from one shot to the next, in milliseconds.
  transition?: number
  width?: string
  height?: string
  maxScale?: number
  theme?: DiagramThemeName
  frame?: TileFrame
}>(), {
  steps: () => [],
  transition: 600,
  width: '100%',
  height: '400px',
})

const theme = new DocumentTheme(() => props.theme).name

// The viewer that imported last; it is explored once LiveDiagram reports it rendered.
let shownViewer: BpmnExploreViewer | null = null
let exploredViewer: BpmnExploreViewer | null = null
const notation = computed(() => new BpmnExploreNotation({
  maxScale: parseMaxScale(props.maxScale),
  theme: new DiagramTheme(theme.value),
  onShown: (viewer) => { shownViewer = viewer },
}))

const caption = ref<string | null>(null)
const focusError = ref<string | null>(null)
const tileRef = ref<InstanceType<typeof DiagramTile> | null>(null)

// Slidev needs the number of clicks when the slide mounts, before the process has loaded: steps name the shots.
const slide = props.steps.length ? useSlideContext() : null
if (slide) {
  const clickKey = `bpmn-explore-shots-${useId()}`
  slide.$clicksContext.register(clickKey, { delta: 0, max: props.steps.length })
  onUnmounted(() => slide.$clicksContext.unregister(clickKey))
  watch(slide.$clicks, () => focusCurrentShot(cameraDurationMs.value))
}

// The camera only moves on the slide that is presented; the overview, the export and reduced motion jump to the shot.
const prefersReducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const cameraDurationMs = computed(() => {
  if (!slide) return 0
  const presented = ['slide', 'presenter'].includes(slide.$renderContext?.value) && !slide.$nav.value.isPrintMode
  return presented && !prefersReducedMotion ? props.transition : 0
})

// The tile shrinks to the whole process, before the camera moves to the shot of the current click.
async function exploreShownViewer(): Promise<void> {
  exploredViewer = shownViewer
  await tileRef.value?.shrinkToDrawnDiagram()
  focusCurrentShot(0)
}

function focusCurrentShot(durationMs: number): void {
  if (!exploredViewer) return
  // A slide may have more clicks than steps; the last step stays.
  const shotIndex = Math.min(slide?.$clicks.value ?? 0, props.steps.length) - 1
  try {
    caption.value = exploredViewer.focus(shotIndex >= 0 ? props.steps[shotIndex] : 'all', durationMs)
    focusError.value = null
  } catch (error) {
    focusError.value = error instanceof Error ? error.message : String(error)
  }
}
</script>

<style scoped>
.bpmn-explore {
  display: flex;
  flex-direction: column;
}

.bpmn-explore-caption {
  min-height: 1.5em;
  margin: 4px 0 0;
  text-align: center;
  font-size: 0.9em;
}

.bpmn-explore-error {
  margin: 4px 0 0;
  color: #cd1839;
  font-size: 0.8em;
}

/* bpmn.io watermark; shrink so it stays subordinate, as in the modeler preview. */
.bpmn-explore :deep(.bjs-powered-by) {
  transform: scale(0.6);
  transform-origin: bottom right;
}
</style>
