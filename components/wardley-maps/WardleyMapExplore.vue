<template>
  <div class="wardley-map-explore dj-scope" :class="{ 'diagram-theme-dark': theme === 'dark' }" :style="{ width: props.width }">
    <LiveDiagram
      :notation="notation"
      :filePath="props.wardleyMapFilePath"
      width="100%"
      :height="props.height"
      @rendered="walkShownViewer"
    />
    <p v-if="walkError" class="wardley-map-explore-error">{{ walkError }}</p>
  </div>
</template>

<script setup lang="ts">
import '../../src/shared/ui/diagramRoles.css'
import { computed, onUnmounted, ref, useId, watch } from 'vue'
import { useSlideContext } from '@slidev/client'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import LiveDiagram from '../../src/shared/ui/LiveDiagram.vue'
import type { ExploreStep } from '../../src/wardley-maps/ExploreStep'
import { WardleyExploreNotation } from '../../src/wardley-maps/WardleyExploreNotation'
import type { WardleyExploreViewer } from '../../src/wardley-maps/WardleyExploreViewer'
import '../../src/wardley-maps/wardleyExplore.css'

const props = withDefaults(defineProps<{
  wardleyMapFilePath: string
  // The component the walk starts from, by name.
  start: string
  // One step per slide click.
  steps?: ExploreStep[]
  width?: string
  height?: string
  theme?: DiagramThemeName
}>(), {
  steps: () => [],
  width: '100%',
  height: '400px',
})

const theme = new DocumentTheme(() => props.theme).name

// The viewer that imported last; it is walked once LiveDiagram reports it rendered.
let shownViewer: WardleyExploreViewer | null = null
let walkedViewer: WardleyExploreViewer | null = null
const notation = computed(() => new WardleyExploreNotation({
  theme: new DiagramTheme(theme.value),
  onShown: (viewer) => { shownViewer = viewer },
}))

const walkError = ref<string | null>(null)

let currentClick = () => 0
if (props.steps.length) {
  const { $clicks, $clicksContext } = useSlideContext()
  const clickKey = `wardley-explore-steps-${useId()}`
  $clicksContext.register(clickKey, { delta: 0, max: props.steps.length })
  onUnmounted(() => $clicksContext.unregister(clickKey))
  currentClick = () => $clicks.value
  watch($clicks, walk)
}

function walkShownViewer(): void {
  walkedViewer = shownViewer
  walk()
}

function walk(): void {
  if (!walkedViewer) return
  try {
    walkedViewer.walk(props.start, props.steps.slice(0, currentClick()))
    walkError.value = null
  } catch (error) {
    walkError.value = error instanceof Error ? error.message : String(error)
  }
}
</script>

<style scoped>
.wardley-map-explore {
  display: flex;
  flex-direction: column;
}

.wardley-map-explore-error {
  margin: 4px 0 0;
  color: #cd1839;
  font-size: 0.8em;
}
</style>
