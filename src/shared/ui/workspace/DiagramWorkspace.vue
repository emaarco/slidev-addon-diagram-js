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

        <!-- The row's order: outline · back · location · gap · modes · source · Properties · More · divider · Save · Done. -->
        <div class="workspace-locrow">
          <button
            type="button"
            class="workspace-tool workspace-tool--icon"
            :title="`Outline (${OUTLINE_KEYS})`"
            :aria-pressed="isOutlineOpen"
            :disabled="!session"
            @click="toggleOutline(false)"
          >
            <WorkspaceIcon name="list-tree" :size="16" />
          </button>
          <button v-if="canGoBack" type="button" class="workspace-tool workspace-tool--icon" title="Back" @click="goBack">
            <WorkspaceIcon name="arrow-left" :size="16" />
          </button>
          <div class="workspace-location" aria-label="Location">
            <template v-for="(step, index) in locationSteps" :key="index">
              <WorkspaceIcon v-if="index > 0" name="chevron-right" :size="12" />
              <span class="workspace-location-step" :class="{ 'is-leaf': index === locationSteps.length - 1 }" :title="step.id">{{ step.label }}</span>
            </template>
          </div>
          <span class="workspace-spacer"></span>

          <div v-if="modes.length > 1" class="workspace-modes" role="group" aria-label="Mode">
            <button
              v-for="option in modes"
              :key="option"
              type="button"
              :aria-pressed="mode === option"
              @click="switchMode(option)"
            >
              <WorkspaceIcon :name="MODE_ICONS[option]" :size="14" />{{ MODE_LABELS[option] }}
            </button>
          </div>
          <button
            type="button"
            class="workspace-tool"
            :title="`${sourceFormat} source`"
            :aria-pressed="view === 'source'"
            :disabled="!session"
            @click="toggleSource"
          >
            <WorkspaceIcon :name="sourceFormat === 'JSON' ? 'braces' : 'code'" :size="15" />{{ sourceFormat }}
          </button>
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
          <div ref="moreRef" class="workspace-more">
            <button
              type="button"
              class="workspace-tool workspace-tool--icon"
              title="More"
              aria-haspopup="menu"
              :aria-expanded="isMoreOpen"
              :disabled="!session"
              @click="isMoreOpen = !isMoreOpen"
            >
              <WorkspaceIcon name="ellipsis" :size="16" />
            </button>
            <!-- Groups in a fixed order: File (with save) · Export · Copy. -->
            <div v-if="isMoreOpen" class="workspace-menu" role="menu" aria-label="More">
              <div v-if="saving" role="group" aria-label="File">
                <div class="workspace-menu-head" aria-hidden="true">File</div>
                <button v-if="target" type="button" role="menuitem" :disabled="!hasEdits || isWriting" @click="runFromMenu(save)">
                  <WorkspaceIcon name="save" :size="15" />Save<kbd class="workspace-kbd">{{ SAVE_KEYS }}</kbd>
                </button>
                <button type="button" role="menuitem" :disabled="isWriting" @click="runFromMenu(saveAs)">
                  <WorkspaceIcon v-if="!target" name="save" :size="15" /><span v-else class="workspace-menu-icon-gap"></span>Save as…<kbd class="workspace-kbd">{{ SAVE_AS_KEYS }}</kbd>
                </button>
                <p v-if="!props.file.canWriteDeck.value" class="workspace-menu-foot">This deck is built, so it cannot write its own files. Save as… keeps a copy.</p>
                <div class="workspace-menu-divider"></div>
              </div>
              <div role="group" aria-label="Export">
                <div class="workspace-menu-head" aria-hidden="true">Export</div>
                <button type="button" role="menuitem" @click="runFromMenu(() => exportImage('png'))"><WorkspaceIcon name="image" :size="15" />Export as PNG</button>
                <button type="button" role="menuitem" @click="runFromMenu(() => exportImage('svg'))"><WorkspaceIcon name="file-code" :size="15" />Export as SVG</button>
                <div class="workspace-menu-divider"></div>
              </div>
              <div role="group" aria-label="Copy">
                <div class="workspace-menu-head" aria-hidden="true">Copy</div>
                <button type="button" role="menuitem" @click="runFromMenu(copySource)"><WorkspaceIcon name="copy" :size="15" />Copy {{ sourceFormat }}</button>
                <p v-if="!saving" class="workspace-menu-foot">Edits stay until you reload the deck. Add <code>save</code> to the slide to write them to the file.</p>
              </div>
            </div>
          </div>
          <span class="workspace-divider"></span>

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
          <div ref="viewsRef" class="workspace-views" :style="{ '--workspace-islands-right': `${leftIslandsRight}px` }">
            <div ref="canvasRef" class="workspace-canvas" :class="{ 'is-covered': view === 'source' }"></div>
            <WorkspaceSource
              v-if="view === 'source'"
              :style="{ left: isOutlineOpen ? `${outlineLeft + OUTLINE_WIDTH + ISLAND_GAP}px` : 0 }"
              :text="sourceText"
              :format="sourceFormat"
              :focusId="currentId"
              :focusLabel="locationSteps.length > 1 ? locationSteps[locationSteps.length - 1].label : null"
              @copy="copySource"
            />
            <WorkspaceOutline
              v-if="isOutlineOpen && session"
              :style="{ left: `${outlineLeft}px` }"
              :entries="outlineEntries"
              :currentId="currentId"
              :focusFilter="focusOutlineFilter"
              :shortcut="OUTLINE_KEYS"
              @reveal="reveal"
              @hint="(id) => session?.hint(id)"
            />
            <!-- Bottom-left, its left edge aligned with the palette above it: the Boundaries chip, then the tile's `data`
                 slot, which decides per mode (a Simulate button, the data pill of the running mode). -->
            <div v-if="view === 'visual' && (overlay || $slots.data)" class="workspace-bottom-left">
              <button
                v-if="overlay"
                type="button"
                class="workspace-chip"
                :aria-pressed="isOverlayShown"
                @click="toggleOverlay"
              >
                <WorkspaceIcon name="layers" :size="14" />{{ overlay.label }}
              </button>
              <div v-if="$slots.data && session" class="workspace-data-host">
                <slot name="data" :mode="mode" />
              </div>
            </div>
            <div v-if="isZoomPanelShown && zoomLevel !== null" class="workspace-zoom" role="group" aria-label="Zoom">
              <button
                type="button"
                :title="`Zoom out (${ZOOM_KEYS.out.label})`"
                :aria-keyshortcuts="ZOOM_KEYS.out.aria"
                :aria-disabled="zoomLevel <= ZOOM_STEPS[0]"
                @click="zoomBy(-1)"
              >
                <WorkspaceIcon name="minus" :size="14" />
              </button>
              <button
                type="button"
                class="workspace-zoom-level"
                :title="`Zoom to 100 % (${ZOOM_KEYS.to100.label})`"
                :aria-keyshortcuts="ZOOM_KEYS.to100.aria"
                @click="session?.zoomTo(1)"
              >{{ Math.round(zoomLevel * 100) }}%</button>
              <button
                type="button"
                :title="`Zoom in (${ZOOM_KEYS.in.label})`"
                :aria-keyshortcuts="ZOOM_KEYS.in.aria"
                :aria-disabled="zoomLevel >= ZOOM_STEPS[ZOOM_STEPS.length - 1]"
                @click="zoomBy(1)"
              >
                <WorkspaceIcon name="plus" :size="14" />
              </button>
              <span class="workspace-zoom-divider"></span>
              <button type="button" :title="`Fit to view (${ZOOM_KEYS.fit.label})`" :aria-keyshortcuts="ZOOM_KEYS.fit.aria" @click="session?.fit()">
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

      <SaveAsDialog
        v-if="isAskingWhere"
        :suggestedPath="props.file.suggestedDeckPath()"
        :extension="props.notation.fileExtension"
        :filePathProp="props.notation.filePathProp"
        :currentPath="props.file.slidePath"
        :canPickFile="DiagramFile.canPickFile()"
        :existsInDeck="(path: string) => props.file.existsInDeck(path)"
        @close="saving?.stopAskingWhere()"
        @deck="saveToDeck"
        @computer="saveToComputer"
        @copy="(text: string) => copyText(text, 'Copied the prop')"
      />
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
import { DiagramExport } from '../../lib/DiagramExport'
import { DiagramFile } from '../../lib/DiagramFile'
import { DiagramSaving } from '../../lib/DiagramSaving'
import type { DiagramThemeName } from '../../lib/DiagramTheme'
import type { LucideIconName } from '../../lib/lucideIcons'
import type { LocationStep, ModelerNotation, ModelerSession, OutlineEntry, SessionChange, WorkspaceMode } from '../../lib/notation'
import { PageStylesheet } from '../../lib/PageStylesheet'
import { ToastStack } from '../../lib/ToastStack'
import { changedAgo } from '../../lib/utils/changedAgo'
import { zoomShortcutOf } from '../../lib/utils/zoomShortcut'
import SaveAsDialog from './SaveAsDialog.vue'
import WorkspaceDialog from './WorkspaceDialog.vue'
import WorkspaceIcon from './WorkspaceIcon.vue'
import WorkspaceOutline from './WorkspaceOutline.vue'
import WorkspaceSource from './WorkspaceSource.vue'
import WorkspaceToasts from './WorkspaceToasts.vue'
import '../diagramRoles.css'

// The fixed zoom steps of the zoom panel, 20 to 400 %.
const ZOOM_STEPS = [0.2, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4]
// The canvas' left edge when no palette is drawn.
const NO_PALETTE_INSET = 4
// The gap between two islands on the canvas (the palette and the outline).
const ISLAND_GAP = 8
const OUTLINE_WIDTH = 280
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const SAVE_KEYS = IS_MAC ? '⌘S' : 'Ctrl+S'
const SAVE_AS_KEYS = IS_MAC ? '⇧⌘S' : 'Ctrl+Shift+S'
const OUTLINE_KEYS = IS_MAC ? '⌘K' : 'Ctrl+K'
// The zoom panel's keys (zoomShortcutOf): the label for the title, the keys (not the characters) for screen readers.
const ZOOM_KEYS = {
  out: { label: IS_MAC ? '⌘−' : 'Ctrl+Minus', aria: IS_MAC ? 'Meta+-' : 'Control+-' },
  to100: { label: IS_MAC ? '⌘0' : 'Ctrl+0', aria: IS_MAC ? 'Meta+0' : 'Control+0' },
  in: { label: IS_MAC ? '⌘+' : 'Ctrl+Plus', aria: IS_MAC ? 'Meta+= Meta+Plus' : 'Control+= Control+Plus' },
  fit: { label: IS_MAC ? '⇧1' : 'Shift+1', aria: 'Shift+1' },
}
const MODE_LABELS: Record<WorkspaceMode, string> = { model: 'Model', simulate: 'Simulate', path: 'Path' }
const MODE_ICONS: Record<WorkspaceMode, LucideIconName> = { model: 'pencil', simulate: 'play', path: 'route' }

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
  // The mode the window opens in, when the session offers it; else Model.
  openMode?: WorkspaceMode
}>()

// Done hands back the edited source, or null when nothing changed.
const emit = defineEmits<{ done: [editedSource: string | null] }>()

const canvasRef = ref<HTMLDivElement | null>(null)
const propertiesRef = ref<HTMLDivElement | null>(null)
const viewsRef = ref<HTMLDivElement | null>(null)
const moreRef = ref<HTMLDivElement | null>(null)
const session = shallowRef<ModelerSession | null>(null)
const revision = ref(0)
// The canvas, or the read-only source over it.
const view = ref<'visual' | 'source'>('visual')
const sourceText = ref('')
const isOutlineOpen = ref(false)
const focusOutlineFilter = ref(false)
const isMoreOpen = ref(false)
const isPropertiesOpen = ref(!!props.propertiesPanelOpen)
// The right edge of the visible palette, from the canvas' left edge: the outline opens right of it.
const paletteRight = ref(NO_PALETTE_INSET)
const zoomLevel = ref<number | null>(null)
const mode = ref<WorkspaceMode>('model')
const isOverlayShown = ref(false)
const openError = ref<string | null>(null)
const toasts = new ToastStack()
const saving = props.save ? new DiagramSaving(props.file, toasts) : null
const modelerStylesheet = props.modelerStyles ? new PageStylesheet(props.modelerStyles) : null
let latestOpenRequest = 0
// Edits export the source to tell an undone edit from a real one; only the latest export counts.
let latestEditCheck = 0
// The source view shows the latest export only.
let latestSourceRead = 0
let canvasObserver: ResizeObserver | null = null
let paletteObserver: ResizeObserver | null = null
// Done waits for the modeler's export: a second Esc or click meanwhile changes nothing.
let isClosing = false

const sourceFormat = computed(() => props.notation.sourceFormat)
const fileName = computed(() => props.file.name.value)
const fileExport = computed(() => new DiagramExport(fileName.value))
const locationSteps = computed<LocationStep[]>(() => {
  void revision.value
  return [{ label: fileName.value }, ...(session.value?.location() ?? [])]
})
const currentId = computed(() => { void revision.value; return session.value?.currentId() ?? null })
const outlineEntries = computed<OutlineEntry[]>(() => {
  void revision.value
  return isOutlineOpen.value ? session.value?.outline() ?? [] : []
})
// The zoom panel and its keys: on the canvas, where the open view zooms (a decision table does not).
const isZoomPanelShown = computed(() => view.value === 'visual' && zoomLevel.value !== null)
const modes = computed<readonly WorkspaceMode[]>(() => session.value?.modes ?? [])
const overlay = computed(() => session.value?.overlay ?? null)
const canGoBack = computed(() => { void revision.value; return !!session.value?.canGoBack?.() })
// The outline opens right of the palette; over the source, which has none, at the left edge. The source then starts
// right of it.
const outlineLeft = computed(() => (view.value === 'source' ? ISLAND_GAP : paletteRight.value) + ISLAND_GAP)
// The right edge of the islands on the left of the canvas, the palette and the open outline: a DRD's name box sits
// right of them.
const leftIslandsRight = computed(() => paletteRight.value + (isOutlineOpen.value ? ISLAND_GAP + OUTLINE_WIDTH : 0))
const hasEdits = computed(() => props.file.hasUnsavedEdits.value)
const isWriting = computed(() => props.file.saving.value)
const target = computed(() => props.file.target.value)
const conflict = computed(() => saving?.conflict.value ?? null)
const isAskingWhere = computed(() => saving?.isAskingWhere.value ?? false)
const isDialogOpen = computed(() => !!conflict.value || isAskingWhere.value)

// The Save slot's button, or null for a quiet state.
const saveButton = computed<{ label: string; title: string } | null>(() => {
  if (target.value) return hasEdits.value ? { label: 'Save', title: `Save to ${target.value.label} (${SAVE_KEYS})` } : null
  if (props.file.isNew) return { label: 'Save…', title: props.file.canWriteDeck.value ? 'Save as a new file' : 'Pick a file to save to' }
  return hasEdits.value ? { label: 'Save as…', title: 'This deck cannot write its files. Save a copy.' } : null
})

watch(() => props.open, (open) => { if (open) void openSession() }, { immediate: true })
// A closed dialog hands the keys back to the canvas.
watch(isDialogOpen, (open) => { if (!open) void nextTick(focusCanvas) })

async function openSession(): Promise<void> {
  const openRequest = ++latestOpenRequest
  isClosing = false
  openError.value = null
  view.value = 'visual'
  isOutlineOpen.value = false
  isMoreOpen.value = false
  isPropertiesOpen.value = !!props.propertiesPanelOpen
  modelerStylesheet?.attach()
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('keydown', onZoomKey, true)
  document.addEventListener('pointerdown', closeMoreOnOutsideClick, true)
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
  isOverlayShown.value = opened.overlay?.isShown() ?? false
  mode.value = props.openMode && opened.modes?.includes(props.openMode) ? props.openMode : 'model'
  opened.setMode?.(mode.value)
  zoomLevel.value = opened.zoom()
  watchSizes()
  await nextTick()
  keepIslandsFree()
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
  if (change === 'model') {
    void markEdit()
    if (view.value === 'source') void refreshSource()
  }
  if (change === 'mode') mode.value = session.value?.mode?.() ?? 'model'
  if (change === 'view' || change === 'mode') requestAnimationFrame(keepIslandsFree)
}

// The file is unsaved unless the edits lead back to it: an undone edit leaves the window as it opened.
async function markEdit(): Promise<void> {
  const current = session.value
  const editCheck = ++latestEditCheck
  let changes: string | null
  try {
    changes = await current!.exportChanges()
  } catch {
    return
  }
  if (editCheck === latestEditCheck && current === session.value) props.file.edited(changes ?? props.source)
}

// Fitting and zooming keep the islands on the left free: the visible palette and the outline right of it.
function keepIslandsFree(): void {
  const views = viewsRef.value
  const canvas = canvasRef.value
  if (!views || !canvas || !session.value) return
  const left = views.getBoundingClientRect().left
  const rights = palettes()
    .map(palette => palette.getBoundingClientRect())
    .filter(rect => rect.width > 0)
    .map(rect => rect.right - left)
  paletteRight.value = rights.length ? Math.max(...rights) : NO_PALETTE_INSET
  session.value.setLeftInset(leftIslandsRight.value)
}

function palettes(): HTMLElement[] {
  return [...(canvasRef.value?.querySelectorAll<HTMLElement>('.djs-palette') ?? [])]
}

// A new canvas size tells the modeler; a palette that changes its size (one that renders late) moves the islands.
function watchSizes(): void {
  if (typeof ResizeObserver === 'undefined' || !canvasRef.value) return
  let lastSize = ''
  canvasObserver = new ResizeObserver(([entry]) => {
    const size = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`
    if (size === lastSize || entry.contentRect.width === 0) return
    lastSize = size
    session.value?.resized?.()
  })
  canvasObserver.observe(canvasRef.value)
  paletteObserver = new ResizeObserver(() => keepIslandsFree())
  palettes().forEach(palette => paletteObserver!.observe(palette))
}

// A simulation shows on the canvas: switching to one leaves the source view.
function switchMode(next: WorkspaceMode): void {
  if (!session.value || next === mode.value) return
  mode.value = next
  session.value.setMode?.(next)
  if (next !== 'model') view.value = 'visual'
  revision.value++
  requestAnimationFrame(keepIslandsFree)
}

async function goBack(): Promise<void> {
  session.value?.hint(null)
  try {
    await session.value?.goBack?.()
  } catch (err) {
    console.error('Failed to go back:', err)
  }
  revision.value++
}

function toggleOverlay(): void {
  if (!overlay.value) return
  isOverlayShown.value = !isOverlayShown.value
  overlay.value.setShown(isOverlayShown.value)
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

// The toggle opens and closes it; ⌘K opens it with the filter focused.
function toggleOutline(withFilterFocused: boolean): void {
  if (!session.value) return
  if (!withFilterFocused && isOutlineOpen.value) return closeOutline()
  isOutlineOpen.value = true
  focusOutlineFilter.value = false
  if (withFilterFocused) void nextTick(() => { focusOutlineFilter.value = true })
  requestAnimationFrame(keepIslandsFree)
}

function closeOutline(): void {
  isOutlineOpen.value = false
  session.value?.hint(null)
  requestAnimationFrame(keepIslandsFree)
}

async function reveal(id: string): Promise<void> {
  session.value?.hint(null)
  try {
    await session.value?.reveal(id)
  } catch (err) {
    console.error(`Failed to reveal ${id}:`, err)
  }
  revision.value++
}

async function toggleSource(): Promise<void> {
  if (view.value === 'source') {
    view.value = 'visual'
    return
  }
  await refreshSource()
  view.value = 'source'
}

async function refreshSource(): Promise<void> {
  const sourceRead = ++latestSourceRead
  try {
    const text = await session.value?.exportSource()
    if (text !== undefined && sourceRead === latestSourceRead) sourceText.value = text
  } catch (err) {
    console.error(`Failed to read the ${sourceFormat.value} source:`, err)
  }
}

function closeMoreOnOutsideClick(event: PointerEvent): void {
  if (isMoreOpen.value && !moreRef.value?.contains(event.target as Node)) isMoreOpen.value = false
}

// The menu closes and the canvas takes the keys again; a dialog the action opens takes the focus from it.
function runFromMenu(action: () => unknown): void {
  isMoreOpen.value = false
  focusCanvas()
  void action()
}

async function exportImage(format: 'png' | 'svg'): Promise<void> {
  try {
    const svg = await session.value?.exportSvg()
    if (!svg) return toasts.show('info', 'This view has no image to export')
    if (format === 'svg') fileExport.value.downloadSvg(svg)
    else await fileExport.value.downloadPng(svg)
    const exported = `${fileName.value.replace(/\.[^.]+$/, '')}.${format}`
    toasts.show('success', `Exported ${exported}`, { emphasis: exported })
  } catch (err) {
    console.error('Export failed:', err)
    toasts.show('danger', 'The export failed')
  }
}

async function copySource(): Promise<void> {
  if (!session.value) return
  try {
    await fileExport.value.copy(await session.value.exportSource())
    toasts.show('success', `Copied the ${sourceFormat.value} of ${fileName.value}`, { emphasis: fileName.value })
  } catch (err) {
    console.error('Copy failed:', err)
    toasts.show('danger', 'The clipboard is not available')
  }
}

async function copyText(text: string, done: string): Promise<void> {
  try {
    await fileExport.value.copy(text)
    toasts.show('success', done)
  } catch {
    toasts.show('danger', 'The clipboard is not available')
  }
}

// The source Save writes: the open modeler's, edits included. Null once the window is closed.
function sourceOfOpenModeler(): (() => Promise<string>) | null {
  const current = session.value
  return current ? () => current.exportSource() : null
}

// ⌘S and Save: write to the target; without one, Save behaves as Save as. Off, a toast says that the edits stay in memory.
function save(): void {
  if (!saving) {
    toasts.show('info', `Saving is off on this slide: your edits stay until you reload the deck. Copy ${sourceFormat.value} in More keeps them.`)
    return
  }
  const sourceOf = sourceOfOpenModeler()
  if (sourceOf && !isWriting.value) void saving.save(sourceOf)
}

function saveAs(): void {
  if (!saving) return save()
  const sourceOf = sourceOfOpenModeler()
  if (sourceOf && !isWriting.value) void saving.saveAs(sourceOf)
}

function saveToDeck(path: string): void {
  const sourceOf = sourceOfOpenModeler()
  if (!saving || !sourceOf) return
  const prop = `${props.notation.filePathProp}="/${path}"`
  void saving.saveToDeck(path, sourceOf, { label: 'Copy prop', run: () => void copyText(prop, 'Copied the prop') })
}

function saveToComputer(name: string): void {
  const sourceOf = sourceOfOpenModeler()
  if (saving && sourceOf) void saving.saveToComputer(name, sourceOf)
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
  latestEditCheck++
  document.removeEventListener('keydown', onKeyDown)
  document.removeEventListener('keydown', onZoomKey, true)
  document.removeEventListener('pointerdown', closeMoreOnOutsideClick, true)
  canvasObserver?.disconnect()
  canvasObserver = null
  paletteObserver?.disconnect()
  paletteObserver = null
  session.value?.destroy()
  session.value = null
  zoomLevel.value = null
  mode.value = 'model'
  isOutlineOpen.value = false
  isMoreOpen.value = false
  view.value = 'visual'
  modelerStylesheet?.detach()
  toasts.clear()
  dismissConflict()
  saving?.stopAskingWhere()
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
// stroke and keeps the slide in place. Esc closes an open dialog first (its own capture listener), then the More menu,
// the outline and the source view, then the window.
function onKeyDown(event: KeyboardEvent): void {
  event.stopPropagation()
  const command = (event.metaKey || event.ctrlKey) && !event.altKey
  // ⌘S never opens the browser's "Save page" while the window is open.
  if (command && event.key.toLowerCase() === 's') {
    event.preventDefault()
    if (isDialogOpen.value) return
    if (event.shiftKey) saveAs()
    else save()
    return
  }
  if (isDialogOpen.value) return
  if (command && !event.shiftKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    toggleOutline(true)
    return
  }
  if (event.key !== 'Escape' || event.defaultPrevented || modelerUsesEscape()) return
  if (isMoreOpen.value) isMoreOpen.value = false
  else if (isOutlineOpen.value) closeOutline()
  else if (view.value === 'source') view.value = 'visual'
  else if (!isTyping(event.target)) void done()
}

// The zoom keys act once, on the panel's steps: this capture listener runs before diagram-js, which knows ⌘+, ⌘− and ⌘0
// itself (on its focused canvas, with steps of its own), and before the slide. While the panel shows, the browser never
// zooms the page, also at the panel's limits. While typing, under a dialog and where no panel shows (a decision table,
// the source view), the keys stay the browser's; ⇧1 then types `!`.
function onZoomKey(event: KeyboardEvent): void {
  const shortcut = zoomShortcutOf(event)
  if (!shortcut || isDialogOpen.value || isTyping(event.target)) return
  event.stopPropagation()
  if (!isZoomPanelShown.value) return
  event.preventDefault()
  if (shortcut === 'zoom-in') zoomBy(1)
  else if (shortcut === 'zoom-out') zoomBy(-1)
  else if (shortcut === 'zoom-to-100') session.value?.zoomTo(1)
  else session.value?.fit()
}

onUnmounted(close)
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

/* The deck's own code chips stay out of the window's chrome. */
.diagram-workspace code {
  padding: 0;
  color: inherit;
  background: none;
  border: 0;
  border-radius: 0;
  font-family: var(--dj-font-mono);
  font-size: 0.95em;
}

.diagram-workspace .workspace-window {
  position: relative;
  /* A stacking context of its own: a renderer's palette never rises above a dialog over the window. */
  isolation: isolate;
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
.diagram-workspace .workspace-tool[aria-pressed="true"] .workspace-icon,
.diagram-workspace .workspace-tool[aria-expanded="true"] .workspace-icon {
  color: var(--dj-accent);
}

.diagram-workspace .workspace-tool[aria-pressed="true"],
.diagram-workspace .workspace-tool[aria-expanded="true"] {
  color: var(--dj-text);
  background: var(--dj-hover);
  box-shadow: inset 0 0 0 1px var(--dj-accent);
}

.diagram-workspace .workspace-tool:disabled {
  cursor: default;
  opacity: 0.5;
}

.diagram-workspace .workspace-modes {
  display: inline-flex;
  gap: 2px;
  height: 32px;
  padding: 2px;
  background: var(--dj-ground);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-modes button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text-muted);
  background: transparent;
  border: 0;
  border-radius: calc(var(--dj-radius-sm) - 2px);
  cursor: pointer;
  white-space: nowrap;
}

.diagram-workspace .workspace-modes button:hover {
  color: var(--dj-text);
}

.diagram-workspace .workspace-modes button[aria-pressed="true"] {
  color: var(--dj-text);
  background: var(--dj-raised);
  box-shadow: var(--dj-shadow-1);
  font-weight: 600;
}

.diagram-workspace .workspace-modes button[aria-pressed="true"] .workspace-icon {
  color: var(--dj-accent);
}

.diagram-workspace .workspace-modes button:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: -2px;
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

/* More: the menu drops down from its button, right-aligned. */
.diagram-workspace .workspace-more {
  position: relative;
}

.diagram-workspace .workspace-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 40;
  min-width: 220px;
  padding: 6px;
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-2);
}

.diagram-workspace .workspace-menu-head {
  padding: 6px 10px 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--dj-text-muted);
}

.diagram-workspace .workspace-menu button {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 34px;
  padding: 0 10px;
  font: inherit;
  color: var(--dj-text);
  text-align: left;
  white-space: nowrap;
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-menu button:hover:not(:disabled) {
  background: var(--dj-hover);
}

.diagram-workspace .workspace-menu button:hover:not(:disabled) .workspace-icon {
  color: var(--dj-accent);
}

.diagram-workspace .workspace-menu button:disabled {
  color: var(--dj-text-muted);
  cursor: default;
}

.diagram-workspace .workspace-menu button:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: -2px;
}

.diagram-workspace .workspace-menu-icon-gap {
  flex: none;
  width: 15px;
}

.diagram-workspace .workspace-kbd {
  margin-left: auto;
  padding-left: 16px;
  font: 400 12px/20px var(--dj-font-mono);
  color: var(--dj-text-muted);
}

.diagram-workspace .workspace-menu-foot {
  width: 290px;
  margin: 0;
  padding: 4px 12px 8px 35px;
  font-size: 12px;
  line-height: 17px;
  color: var(--dj-text-muted);
  white-space: normal;
}

.diagram-workspace .workspace-menu-foot code {
  font: 400 12px/17px var(--dj-font-mono);
  color: var(--dj-text);
}

.diagram-workspace .workspace-menu-divider {
  height: 1px;
  margin: 6px 4px;
  background: var(--dj-line);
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

/* The source view covers the canvas; it keeps its size, so fitting and revealing still work underneath. */
.diagram-workspace .workspace-canvas.is-covered,
.diagram-workspace .workspace-canvas.is-covered * {
  visibility: hidden !important;
}

/* The bottom-left row of islands, from the palette's left edge to the zoom panel: the Boundaries chip at its natural
   width, then the slot's islands (a Simulate button, the data pill in the room that is left; the pill measures it). The
   row is a layer over the whole canvas, so an island can also place a panel against the canvas; the layer and the slot's
   host leave the canvas clickable, each slot island takes pointer events back for itself. */
.diagram-workspace .workspace-bottom-left {
  position: absolute;
  inset: 0;
  z-index: 15;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 12px calc(var(--workspace-corner-right) + 168px) 12px 12px;
  pointer-events: none;
}

.diagram-workspace .workspace-bottom-left > .workspace-chip {
  pointer-events: auto;
}

.diagram-workspace .workspace-data-host {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.diagram-workspace .workspace-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text-muted);
  background: color-mix(in srgb, var(--dj-raised) 88%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-1);
  cursor: pointer;
}

.diagram-workspace .workspace-chip:hover {
  color: var(--dj-text);
  background: var(--dj-hover);
}

.diagram-workspace .workspace-chip[aria-pressed="true"] {
  color: var(--dj-text);
}

.diagram-workspace .workspace-chip[aria-pressed="true"] .workspace-icon {
  color: var(--dj-accent);
}

.diagram-workspace .workspace-chip:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

/* The bottom-right corner: the zoom panel, left of the bpmn.io mark where the modeler draws one (8px between them). */
.diagram-workspace .workspace-views {
  --workspace-corner-right: 12px;
}

.diagram-workspace .workspace-views:has(.bjs-powered-by) {
  --workspace-corner-right: 67px;
}

.diagram-workspace .workspace-zoom {
  position: absolute;
  right: var(--workspace-corner-right);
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

/* The DRD's name box: an island right of the palette. dmn-js edits name and id in place. */
.diagram-workspace .workspace-canvas .dmn-drd-container .dmn-definitions {
  top: 12px;
  left: calc(var(--workspace-islands-right, 4px) + 8px);
  padding: 6px 12px;
  font-family: var(--dj-font);
  color: var(--dj-text);
  background: color-mix(in srgb, var(--dj-raised) 84%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-1);
}

/* Name and id keep their place while hovered or edited: dmn-js adds a border and padding there. */
.diagram-workspace .workspace-canvas .dmn-drd-container .dmn-definitions > [contenteditable] {
  margin: 0 -3px;
  padding: 0 2px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-canvas .dmn-drd-container .dmn-definitions > [contenteditable]:hover,
.diagram-workspace .workspace-canvas .dmn-drd-container .dmn-definitions > [contenteditable]:focus {
  background: var(--dj-surface);
  border-color: var(--dj-line);
}

/* An id dmn-js rejects (invalid or taken). */
.diagram-workspace .workspace-canvas .dmn-drd-container .dmn-definitions > .dmn-definitions-error {
  background: var(--dj-danger-surface);
  border-color: var(--dj-danger);
}

.diagram-workspace .workspace-canvas .dmn-drd-container .dmn-definitions .dmn-definitions-name {
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
}

.diagram-workspace .workspace-canvas .dmn-drd-container .dmn-definitions .dmn-definitions-id {
  font-family: var(--dj-font);
  font-size: 11px;
  line-height: 16px;
  color: var(--dj-text-muted);
}

.diagram-workspace .workspace-canvas .djs-palette .highlighted-entry {
  color: var(--dj-accent) !important;
  background: var(--dj-hover);
  box-shadow: inset 0 0 0 2px var(--dj-accent);
}

/* The bpmn.io mark (visible and unaltered: the bpmn.io licence) at the right edge, centred on the bottom row; the zoom
   panel sits left of it. bpmn-js and dmn-js place it inline. */
.diagram-workspace .workspace-canvas .bjs-powered-by {
  top: auto !important;
  left: auto !important;
  right: 14px !important;
  bottom: 28px !important;
  display: flex;
  transform: translateY(50%) scale(0.85);
  transform-origin: right center;
}

.diagram-workspace .djs-parent {
  --element-selected-outline-stroke-color: var(--dj-accent);
}

/* Hovering a row in the outline: a dashed ring (the selection is solid, a marked path recolours the shape). */
.diagram-workspace .workspace-hint-ring {
  fill: none;
  stroke: var(--dj-accent);
  stroke-width: 2px;
  stroke-dasharray: 5 4;
  pointer-events: none;
}

.diagram-workspace .djs-container svg:focus,
.diagram-workspace .djs-container:focus {
  outline: none;
}

/* A decision table fills the canvas and scrolls inside it, above the bottom row (12 + 32 + 12): the bpmn.io mark and
   the data pill never lie on a rule. */
.diagram-workspace .workspace-canvas .dmn-decision-table-container,
.diagram-workspace .workspace-canvas .dmn-literal-expression-container {
  position: absolute;
  inset: 0;
  overflow: auto;
  padding: 24px 24px 56px;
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
