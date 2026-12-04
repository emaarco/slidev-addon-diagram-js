<template>
  <Teleport to="body">
    <div
      v-if="props.open"
      class="diagram-workspace dj-scope"
      :class="[{ 'diagram-theme-dark': props.theme === 'dark' }, props.windowClass]"
    >
      <div class="workspace-window" role="dialog" aria-modal="true" :aria-label="fileName">
        <div class="workspace-titlebar">
          <span class="workspace-dots" aria-hidden="true"><span></span><span></span><span></span></span>
          <span class="workspace-tab">
            <WorkspaceIcon name="file-code" :size="15" />
            <span class="workspace-tab-name">{{ fileName }}</span>
            <span
              v-if="hasEdits"
              class="workspace-tab-dirty"
              :title="props.save ? 'Unsaved changes' : 'Edited, not saved'"
              :aria-label="props.save ? 'unsaved changes' : 'edited'"
            ></span>
          </span>
        </div>

        <!-- The row's order: outline · back · location · gap · modes · source · Properties · More · divider · Save · Done.
             The outline, the source and More (with Save as) follow in the next steps. -->
        <div class="workspace-locrow">
          <div class="workspace-location" aria-label="Location">
            <template v-for="(step, index) in locationSteps" :key="index">
              <WorkspaceIcon v-if="index > 0" name="chevron-right" :size="12" />
              <span class="workspace-location-step" :class="{ 'is-leaf': index === locationSteps.length - 1 }" :title="step.id">{{ step.label }}</span>
            </template>
          </div>
          <span class="workspace-spacer"></span>

          <button
            v-if="props.notation.hasPropertiesPanel"
            type="button"
            class="workspace-tool workspace-tool--icon"
            title="Properties"
            :aria-pressed="isPropertiesOpen"
            @click="toggleProperties"
          >
            <WorkspaceIcon name="panel-right" :size="16" />
          </button>
          <button
            v-if="saving && !saveButton?.opensSaveAs"
            type="button"
            class="workspace-tool"
            :title="`Save a copy as a new file (${SAVE_AS_KEYS})`"
            :disabled="!session"
            @click="saveAs"
          >
            Save as…
          </button>
          <span v-if="props.notation.hasPropertiesPanel || saving" class="workspace-divider"></span>

          <!-- The Save slot: one element per state, left of Done. Done never saves. -->
          <span
            v-if="!saving && hasEdits"
            class="workspace-save-state"
            tabindex="0"
            title="Edits stay until you reload the deck. Add save to the slide to write them to the file."
          >
            <WorkspaceIcon name="info" :size="14" />Not saved
          </span>
          <template v-else-if="saving">
            <span v-if="isWriting" class="workspace-save-state is-saving" role="status">
              <WorkspaceIcon name="loader-circle" :size="14" />Saving…
            </span>
            <button
              v-else-if="saveButton"
              type="button"
              class="workspace-save"
              :title="saveButton.title"
              :disabled="!session"
              @click="save"
            >
              <WorkspaceIcon name="save" :size="15" />{{ saveButton.label }}
            </button>
            <span v-else-if="target" class="workspace-save-state" tabindex="0" :title="`Matches ${target.label}`">
              <WorkspaceIcon name="check" :size="14" />Saved
            </span>
          </template>
          <button type="button" class="workspace-done" title="Back to the slide (Esc)" @click="done">
            <WorkspaceIcon name="check" :size="15" />Done
          </button>
        </div>

        <div class="workspace-work">
          <div ref="viewsRef" class="workspace-views" :class="{ 'has-zoom': zoomLevel !== null }">
            <div ref="canvasRef" class="workspace-canvas"></div>
            <!-- A tile's panel slot (the path simulation's controls) moves in here while the window is open. -->
            <div v-if="props.hasPanel" ref="panelHostRef" class="workspace-panel-host"></div>
            <div v-if="zoomLevel !== null" class="workspace-zoom" role="group" aria-label="Zoom">
              <button type="button" title="Zoom out" :aria-disabled="zoomLevel <= ZOOM_STEPS[0]" @click="zoomBy(-1)">
                <WorkspaceIcon name="minus" :size="14" />
              </button>
              <button type="button" class="workspace-zoom-level" title="Zoom to 100 %" @click="session?.zoomTo(1)">{{ Math.round(zoomLevel * 100) }}%</button>
              <button type="button" title="Zoom in" :aria-disabled="zoomLevel >= ZOOM_STEPS[ZOOM_STEPS.length - 1]" @click="zoomBy(1)">
                <WorkspaceIcon name="plus" :size="14" />
              </button>
              <span class="workspace-zoom-divider"></span>
              <button type="button" title="Fit to view" @click="session?.fit()">
                <WorkspaceIcon name="scan" :size="14" />
              </button>
            </div>
            <p v-if="openError" class="workspace-error" role="alert">{{ openError }}</p>
          </div>

          <aside v-if="props.notation.hasPropertiesPanel" v-show="isPropertiesOpen" class="workspace-properties">
            <div ref="propertiesRef" class="workspace-properties-panel diagram-modeler-properties-panel"></div>
          </aside>
        </div>
        <WorkspaceToasts :stack="toasts" />
      </div>

      <WorkspaceDialog v-if="conflict" confirm :title="`${fileName} changed on disk`" @close="dismissConflict">
        <p>The file changed after you opened it, for example in your editor or through git. Saving now replaces that change with yours.</p>
        <div class="workspace-dialog-meta">{{ conflict.label }}<template v-if="conflict.changedAt"> · changed {{ changedAgo(conflict.changedAt) }}</template></div>
        <template #footer>
          <button type="button" class="workspace-dialog-button" @click="dismissConflict">Cancel</button>
          <button type="button" class="workspace-dialog-button" @click="saveAs">Save as…</button>
          <button type="button" class="workspace-dialog-button is-primary" @click="overwrite">Overwrite</button>
        </template>
      </WorkspaceDialog>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { DiagramFile } from '../../lib/DiagramFile'
import { DiagramSaving } from '../../lib/DiagramSaving'
import type { DiagramThemeName } from '../../lib/DiagramTheme'
import type { LocationStep, ModelerNotation, ModelerSession, SessionChange } from '../../lib/notation'
import { PageStylesheet } from '../../lib/PageStylesheet'
import { ToastStack } from '../../lib/ToastStack'
import { changedAgo } from '../../lib/utils/changedAgo'
import WorkspaceDialog from './WorkspaceDialog.vue'
import WorkspaceIcon from './WorkspaceIcon.vue'
import WorkspaceToasts from './WorkspaceToasts.vue'
import '../diagramRoles.css'

// The fixed zoom steps of the zoom panel, 20 to 400 %.
const ZOOM_STEPS = [0.2, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4]
// The canvas' left edge when no palette is drawn.
const NO_PALETTE_INSET = 4
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const SAVE_KEYS = IS_MAC ? '⌘S' : 'Ctrl+S'
const SAVE_AS_KEYS = IS_MAC ? '⇧⌘S' : 'Ctrl+Shift+S'

const props = defineProps<{
  open: boolean
  notation: ModelerNotation
  // The source the window opens; read when `open` turns true.
  source: string
  // The tile's file: its name for the tab, where Save writes, whether the edits are in it.
  file: DiagramFile
  // Save next to Done. Off, the edits stay in memory and the window says so.
  save?: boolean
  theme?: DiagramThemeName
  // Classes for the window's root, e.g. a notation's own dark theme (`dmn-theme-dark`).
  windowClass?: string | Record<string, boolean>
  modelerStyles?: string
  propertiesPanelOpen?: boolean
  // The tile has a panel slot: the window offers it a host.
  hasPanel?: boolean
}>()

// Done hands back the edited source, or null when nothing changed.
const emit = defineEmits<{ done: [editedSource: string | null] }>()

const canvasRef = ref<HTMLDivElement | null>(null)
const propertiesRef = ref<HTMLDivElement | null>(null)
const viewsRef = ref<HTMLDivElement | null>(null)
const panelHostRef = ref<HTMLDivElement | null>(null)
const session = shallowRef<ModelerSession | null>(null)
const revision = ref(0)
const isPropertiesOpen = ref(!!props.propertiesPanelOpen)
const zoomLevel = ref<number | null>(null)
const openError = ref<string | null>(null)
const toasts = new ToastStack()
const saving = props.save ? new DiagramSaving(props.file, toasts) : null
const modelerStylesheet = props.modelerStyles ? new PageStylesheet(props.modelerStyles) : null
let latestOpenRequest = 0
let resizeObserver: ResizeObserver | null = null
// Done waits for the modeler's export: a second Esc or click meanwhile changes nothing.
let isClosing = false

const fileName = computed(() => props.file.name.value)
const locationSteps = computed<LocationStep[]>(() => {
  void revision.value
  return [{ label: fileName.value }, ...(session.value?.location() ?? [])]
})
const hasEdits = computed(() => props.file.hasUnsavedEdits.value)
const isWriting = computed(() => props.file.saving.value)
const target = computed(() => props.file.target.value)
const conflict = computed(() => saving?.conflict.value ?? null)

// The Save slot's button, or null for a quiet state.
const saveButton = computed<{ label: string; title: string; opensSaveAs: boolean } | null>(() => {
  if (target.value) return hasEdits.value ? { label: 'Save', title: `Save to ${target.value.label} (${SAVE_KEYS})`, opensSaveAs: false } : null
  if (props.file.isNew) return { label: 'Save…', title: 'Pick a file to save to', opensSaveAs: true }
  return hasEdits.value ? { label: 'Save as…', title: 'This deck cannot write its files. Save a copy.', opensSaveAs: true } : null
})

watch(() => props.open, (open) => { if (open) void openSession() }, { immediate: true })

async function openSession(): Promise<void> {
  const openRequest = ++latestOpenRequest
  isClosing = false
  openError.value = null
  isPropertiesOpen.value = !!props.propertiesPanelOpen
  modelerStylesheet?.attach()
  document.addEventListener('keydown', onKeyDown)
  await nextTick()

  let opened: ModelerSession
  try {
    opened = await props.notation.openModeler(props.source, {
      canvas: canvasRef.value!,
      propertiesPanel: props.notation.hasPropertiesPanel ? propertiesRef.value! : undefined,
    })
  } catch (err) {
    console.error(`Failed to open the ${props.notation.kind} modeler:`, err)
    if (openRequest === latestOpenRequest) openError.value = `The ${props.notation.kind} modeler could not open: ${err instanceof Error ? err.message : String(err)}`
    return
  }
  if (!props.open || openRequest !== latestOpenRequest) return opened.destroy()

  session.value = opened
  opened.onChange(onSessionChange)
  zoomLevel.value = opened.zoom()
  watchCanvasSize()
  await nextTick()
  keepPaletteFree()
  focusCanvas()
}

// diagram-js takes its keys (Delete, undo) while its canvas has the focus; the slide's Open button lets go of it.
function focusCanvas(): void {
  canvasRef.value?.querySelector<SVGElement>('svg[tabindex]')?.focus({ preventScroll: true })
}

function onSessionChange(change: SessionChange): void {
  zoomLevel.value = session.value?.zoom() ?? null
  if (change === 'zoom') return
  revision.value++
  if (change === 'model') props.file.edited()
  if (change === 'view') requestAnimationFrame(keepPaletteFree)
}

// Fitting and zooming keep the visible palette free (the modeling palette, or the token simulation's toolbar).
function keepPaletteFree(): void {
  const views = viewsRef.value
  const canvas = canvasRef.value
  if (!views || !canvas || !session.value) return
  const left = views.getBoundingClientRect().left
  const rights = [...canvas.querySelectorAll<HTMLElement>('.djs-palette, .bts-palette')]
    .map(palette => palette.getBoundingClientRect())
    .filter(rect => rect.width > 0)
    .map(rect => rect.right - left)
  session.value.setLeftInset(rights.length ? Math.max(...rights) : NO_PALETTE_INSET)
}

function watchCanvasSize(): void {
  if (typeof ResizeObserver === 'undefined' || !canvasRef.value) return
  let lastSize = ''
  resizeObserver = new ResizeObserver(([entry]) => {
    const size = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`
    if (size === lastSize || entry.contentRect.width === 0) return
    lastSize = size
    session.value?.resized?.()
  })
  resizeObserver.observe(canvasRef.value)
}

// The next fixed step up or down from the current zoom.
function zoomBy(direction: 1 | -1): void {
  const current = zoomLevel.value
  if (current === null || !session.value) return
  const next = direction > 0
    ? ZOOM_STEPS.find(step => step > current + 0.001)
    : [...ZOOM_STEPS].reverse().find(step => step < current - 0.001)
  if (next !== undefined) session.value.zoomTo(next)
}

async function toggleProperties(): Promise<void> {
  isPropertiesOpen.value = !isPropertiesOpen.value
  await nextTick()
  session.value?.resized?.()
}

// The source Save writes: the open modeler's, edits included. Null once the window is closed.
function sourceOfOpenModeler(): (() => Promise<string>) | null {
  const current = session.value
  return current ? () => current.exportSource() : null
}

// ⌘S and Save: write to the target; without one, Save behaves as Save as. Off, a toast says that the edits stay in memory.
function save(): void {
  if (!saving) {
    toasts.show('info', 'Saving is off on this slide: your edits stay until you reload the deck.')
    return
  }
  const sourceOf = sourceOfOpenModeler()
  if (sourceOf && !isWriting.value) void saving.save(sourceOf)
}

function saveAs(): void {
  if (!saving) return save()
  const sourceOf = sourceOfOpenModeler()
  if (sourceOf) void saving.saveAs(sourceOf)
}

function dismissConflict(): void {
  saving?.dismissConflict()
}

function overwrite(): void {
  const sourceOf = sourceOfOpenModeler()
  if (saving && sourceOf) void saving.overwrite(sourceOf)
}

async function done(): Promise<void> {
  if (isClosing) return
  isClosing = true
  let editedSource: string | null = null
  try {
    editedSource = await session.value?.exportChanges() ?? null
  } catch (err) {
    console.error(`Failed to save ${props.notation.kind} changes:`, err)
  }
  close()
  emit('done', editedSource)
}

function close(): void {
  latestOpenRequest++
  document.removeEventListener('keydown', onKeyDown)
  resizeObserver?.disconnect()
  resizeObserver = null
  session.value?.destroy()
  session.value = null
  zoomLevel.value = null
  modelerStylesheet?.detach()
  toasts.clear()
  dismissConflict()
}

function isTyping(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  return !!element && (element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName))
}

// An Esc the modeler still needs: a drag, lasso or connection to cancel (diagram-js cancels it on keyup), an open
// popup menu.
function modelerUsesEscape(): boolean {
  return !!canvasRef.value?.querySelector('.djs-drag-active, .djs-popup')
}

// The modelers handle shortcuts on document, Slidev navigates on window: stopping here lets the modeler see a key
// stroke and keeps the slide in place. Esc closes an open dialog first (its own capture listener), then the window.
function onKeyDown(event: KeyboardEvent): void {
  event.stopPropagation()
  // ⌘S never opens the browser's "Save page" while the window is open.
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 's') {
    event.preventDefault()
    if (conflict.value) return
    if (event.shiftKey) saveAs()
    else save()
    return
  }
  if (event.key !== 'Escape' || event.defaultPrevented || conflict.value) return
  if (!isTyping(event.target) && !modelerUsesEscape()) void done()
}

onUnmounted(close)

defineExpose({ panelHost: panelHostRef })
</script>

<style>
.diagram-workspace {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  background: var(--dj-backdrop);
  backdrop-filter: blur(3px) grayscale(1);
  font-family: var(--dj-font);
  font-size: 13px;
  line-height: 20px;
  color: var(--dj-text);
  -webkit-font-smoothing: antialiased;
  text-align: left;
}

.diagram-workspace *,
.diagram-workspace *::before,
.diagram-workspace *::after {
  box-sizing: border-box;
}

.diagram-workspace .workspace-window {
  position: relative;
  display: grid;
  grid-template-rows: 36px 44px minmax(0, 1fr);
  width: 94vw;
  height: 94vh;
  overflow: hidden;
  background: var(--dj-ground);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-3);
  animation: workspace-in var(--dj-motion-base) var(--dj-ease-out);
}

@keyframes workspace-in {
  from { opacity: 0; transform: scale(0.97) translateY(8px); }
}

@media (prefers-reduced-motion: reduce) {
  .diagram-workspace .workspace-window { animation: none; }
}

.diagram-workspace .workspace-titlebar {
  display: flex;
  align-items: flex-end;
  min-width: 0;
  padding: 0 12px;
}

.diagram-workspace .workspace-dots {
  display: flex;
  gap: 6px;
  align-self: center;
  margin-right: 16px;
}

.diagram-workspace .workspace-dots span {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--dj-line);
}

.diagram-workspace .workspace-tab {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 28px;
  max-width: 320px;
  min-width: 0;
  padding: 0 14px 0 12px;
  font-weight: 600;
  white-space: nowrap;
  background: var(--dj-surface);
  border-radius: var(--dj-radius-sm) var(--dj-radius-sm) 0 0;
}

.diagram-workspace .workspace-tab .workspace-icon {
  color: var(--dj-accent);
}

.diagram-workspace .workspace-tab-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.diagram-workspace .workspace-tab-dirty {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dj-text-muted);
}

.diagram-workspace .workspace-locrow {
  position: relative;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0 8px;
  background: var(--dj-surface);
  border-bottom: 1px solid var(--dj-line);
}

.diagram-workspace .workspace-location {
  flex: 0 1 640px;
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 120px;
  height: 32px;
  padding: 0 12px;
  overflow: hidden;
  white-space: nowrap;
  color: var(--dj-text-muted);
  background: var(--dj-surface);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-pill);
}

.diagram-workspace .workspace-location-step {
  padding: 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.diagram-workspace .workspace-location-step:first-child {
  flex: none;
}

.diagram-workspace .workspace-location-step.is-leaf {
  color: var(--dj-text);
}

.diagram-workspace .workspace-spacer {
  flex: 1 1 0;
  min-width: 8px;
}

.diagram-workspace .workspace-divider {
  width: 1px;
  height: 20px;
  margin: 0 2px;
  background: var(--dj-line);
}

.diagram-workspace .workspace-tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text-muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
  white-space: nowrap;
}

.diagram-workspace .workspace-tool--icon {
  width: 32px;
  padding: 0;
}

.diagram-workspace .workspace-tool:hover:not(:disabled) {
  color: var(--dj-text);
  background: var(--dj-hover);
}

.diagram-workspace .workspace-tool:hover:not(:disabled) .workspace-icon,
.diagram-workspace .workspace-tool[aria-pressed="true"] .workspace-icon {
  color: var(--dj-accent);
}

.diagram-workspace .workspace-tool[aria-pressed="true"] {
  color: var(--dj-text);
  background: var(--dj-hover);
  box-shadow: inset 0 0 0 1px var(--dj-accent);
}

.diagram-workspace .workspace-tool:disabled {
  cursor: default;
  opacity: 0.5;
}

.diagram-workspace .workspace-done {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  font: inherit;
  font-weight: 600;
  color: var(--dj-on-accent);
  background: var(--dj-accent-fill);
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-done:hover {
  background: color-mix(in srgb, var(--dj-accent-fill) 86%, #000000);
}

/* Save left of Done: a secondary button; Done stays the one filled primary. */
.diagram-workspace .workspace-save {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  font: inherit;
  font-weight: 600;
  color: var(--dj-text);
  background: var(--dj-raised);
  border: 1px solid var(--dj-contour);
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
  white-space: nowrap;
}

.diagram-workspace .workspace-save:hover:not(:disabled) {
  background: var(--dj-hover);
}

.diagram-workspace .workspace-save:hover:not(:disabled) .workspace-icon {
  color: var(--dj-accent);
}

/* The quiet states: Saved, Saving…, Not saved. Text, not a button. */
.diagram-workspace .workspace-save-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 8px;
  font-weight: 500;
  color: var(--dj-text-muted);
  white-space: nowrap;
  cursor: default;
}

.diagram-workspace .workspace-save-state.is-saving .workspace-icon {
  animation: workspace-spin 900ms linear infinite;
}

@keyframes workspace-spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .diagram-workspace .workspace-save-state.is-saving .workspace-icon { animation: none; }
}

.diagram-workspace .workspace-tool:focus-visible,
.diagram-workspace .workspace-save:focus-visible,
.diagram-workspace .workspace-done:focus-visible,
.diagram-workspace .workspace-save-state:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

.diagram-workspace .workspace-dialog-meta {
  font-size: 12.5px;
  color: var(--dj-text-muted);
}

.diagram-workspace .workspace-work {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  min-width: 0;
  min-height: 0;
}

.diagram-workspace .workspace-views {
  position: relative;
  min-width: 0;
  min-height: 0;
}

.diagram-workspace .workspace-canvas {
  position: absolute;
  inset: 0;
  background-color: var(--dj-ground);
  background-image: radial-gradient(circle, var(--dj-line) 1px, transparent 1.2px);
  background-size: 20px 20px;
}

/* The panel slot: a floating card at the bottom centre, clear of the palette on the left and the zoom on the right. */
.diagram-workspace .workspace-panel-host {
  position: absolute;
  left: 100px;
  right: 180px;
  bottom: 12px;
  z-index: 20;
  width: fit-content;
  max-width: calc(100% - 280px);
  margin-inline: auto;
  padding: 12px 16px;
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-2);
}

.diagram-workspace .workspace-panel-host:empty {
  display: none;
}

.diagram-workspace .workspace-zoom {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 15;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 32px;
  padding: 0 3px;
  background: color-mix(in srgb, var(--dj-raised) 88%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-1);
}

.diagram-workspace .workspace-zoom button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 4px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dj-text);
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-zoom .workspace-zoom-level {
  min-width: 44px;
}

.diagram-workspace .workspace-zoom button:hover {
  background: var(--dj-hover);
}

.diagram-workspace .workspace-zoom button[aria-disabled="true"] {
  color: var(--dj-text-muted);
  cursor: default;
}

.diagram-workspace .workspace-zoom button[aria-disabled="true"]:hover {
  background: transparent;
}

.diagram-workspace .workspace-zoom button:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: -2px;
}

.diagram-workspace .workspace-zoom-divider {
  width: 1px;
  height: 20px;
  margin: 0 2px;
  background: var(--dj-line);
}

.diagram-workspace .workspace-error {
  position: absolute;
  top: 24px;
  left: 50%;
  z-index: 50;
  transform: translateX(-50%);
  margin: 0;
  padding: 8px 14px;
  color: var(--dj-text);
  background: var(--dj-danger-surface);
  border: 1px solid var(--dj-danger);
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-properties {
  display: flex;
  flex-direction: column;
  width: 350px;
  min-height: 0;
  background: var(--dj-surface);
  border-left: 1px solid var(--dj-line);
}

.diagram-workspace .workspace-properties-panel {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* The palette: a vertical island top-left on glass, also where a renderer centres its own palette as a bar on top. */
.diagram-workspace .workspace-canvas .djs-palette.djs-palette {
  display: block;
  top: 12px;
  left: 12px;
  width: auto;
  height: auto;
  padding: 4px;
  max-height: calc(100% - 68px);
  transform: none;
  overflow: hidden auto;
  scrollbar-width: none;
  background: color-mix(in srgb, var(--dj-raised) 84%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-1);
}

.diagram-workspace .workspace-canvas .djs-palette .djs-palette-entries {
  display: flex;
  flex-direction: column;
}

.diagram-workspace .workspace-canvas .djs-palette .group {
  display: grid;
  grid-template-columns: 32px;
  gap: 2px;
  position: relative;
}

.diagram-workspace .workspace-canvas .djs-palette.two-column .group {
  grid-template-columns: 32px 32px;
}

.diagram-workspace .workspace-canvas .djs-palette .group + .group {
  margin-top: 9px;
}

.diagram-workspace .workspace-canvas .djs-palette .group + .group::before {
  content: "";
  position: absolute;
  top: -5px;
  left: 4px;
  right: 4px;
  height: 1px;
  background: var(--dj-line);
}

.diagram-workspace .workspace-canvas .djs-palette .separator,
.diagram-workspace .workspace-canvas .djs-palette .djs-palette-toggle {
  display: none;
}

.diagram-workspace .workspace-canvas .djs-palette .entry {
  float: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin: 0;
  font-size: 22px;
  line-height: 1;
  color: var(--dj-text);
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-canvas .djs-palette .entry:hover {
  color: var(--dj-accent);
  background: var(--dj-hover);
}

.diagram-workspace .workspace-canvas .djs-palette .entry:before {
  line-height: 1;
}

.diagram-workspace .workspace-canvas .djs-palette .highlighted-entry {
  color: var(--dj-accent) !important;
  background: var(--dj-hover);
  box-shadow: inset 0 0 0 2px var(--dj-accent);
}

/* The bpmn.io mark sits right above the zoom panel. */
.diagram-workspace .workspace-canvas .bjs-powered-by {
  left: auto !important;
  right: 14px !important;
  bottom: 14px !important;
  transform: scale(0.7);
  transform-origin: bottom right;
}

.diagram-workspace .workspace-views.has-zoom .workspace-canvas .bjs-powered-by {
  bottom: 52px !important;
}

.diagram-workspace .djs-parent {
  --element-selected-outline-stroke-color: var(--dj-accent);
}

.diagram-workspace .djs-container svg:focus,
.diagram-workspace .djs-container:focus {
  outline: none;
}

/* A decision table fills the canvas and scrolls inside it. */
.diagram-workspace .workspace-canvas .dmn-decision-table-container,
.diagram-workspace .workspace-canvas .dmn-literal-expression-container {
  position: absolute;
  inset: 0;
  overflow: auto;
  padding: 24px;
  background: var(--dj-ground);
}

/* bpmn.io's properties panel in the dark window. */
.diagram-workspace.diagram-theme-dark .bio-theme-parent {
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
