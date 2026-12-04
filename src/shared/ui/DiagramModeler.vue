<template>
  <DiagramTile
    ref="tileRef"
    class="diagram-modeler"
    :frame="props.frame"
    :theme="props.theme"
    :style="{ width: props.width, height: $slots.panel ? undefined : props.height }"
  >
    <!-- With a panel the height is the preview's, and the panel adds its own below. -->
    <div class="diagram-modeler-preview" :style="{ height: $slots.panel ? props.height : '100%' }">
      <LiveDiagram
        v-if="props.notation.rendering === 'live'"
        :notation="props.notation"
        :filePath="props.filePath"
        :source="previewSource"
        width="100%"
        height="100%"
        @rendered="rememberRenderedSource"
      />
      <StaticDiagram
        v-else
        :notation="props.notation"
        :filePath="props.filePath"
        :source="previewSource"
        width="100%"
        height="100%"
        @rendered="rememberRenderedSource"
      />

      <ToolbarButton
        v-if="renderedSource !== null"
        :title="hasUnsavedEdits ? 'Open modeler. The tile has unsaved changes.' : 'Open modeler'"
        :label="hasUnsavedEdits ? 'Edit · unsaved' : 'Edit'"
        :position="{ top: TILE_INSET, right: TILE_INSET, zIndex: 10 }"
        @click="openFullscreen"
      >
        <template #icon>
          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </template>
      </ToolbarButton>
    </div>

    <!-- A strip below the preview, e.g. simulation controls. It moves into the fullscreen modeler while that is open. -->
    <Teleport v-if="$slots.panel" defer :to="panelHostRef" :disabled="!isFullscreen || !panelHostRef">
      <slot name="panel" :inFullscreen="isFullscreen" />
    </Teleport>

    <FullscreenOverlay :open="isFullscreen" :theme="props.theme">
      <div ref="modelerCanvasRef" class="diagram-modeler-canvas"></div>
      <div v-if="$slots.panel" ref="panelHostRef" class="diagram-modeler-panel-host"></div>
      <SaveNotice
        v-if="saveNotice"
        class="diagram-modeler-save-notice"
        :notice="saveNotice"
        @action="actOnSaveNotice"
        @dismiss="saving?.dismiss()"
      />

      <template #toolbar>
        <ToolbarButton title="Close modeler" label="Close" @click="closeFullscreen">
          <template #icon>
            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </template>
        </ToolbarButton>
        <template v-if="saving">
          <ToolbarButton
            v-if="saveTarget"
            :title="`Save to ${saveTarget.label} (⌘S)`"
            :label="isWriting ? 'Saving…' : 'Save'"
            @click="saveFromModeler"
          >
            <template #icon>
              <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>
                <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/>
                <path d="M7 3v4a1 1 0 0 0 1 1h7"/>
              </svg>
            </template>
          </ToolbarButton>
          <ToolbarButton title="Save a copy as a new file (⇧⌘S)" label="Save as…" @click="saveAsFromModeler">
            <template #icon>
              <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 15V3"/>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <path d="m7 10 5 5 5-5"/>
              </svg>
            </template>
          </ToolbarButton>
        </template>
        <ToolbarButton
          v-if="props.notation.hasPropertiesPanel"
          :title="isPanelOpen ? 'Hide properties panel' : 'Show properties panel'"
          :label="isPanelOpen ? 'Hide panel' : 'Show panel'"
          @click="togglePanel"
        >
          <template #icon>
            <svg v-if="isPanelOpen" xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
            <svg v-else xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </template>
        </ToolbarButton>
      </template>

      <template #aside>
        <div
          v-if="props.notation.hasPropertiesPanel"
          v-show="isPanelOpen"
          ref="propertiesPanelRef"
          class="diagram-modeler-properties-panel"
        ></div>
      </template>
    </FullscreenOverlay>
  </DiagramTile>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { DiagramFile } from '../lib/DiagramFile'
import { DiagramSaving, type SaveNoticeAction } from '../lib/DiagramSaving'
import type { DiagramThemeName } from '../lib/DiagramTheme'
import type { ModelerNotation, ModelerSession, PreviewNotation } from '../lib/notation'
import { PageStylesheet } from '../lib/PageStylesheet'
import { TILE_INSET, type TileFrame } from '../lib/TileFrame'
import DiagramTile from './DiagramTile.vue'
import FullscreenOverlay from './FullscreenOverlay.vue'
import SaveNotice from './SaveNotice.vue'
import LiveDiagram from './LiveDiagram.vue'
import StaticDiagram from './StaticDiagram.vue'
import ToolbarButton from './ToolbarButton.vue'

const props = defineProps<{
  notation: ModelerNotation & PreviewNotation
  filePath?: string
  width: string
  height: string
  modelerStyles?: string
  propertiesPanelOpen?: boolean
  theme?: DiagramThemeName
  frame?: TileFrame
  // Opt-in: Save in the fullscreen modeler writes the tile's file (`slidev dev`) or a copy (Save as).
  save?: boolean
}>()

const previewSource = ref<string | undefined>(props.filePath ? undefined : props.notation.blankSource)
const renderedSource = ref<string | null>(null)
const isFullscreen = ref(false)
const isPanelOpen = ref(props.propertiesPanelOpen)
const modelerCanvasRef = ref<HTMLDivElement | null>(null)
const propertiesPanelRef = ref<HTMLDivElement | null>(null)
const panelHostRef = ref<HTMLDivElement | null>(null)
const modelerStylesheet = props.modelerStyles ? new PageStylesheet(props.modelerStyles) : null
let modelerSession: ModelerSession | null = null
let latestOpenRequest = 0
const tileRef = ref<InstanceType<typeof DiagramTile> | null>(null)
const saving = props.save ? new DiagramSaving(new DiagramFile(props.filePath, props.notation.fileExtension)) : null
const saveNotice = computed(() => saving?.notice.value ?? null)
// Where Save writes: the tile's file in `slidev dev`, or a file picked with Save as. Without one only Save as is offered.
const saveTarget = computed(() => saving?.file.target.value ?? null)
// The source the open modeler started from: what it holds while nothing is edited.
let sourceInModeler = ''

onMounted(() => { void saving?.file.detectDeck() })

// With `save`, the tile holds edits that are not in its file; leaving the page then asks first (the browser's prompt).
const hasUnsavedEdits = computed(() => saving?.file.hasUnsavedEdits.value ?? false)
const isWriting = computed(() => saving?.file.saving.value ?? false)
// An open modeler may hold edits it has not handed back yet: only Close tells.
const mayLoseEdits = computed(() => hasUnsavedEdits.value || (!!saving && isFullscreen.value))

watch(mayLoseEdits, (unsaved) => {
  if (unsaved) window.addEventListener('beforeunload', askBeforeLeaving)
  else window.removeEventListener('beforeunload', askBeforeLeaving)
})

function askBeforeLeaving(event: BeforeUnloadEvent): void {
  event.preventDefault()
}

// ⌘S / Ctrl+S saves and ⇧⌘S / Ctrl+Shift+S opens Save as, only while the modeler is open.
watch(isFullscreen, (open) => {
  if (!saving) return
  if (open) document.addEventListener('keydown', saveOnShortcut)
  else document.removeEventListener('keydown', saveOnShortcut)
})

function saveOnShortcut(event: KeyboardEvent): void {
  if (event.key.toLowerCase() !== 's' || !(event.metaKey || event.ctrlKey) || event.altKey) return
  event.preventDefault()
  void (event.shiftKey ? saveAsFromModeler() : saveFromModeler())
}

function rememberRenderedSource(source: string): void {
  // The first render of a file is the text on disk: the base of Save's conflict check.
  if (props.filePath && previewSource.value === undefined) saving?.file.loaded(source)
  renderedSource.value = source
  void tileRef.value?.shrinkToDrawnDiagram()
}

watch(previewSource, () => tileRef.value?.resetToFullWidth())

async function openFullscreen(): Promise<void> {
  if (renderedSource.value === null) return

  const openRequest = ++latestOpenRequest
  isFullscreen.value = true
  isPanelOpen.value = props.propertiesPanelOpen
  modelerStylesheet?.attach()
  await nextTick()
  sourceInModeler = renderedSource.value
  const session = await openModeler(sourceInModeler)

  const isStillWanted = isFullscreen.value && openRequest === latestOpenRequest
  if (!isStillWanted) session?.destroy()
  else if (session) modelerSession = session
  else leaveFullscreen()
}

async function openModeler(source: string): Promise<ModelerSession | null> {
  try {
    return await props.notation.openModeler(source, {
      canvas: modelerCanvasRef.value!,
      propertiesPanel: props.notation.hasPropertiesPanel ? propertiesPanelRef.value! : undefined,
    })
  } catch (err) {
    console.error(`Failed to open the ${props.notation.kind} modeler:`, err)
    return null
  }
}

async function closeFullscreen(): Promise<void> {
  const editedSource = await exportChanges()
  leaveFullscreen()

  saving?.file.closed(editedSource)
  if (editedSource !== null) previewSource.value = editedSource
}

function saveFromModeler(): Promise<void> {
  return withModelerSource(sourceOf => saving!.save(sourceOf))
}

function saveAsFromModeler(): Promise<void> {
  return withModelerSource(sourceOf => saving!.saveAs(sourceOf))
}

function actOnSaveNotice(action: SaveNoticeAction): Promise<void> {
  if (action === 'overwrite') return withModelerSource(sourceOf => saving!.overwrite(sourceOf))
  return saveAsFromModeler()
}

// Hands the save the modeler's current source, edits included.
async function withModelerSource(write: (sourceOf: () => Promise<string>) => Promise<void>): Promise<void> {
  const session = modelerSession
  if (!session || !saving) return
  await write(async () => (await session.exportChanges()) ?? sourceInModeler)
}

async function togglePanel(): Promise<void> {
  isPanelOpen.value = !isPanelOpen.value
  await nextTick()
  modelerSession?.resized?.()
}

function leaveFullscreen(): void {
  discardModelerSession()
  isFullscreen.value = false
}

function discardModelerSession(): void {
  modelerSession?.destroy()
  modelerSession = null
  modelerStylesheet?.detach()
}

async function exportChanges(): Promise<string | null> {
  if (!modelerSession) return null

  try {
    return await modelerSession.exportChanges()
  } catch (err) {
    console.error(`Failed to save ${props.notation.kind} changes:`, err)
    return null
  }
}

onUnmounted(() => {
  discardModelerSession()
  document.removeEventListener('keydown', saveOnShortcut)
  window.removeEventListener('beforeunload', askBeforeLeaving)
})
</script>

<style scoped>
.diagram-modeler-preview {
  position: relative;
}

/* bpmn.io watermark of a live preview; shrink so it stays subordinate in small tiles. */
.diagram-modeler :deep(.bjs-powered-by) {
  transform: scale(0.7);
  transform-origin: bottom right;
}

.diagram-modeler-canvas {
  width: 100%;
  height: 100%;
}

/* The panel slot in fullscreen: a floating card at the bottom centre, clear of the palette on the left and as wide as
   its content up to the canvas. */
.diagram-modeler-panel-host {
  position: absolute;
  left: 100px;
  right: 100px;
  bottom: 16px;
  width: fit-content;
  max-width: calc(100% - 200px);
  margin-inline: auto;
  box-sizing: border-box;
  padding: 12px 16px;
  border: 1px solid #e6e2e2;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 4px 16px rgb(29 29 29 / 12%);
}

.diagram-modeler-panel-host:empty {
  display: none;
}

.diagram-theme-dark .diagram-modeler-panel-host {
  border-color: #464646;
  background: #282828;
}

.diagram-modeler-save-notice {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10000;
}

.diagram-modeler-properties-panel {
  width: 350px;
  height: 100%;
  overflow-y: auto;
  border-left: 1px solid #ccc;
  background: #fafafa;
}

.diagram-theme-dark .diagram-modeler-properties-panel {
  border-left-color: #4d4d4d;
  background: #1e1e1e;
}
</style>

<style>
.fullscreen-overlay.diagram-theme-dark .bio-theme-parent {
  --bio-surface: #1e1e1e;
  --bio-surface-overlay: #262626;
  --bio-surface-subtle: #262626;
  --bio-surface-medium: #2e2e2e;
  --bio-surface-strong: #3a3a3a;
  --bio-surface-inverted: #e6e6e6;
  --bio-surface-inverted-subtle: #b3b3b3;
  --bio-text: #e6e6e6;
  --bio-text-subtle: #b3b3b3;
  --bio-text-subtlest: #808080;
  --bio-text-on-inverted: #1e1e1e;
  --bio-border: #4d4d4d;
  --bio-border-subtle: #3a3a3a;
  --bio-border-disabled: #333333;
  --bio-border-input: #4d4d4d;
  --bio-primary: hsl(205, 90%, 58%);
  --bio-primary-hover: hsl(205, 90%, 50%);
  --bio-primary-surface: hsl(205, 50%, 20%);
  --bio-primary-surface-strong: hsl(205, 50%, 28%);
  --bio-neutral: #8c8c8c;
  --bio-danger: hsl(360, 90%, 65%);
  --bio-danger-hover: hsl(360, 90%, 58%);
  --bio-danger-text: hsl(360, 90%, 72%);
  --bio-danger-surface: hsl(360, 45%, 22%);
  --bio-danger-surface-subtle: hsl(360, 35%, 16%);
  --bio-warning-text: hsl(39, 100%, 65%);
  --bio-warning-surface: hsl(38, 45%, 16%);
  --bio-info: hsl(205, 90%, 58%);
  --bio-info-on-inverted: hsl(205, 100%, 35%);
  --bio-focus: hsl(205, 90%, 58%);
  --bio-focus-surface: hsl(205, 50%, 20%);
  --bio-canvas-accent: hsl(205, 90%, 58%);
  --bio-canvas-accent-subtle: hsl(205, 60%, 35%);
  --bio-shadow: hsla(0, 0%, 0%, 60%);
  --bio-shadow-subtle: hsla(0, 0%, 0%, 30%);
}
</style>
