<template>
  <DiagramTile
    ref="tileRef"
    class="diagram-modeler"
    :frame="props.frame"
    :theme="props.theme"
    :style="{ width: props.width, height: props.height }"
  >
    <div ref="previewRef" class="diagram-modeler-preview">
      <LiveDiagram
        v-if="previewNotation.rendering === 'live'"
        :notation="previewNotation"
        :filePath="props.filePath"
        :source="previewSource"
        width="100%"
        height="100%"
        :bottomInset="pillHeight"
        @rendered="rememberRenderedSource"
      />
      <StaticDiagram
        v-else
        :notation="previewNotation"
        :filePath="props.filePath"
        :source="previewSource"
        width="100%"
        height="100%"
        @rendered="rememberRenderedSource"
      />

      <!-- One way in, top-right or in the head row the preview draws (a decision table's). With `save`, a dot after Open
           while the tile holds edits that are not in its file. -->
      <ToolbarButton
        v-if="props.openable && renderedSource !== null"
        :title="isUnsaved ? 'Open. The tile has unsaved changes.' : 'Open'"
        :label="isUnsaved ? 'Open · unsaved' : 'Open'"
        :position="{ top: openPlace?.top ?? TILE_INSET, right: openPlace?.right ?? TILE_INSET, zIndex: 10 }"
        @click="openWorkspace"
      >
        <template #icon>
          <WorkspaceIcon class="diagram-modeler-open-icon" name="maximize-2" :size="10" />
        </template>
        <template v-if="isUnsaved" #after>
          <span class="diagram-modeler-unsaved-dot" aria-label="unsaved changes"></span>
        </template>
      </ToolbarButton>

      <!-- The tile's bottom-left row (a Simulate button, the data pill), a layer over the whole preview, so an island can
           also place a panel against the view; the workspace shows the same slot in the bottom-left row of its canvas. -->
      <div v-if="$slots.data" class="diagram-modeler-bottom-left">
        <slot name="data" placement="tile" :mode="props.openMode ?? 'model'" />
      </div>
    </div>

    <DiagramWorkspace
      :open="isWorkspaceOpen"
      :notation="props.notation"
      :source="workspaceSource"
      :file="file"
      :save="props.save"
      :theme="props.theme"
      :windowClass="props.workspaceClass"
      :modelerStyles="props.modelerStyles"
      :propertiesPanelOpen="props.propertiesPanelOpen"
      :openMode="props.openMode"
      @done="closeWorkspace"
    >
      <template v-if="$slots.data" #data="{ mode }">
        <slot name="data" placement="workspace" :mode="mode" />
      </template>
    </DiagramWorkspace>
  </DiagramTile>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { DiagramFile } from '../lib/DiagramFile'
import type { DiagramThemeName } from '../lib/DiagramTheme'
import type { ModelerNotation, PreviewNotation, WorkspaceMode } from '../lib/notation'
import { OpenButtonAnchor, type OpenButtonPlace } from '../lib/OpenButtonAnchor'
import { PillRoom } from '../lib/PillRoom'
import { TILE_INSET, type TileFrame } from '../lib/TileFrame'
import DiagramTile from './DiagramTile.vue'
import LiveDiagram from './LiveDiagram.vue'
import StaticDiagram from './StaticDiagram.vue'
import ToolbarButton from './ToolbarButton.vue'
import DiagramWorkspace from './workspace/DiagramWorkspace.vue'
import WorkspaceIcon from './workspace/WorkspaceIcon.vue'

const props = withDefaults(defineProps<{
  // The workspace's notation; it also renders the tile unless `preview` is given.
  notation: ModelerNotation
  preview?: PreviewNotation
  filePath?: string
  width: string
  height: string
  modelerStyles?: string
  propertiesPanelOpen?: boolean
  theme?: DiagramThemeName
  frame?: TileFrame
  // Opt-in: Save in the workspace writes the tile's file (`slidev dev`) or a copy (Save as). Off, edits stay in memory.
  save?: boolean
  // The tile offers Open.
  openable?: boolean
  // Classes for the workspace window, e.g. a notation's own dark theme.
  workspaceClass?: string | Record<string, boolean>
  // The mode Open starts the workspace in (the slide's: Path, Simulate), when the session offers it.
  openMode?: WorkspaceMode
}>(), {
  openable: true,
})

// Every source the tile has rendered: the file, then each edit handed back on Done.
const emit = defineEmits<{ rendered: [source: string] }>()

const previewNotation = computed(() => props.preview ?? (props.notation as ModelerNotation & PreviewNotation))
const previewSource = ref<string | undefined>(props.filePath ? undefined : props.notation.blankSource)
const renderedSource = ref<string | null>(null)
const workspaceSource = ref('')
const isWorkspaceOpen = ref(false)
const tileRef = ref<InstanceType<typeof DiagramTile> | null>(null)
const previewRef = ref<HTMLDivElement | null>(null)
// Open's place in the head row the preview announces; null: the top-right corner.
const openPlace = ref<OpenButtonPlace | null>(null)
const file = new DiagramFile(props.filePath, props.notation.fileExtension)
// The islands of the tile's bottom-left row measure the room they take at the bottom; the live preview fits the diagram
// (a decision table) above it.
const pillRoom = new PillRoom()
provide(PillRoom.key, pillRoom)
const pillHeight = pillRoom.height

// With `save`, the tile holds edits that are not in its file; leaving the page then asks first (the browser's prompt).
const isUnsaved = computed(() => !!props.save && file.hasUnsavedEdits.value)
// An open workspace may hold edits it has not handed back yet: only Done tells.
const mayLoseEdits = computed(() => isUnsaved.value || (!!props.save && isWorkspaceOpen.value))

watch(mayLoseEdits, (unsaved) => {
  if (unsaved) window.addEventListener('beforeunload', askBeforeLeaving)
  else window.removeEventListener('beforeunload', askBeforeLeaving)
})

function askBeforeLeaving(event: BeforeUnloadEvent): void {
  event.preventDefault()
}

onMounted(() => {
  if (props.save) void file.detectDeck()
  previewRef.value?.addEventListener(OpenButtonAnchor.event, placeOpenButton)
})

function placeOpenButton(event: Event): void {
  const row = OpenButtonAnchor.rowOf(event)
  openPlace.value = row && previewRef.value ? OpenButtonAnchor.placeIn(previewRef.value, row) : null
}

function rememberRenderedSource(source: string): void {
  // The first render is what the tile started from: the file's text (the base of Save's conflict check) or the blank.
  file.loaded(source)
  renderedSource.value = source
  emit('rendered', source)
  void tileRef.value?.shrinkToDrawnDiagram(pillHeight.value)
}

watch(previewSource, () => tileRef.value?.resetToFullWidth())
// A pill that appears or changes its height refits the diagram; with `frame="none"` the tile then shrinks to it again.
watch(pillHeight, height => tileRef.value?.shrinkToDrawnDiagram(height))

function openWorkspace(): void {
  if (renderedSource.value === null) return
  workspaceSource.value = renderedSource.value
  isWorkspaceOpen.value = true
}

// Done brings the edits back to the slide: the tile renders the edited source. Done never saves. The focus is left
// to the page: Slidev ignores its shortcuts while a button has it.
function closeWorkspace(editedSource: string | null): void {
  isWorkspaceOpen.value = false
  file.closed(editedSource ?? workspaceSource.value)
  if (editedSource !== null) previewSource.value = editedSource
}

onUnmounted(() => window.removeEventListener('beforeunload', askBeforeLeaving))
</script>

<style scoped>
.diagram-modeler-preview {
  position: relative;
  height: 100%;
}

/* The layer leaves the diagram under it clickable: each island takes pointer events back for itself. */
.diagram-modeler-bottom-left {
  position: absolute;
  inset: 0;
  z-index: 6;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  gap: 6px;
  padding: var(--diagram-js-tile-inset, 8px);
  pointer-events: none;
}

.diagram-modeler-open-icon {
  color: var(--dj-accent);
}

.diagram-modeler-unsaved-dot {
  flex: none;
  width: 5px;
  height: 5px;
  margin-left: 3px;
  border-radius: 50%;
  background: var(--dj-text-muted);
}
</style>
