<template>
  <DiagramTile
    ref="tileRef"
    class="diagram-modeler"
    :frame="props.frame"
    :theme="props.theme"
    :style="{ width: props.width, height: $slots.panel ? undefined : props.height }"
  >
    <!-- Above the preview, on the tile only: e.g. a form the tile's own controls sit in. -->
    <slot name="top" />
    <!-- With a panel the height is the preview's, and the panel adds its own below. -->
    <div class="diagram-modeler-preview" :style="{ height: $slots.panel ? props.height : '100%' }">
      <LiveDiagram
        v-if="previewNotation.rendering === 'live'"
        :notation="previewNotation"
        :filePath="props.filePath"
        :source="previewSource"
        width="100%"
        height="100%"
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

      <!-- One way in. With `save`, a dot after Open while the tile holds edits that are not in its file. -->
      <ToolbarButton
        v-if="props.openable && renderedSource !== null"
        :title="isUnsaved ? 'Open. The tile has unsaved changes.' : 'Open'"
        :label="isUnsaved ? 'Open · unsaved' : 'Open'"
        :position="{ top: TILE_INSET, right: TILE_INSET, zIndex: 10 }"
        @click="openWorkspace"
      >
        <template #icon>
          <WorkspaceIcon class="diagram-modeler-open-icon" name="maximize-2" :size="11" />
        </template>
        <template v-if="isUnsaved" #after>
          <span class="diagram-modeler-unsaved-dot" aria-label="unsaved changes"></span>
        </template>
      </ToolbarButton>

      <!-- The data pill inside the tile, bottom-left; the workspace shows the same slot bottom-left on its canvas. -->
      <slot name="data" placement="tile" :mode="props.openMode ?? 'model'" />
    </div>

    <!-- A strip below the preview, e.g. simulation controls. It moves into the workspace while that is open. -->
    <Teleport v-if="$slots.panel" defer :to="panelHost" :disabled="!isWorkspaceOpen || !panelHost">
      <slot name="panel" :inWorkspace="isWorkspaceOpen" />
    </Teleport>

    <DiagramWorkspace
      ref="workspaceRef"
      :open="isWorkspaceOpen"
      :notation="props.notation"
      :source="workspaceSource"
      :file="file"
      :save="props.save"
      :theme="props.theme"
      :windowClass="props.workspaceClass"
      :modelerStyles="props.modelerStyles"
      :propertiesPanelOpen="props.propertiesPanelOpen"
      :hasPanel="!!$slots.panel || !!$slots.workspacePanel"
      :openMode="props.openMode"
      :panelMode="props.panelMode"
      @done="closeWorkspace"
    >
      <!-- The window's own panel: controls that exist only there (a decision's inputs in Simulate). -->
      <template v-if="$slots.workspacePanel" #panel>
        <slot name="workspacePanel" />
      </template>
      <template v-if="$slots.data" #data="{ mode }">
        <slot name="data" placement="workspace" :mode="mode" />
      </template>
    </DiagramWorkspace>
  </DiagramTile>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { DiagramFile } from '../lib/DiagramFile'
import type { DiagramThemeName } from '../lib/DiagramTheme'
import type { ModelerNotation, PreviewNotation, WorkspaceMode } from '../lib/notation'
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
  // The mode the panel and workspacePanel slots belong to: the workspace shows them only while that mode runs.
  panelMode?: WorkspaceMode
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
const workspaceRef = ref<InstanceType<typeof DiagramWorkspace> | null>(null)
const panelHost = computed(() => workspaceRef.value?.panelHost ?? null)
const file = new DiagramFile(props.filePath, props.notation.fileExtension)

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
})

function rememberRenderedSource(source: string): void {
  // The first render is what the tile started from: the file's text (the base of Save's conflict check) or the blank.
  file.loaded(source)
  renderedSource.value = source
  emit('rendered', source)
  void tileRef.value?.shrinkToDrawnDiagram()
}

watch(previewSource, () => tileRef.value?.resetToFullWidth())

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

/* bpmn.io watermark of a live preview; shrink so it stays subordinate in small tiles. */
.diagram-modeler :deep(.bjs-powered-by) {
  transform: scale(0.7);
  transform-origin: bottom right;
}
</style>
