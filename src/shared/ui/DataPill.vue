<template>
  <div
    v-if="isShown"
    ref="anchorRef"
    class="data-pill-anchor"
    :class="`data-pill--${props.placement}`"
    :style="roomStyle"
    @focusout="closeOnFocusLeaving"
  >
    <div v-if="!isOpen" ref="pillRef" class="data-pill" role="group" aria-label="Data">
      <span class="data-pill-icon" title="Data"><WorkspaceIcon name="sliders-horizontal" :size="iconSize" /></span>

      <slot v-if="$slots.lead" name="lead" />
      <template v-else>
        <span v-if="props.scenarios.length" class="data-pill-select data-pill-scenario">
          <select aria-label="Scenario" :value="props.scenarioId" @change="selectScenario">
            <option v-for="scenario in props.scenarios" :key="scenario.id" :value="scenario.id">{{ scenario.label }}</option>
          </select>
          <WorkspaceIcon name="chevron-down" :size="chevronSize" />
        </span>
        <span v-if="props.scenarios.length && inlineFields.length" class="data-pill-separator"></span>

        <div
          v-for="(field, index) in inlineFields"
          :key="field.name"
          class="data-pill-var"
          :data-name="field.name"
          :hidden="index >= shownCount"
        >
          <span class="data-pill-name" :title="field.hint">{{ field.label }}</span>
          <DataFieldControl :field="field" @update="(value) => emit('update', field.name, value)" />
          <span v-if="field.changed" class="data-pill-dot" title="Changed from the scenario"></span>
        </div>

        <template v-if="hiddenCount > 0">
          <span v-if="props.scenarios.length || shownCount > 0" class="data-pill-separator data-pill-separator--more"></span>
          <button type="button" class="data-pill-more" title="All data" aria-expanded="false" @click="open">
            {{ shownCount > 0 ? `+${hiddenCount}` : `${hiddenCount} ${hiddenCount === 1 ? 'input' : 'inputs'}` }}
            <span v-if="hiddenChanged" class="data-pill-dot" aria-hidden="true"></span>
          </button>
        </template>
        <span v-if="!props.fields.length && props.emptyNote" class="data-pill-note">{{ props.emptyNote }}</span>
      </template>

      <span v-if="props.notice" class="data-pill-notice" role="status" :title="props.notice">{{ props.notice }}</span>
    </div>

    <div v-else class="data-pill-drawer" role="dialog" aria-label="Data">
      <div class="data-pill-drawer-head">
        <span class="data-pill-icon" title="Data"><WorkspaceIcon name="sliders-horizontal" :size="iconSize" /></span>
        <span v-if="props.scenarios.length" class="data-pill-select data-pill-scenario">
          <select aria-label="Scenario" :value="props.scenarioId" @change="selectScenario">
            <option v-for="scenario in props.scenarios" :key="scenario.id" :value="scenario.id">{{ scenario.label }}</option>
          </select>
          <WorkspaceIcon name="chevron-down" :size="chevronSize" />
        </span>
        <span class="data-pill-gap"></span>
        <button v-if="isAnyChanged" type="button" class="data-pill-reset" @click="emit('reset')">
          <WorkspaceIcon name="rotate-ccw" :size="chevronSize" />Reset
        </button>
        <button type="button" class="data-pill-collapse" aria-label="Collapse" title="Collapse (Esc)" @click="close">
          <WorkspaceIcon name="chevron-down" :size="iconSize" />
        </button>
      </div>
      <div class="data-pill-rows">
        <div v-for="field in props.fields" :key="field.name" class="data-pill-row" :data-name="field.name">
          <span class="data-pill-name" :title="field.hint">
            <span class="data-pill-name-text">{{ field.label }}</span>
            <span v-if="field.changed" class="data-pill-dot" title="Changed from the scenario"></span>
          </span>
          <DataFieldControl :field="field" wide @update="(value) => emit('update', field.name, value)" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onUnmounted, ref, useSlots, watch } from 'vue'
import type { DataField, DataScenario } from '../lib/dataPill'
import { PillRoom } from '../lib/PillRoom'
import DataFieldControl from './DataFieldControl.vue'
import WorkspaceIcon from './workspace/WorkspaceIcon.vue'

// At most this many inputs sit in the collapsed pill; on a tile only when all of them fit.
const INLINE_CAP = { tile: 2, workspace: 3 } as const
// Above the drawer stays room for the Open button (inset, 22px, gap): the drawer never covers it.
const TILE_OPEN_RESERVE = 38
// The `+N` button with its separator, in em of the pill's text.
const MORE_WIDTH_EM = 3.6

const props = withDefaults(defineProps<{
  fields: readonly DataField[]
  // The inputs that may sit in the pill, in this order; 'none' shows only the count.
  inline: readonly string[] | 'none'
  scenarios?: readonly DataScenario[]
  scenarioId?: string
  emptyNote?: string
  // A problem with the data itself, e.g. a scenario file that cannot be loaded.
  notice?: string | null
  // The bottom-left row it sits in: the tile's (inside the tile), or the workspace canvas's (below the palette).
  placement?: 'tile' | 'workspace'
}>(), {
  scenarios: () => [],
  scenarioId: '',
  notice: null,
  placement: 'tile',
})

const emit = defineEmits<{
  update: [name: string, value: unknown]
  scenario: [id: string]
  reset: []
}>()

const slots = useSlots()
// On a tile the pill tells the tile how much of its bottom it takes, so the diagram fits above it.
const pillRoom = props.placement === 'tile' ? inject(PillRoom.key, null) : null
const anchorRef = ref<HTMLDivElement | null>(null)
const pillRef = ref<HTMLDivElement | null>(null)
const isOpen = ref(false)
const fittingCount = ref(Number.POSITIVE_INFINITY)
const roomWidth = ref<number | null>(null)
const roomHeight = ref<number | null>(null)

const isShown = computed(() => props.fields.length > 0 || props.scenarios.length > 0 || !!slots.lead || !!props.notice || !!props.emptyNote)
const iconSize = computed(() => (props.placement === 'tile' ? 12 : 14))
const chevronSize = computed(() => (props.placement === 'tile' ? 8 : 11))

const inlineFields = computed(() => {
  if (props.inline === 'none') return []
  const named = props.inline
    .map(name => props.fields.find(field => field.name === name))
    .filter((field): field is DataField => field !== undefined)
  const cap = INLINE_CAP[props.placement]
  if (props.placement === 'tile') return named.length <= cap ? named : []
  return named.slice(0, cap)
})
const shownCount = computed(() => Math.min(fittingCount.value, inlineFields.value.length))
const hiddenCount = computed(() => props.fields.length - shownCount.value)
const hiddenChanged = computed(() => {
  const shown = new Set(inlineFields.value.slice(0, shownCount.value).map(field => field.name))
  return props.fields.some(field => field.changed && !shown.has(field.name))
})
const isAnyChanged = computed(() => props.fields.some(field => field.changed))
const roomStyle = computed(() => ({
  '--data-pill-room': roomWidth.value === null ? undefined : `${roomWidth.value}px`,
  '--data-pill-room-height': roomHeight.value === null ? undefined : `${roomHeight.value}px`,
}))

function selectScenario(event: Event): void {
  emit('scenario', (event.target as HTMLSelectElement).value)
}

function open(): void {
  isOpen.value = true
}

function close(): void {
  isOpen.value = false
  fitInlineControls()
}

// Which inline controls fit completely next to the scenario, measured on every change and resize: never cut off,
// never wider than the room the row leaves it (the anchor takes what the islands before it leave).
async function fitInlineControls(): Promise<void> {
  await nextTick()
  const anchor = anchorRef.value
  // Not laid out yet (a preloaded, hidden slide): measure again once the row has a width.
  if (!anchor || anchor.clientWidth === 0) return
  const width = anchor.clientWidth
  roomWidth.value = width
  // The drawer grows up from the row's bottom, the anchor's, up to below Open.
  roomHeight.value = props.placement === 'tile' ? anchor.offsetTop + anchor.offsetHeight - TILE_OPEN_RESERVE : null
  const pill = pillRef.value
  if (!pill) return
  // Only the collapsed pill counts: the drawer opens over the diagram.
  if (pillRoom) {
    pillRoom.measure(anchor)
    measuredAnchor = anchor
  }
  anchor.classList.add('is-measuring')
  const full = pill.offsetWidth
  const widths = [...pill.querySelectorAll<HTMLElement>('.data-pill-var')].map(row => row.offsetWidth)
  const style = getComputedStyle(pill)
  anchor.classList.remove('is-measuring')
  const gap = Number.parseFloat(style.columnGap) || 0
  const moreWidth = MORE_WIDTH_EM * (Number.parseFloat(style.fontSize) || 9)
  const needed = (count: number) => full
    - widths.slice(count).reduce((sum, rowWidth) => sum + rowWidth + gap, 0)
    + (count < props.fields.length ? moreWidth + gap : 0)
  let count = widths.length
  while (count > 0 && needed(count) > width) count--
  // A tile shows its inputs inline only all together: one of two reads as if the other were missing.
  fittingCount.value = props.placement === 'tile' && count < widths.length ? 0 : count
}

// Esc and a click outside close the drawer first; the workspace closes only once it is closed. A dialog opened over
// the drawer (Save as) takes its Esc first.
function closeOnEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !isOpen.value) return
  const dialog = (event.target as Element | null)?.closest?.('[role="dialog"]')
  const anchor = anchorRef.value
  if (dialog && anchor && !anchor.contains(dialog) && !dialog.contains(anchor)) return
  close()
  event.stopImmediatePropagation()
}

// The keyboard's outside click: the focus moves on to something outside (Tab past the drawer, Enter on Open).
function closeOnFocusLeaving(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if (isOpen.value && next && !anchorRef.value?.contains(next)) close()
}

function closeOnOutsideClick(event: PointerEvent): void {
  if (isOpen.value && !anchorRef.value?.contains(event.target as Node)) close()
}

// The anchor the tile's room was last measured from; it goes with the pill.
let measuredAnchor: HTMLElement | null = null
function releaseRoom(): void {
  if (measuredAnchor) pillRoom?.release(measuredAnchor)
  measuredAnchor = null
}

// The anchor takes the row's room: its width changes with the tile and with the islands before it (a Simulate button's
// controls appearing), the drawer's height with the row's (the tile's) height.
let resizeObserver: ResizeObserver | null = null
function observeRoom(): void {
  resizeObserver?.disconnect()
  const anchor = anchorRef.value
  if (typeof ResizeObserver === 'undefined' || !anchor) return
  resizeObserver = new ResizeObserver(() => { fitInlineControls() })
  resizeObserver.observe(anchor)
  if (anchor.parentElement) resizeObserver.observe(anchor.parentElement)
}

onMounted(() => {
  observeRoom()
  fitInlineControls()
  document.addEventListener('keydown', closeOnEscape, true)
  document.addEventListener('pointerdown', closeOnOutsideClick, true)
})
onUnmounted(() => {
  releaseRoom()
  resizeObserver?.disconnect()
  document.removeEventListener('keydown', closeOnEscape, true)
  document.removeEventListener('pointerdown', closeOnOutsideClick, true)
})
watch(isShown, async (shown) => {
  if (!shown) {
    releaseRoom()
    return
  }
  await nextTick()
  observeRoom()
})
watch(() => [
  props.fields.map(field => `${field.name}:${field.kind}:${field.text ?? ''}:${field.changed}`).join('|'),
  props.inline,
  props.scenarioId,
  props.scenarios.length,
  props.notice,
], fitInlineControls)
watch(() => props.fields.length, (count) => {
  if (count === 0) isOpen.value = false
})
</script>

<style>
/* The data pill: an island of the bottom-left row inside the tile, the same island in the workspace's row below the
   palette. Its anchor takes the room the row leaves (the pill and the drawer start at its left edge); only the pill and
   the drawer take clicks. Collapsed it holds the scenario and the inputs that fit; one expand opens the drawer with every
   input. Sizes are in em of the anchor's text (10px on a tile, 13px in the workspace), so both placements share them. */
.data-pill-anchor {
  flex: 1 1 0;
  pointer-events: none;
  --data-pill-height: 22px;
  --data-pill-radius: var(--dj-radius-sm);
  --data-pill-glass: color-mix(in srgb, var(--dj-raised) 88%, transparent);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  font-family: var(--dj-font);
  font-size: 10px;
  line-height: 1.4;
  color: var(--dj-text);
  text-align: left;
  -webkit-font-smoothing: antialiased;
}

.data-pill-anchor *,
.data-pill-anchor *::before,
.data-pill-anchor *::after {
  box-sizing: border-box;
}

.data-pill-anchor > * {
  pointer-events: auto;
}

.data-pill-anchor.data-pill--workspace {
  --data-pill-height: 32px;
  --data-pill-radius: var(--dj-radius-md);
  font-size: 13px;
}

/* Measured at its natural width, out of the row's flex for the moment. */
.data-pill-anchor.is-measuring {
  flex: none !important;
  width: max-content !important;
}

.data-pill-anchor.is-measuring .data-pill-var {
  display: flex !important;
}

.data-pill-anchor.is-measuring .data-pill-more,
.data-pill-anchor.is-measuring .data-pill-separator--more {
  display: none !important;
}

/* Collapsed: one row as high as the Open button. */
.data-pill-anchor .data-pill {
  display: flex;
  align-items: center;
  gap: 0.15em;
  max-width: 100%;
  min-width: 0;
  height: var(--data-pill-height);
  padding: 0 0.25em 0 0;
  font-size: 0.9em;
  font-weight: 500;
  white-space: nowrap;
  background: var(--data-pill-glass);
  backdrop-filter: blur(10px);
  border: 1px solid var(--dj-line);
  border-radius: var(--data-pill-radius);
  box-shadow: var(--dj-shadow-1);
}

.data-pill-anchor.data-pill--workspace .data-pill {
  font-size: 12.5px;
  padding-right: 4px;
}

.data-pill-anchor .data-pill-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.45em;
  height: 100%;
  color: var(--dj-accent);
}

.data-pill-anchor.data-pill--workspace .data-pill-icon {
  width: 30px;
}

.data-pill-anchor .data-pill-separator {
  flex: none;
  width: 1px;
  height: 1.1em;
  margin: 0 0.3em;
  background: var(--dj-line);
}

.data-pill-anchor .data-pill-var {
  flex: none;
  display: flex;
  align-items: center;
  align-self: stretch;
  gap: 0.4em;
  padding: 0 0.15em;
}

/* Inline inputs keep half an em apart (as padding, so the fit measurement includes it). */
.data-pill-anchor .data-pill-var + .data-pill-var {
  padding-left: 0.65em;
}

.data-pill-anchor .data-pill-var[hidden] {
  display: none;
}

.data-pill-anchor .data-pill-name {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  min-width: 0;
  font-size: 0.95em;
  font-weight: 400;
  color: var(--dj-text-muted);
  white-space: nowrap;
}

.data-pill-anchor .data-pill-name-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.data-pill-anchor .data-pill-dot {
  flex: none;
  display: inline-block;
  width: 0.45em;
  height: 0.45em;
  border-radius: 50%;
  background: var(--dj-accent);
}

/* A select without the native box: the value, a small chevron, a hairline on hover. */
.data-pill-anchor .data-pill-select {
  position: relative;
  display: inline-flex;
  align-items: center;
  align-self: stretch;
  min-width: 0;
}

.data-pill-anchor .data-pill-select select {
  -webkit-appearance: none;
  appearance: none;
  height: 100%;
  min-width: 4em;
  max-width: 100%;
  /* As wide as the chosen scenario, not the longest one (where the browser supports it). */
  field-sizing: content;
  padding: 0 1.25em 0 0.3em;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text);
  text-overflow: ellipsis;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.data-pill-anchor .data-pill-select select option {
  color: var(--dj-text);
  background: var(--dj-raised);
}

.data-pill-anchor .data-pill-select select:hover {
  border-color: var(--dj-contour);
}

.data-pill-anchor .data-pill-select select:focus-visible,
.data-pill-anchor button:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: -2px;
}

.data-pill-anchor .data-pill-select .workspace-icon {
  position: absolute;
  right: 0.3em;
  pointer-events: none;
  color: var(--dj-text-muted);
}

.data-pill-anchor .data-pill-scenario {
  flex: 0 1 auto;
  max-width: 18em;
}

/* The count is quiet text: `5 inputs`, or `+3` next to inline controls. */
.data-pill-anchor .data-pill-more {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  height: 100%;
  min-width: 2.45em;
  padding: 0 0.45em;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text-muted);
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.data-pill-anchor .data-pill-more:hover {
  color: var(--dj-text);
  background: var(--dj-hover);
}

.data-pill-anchor .data-pill-note,
.data-pill-anchor .data-pill-notice {
  flex: 0 1 auto;
  min-width: 0;
  padding: 0 0.45em;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--dj-text-muted);
}

.data-pill-anchor .data-pill-notice {
  color: var(--dj-danger);
}

/* Buttons a lead (e.g. DMN's "pick a decision") puts into the pill. */
.data-pill-anchor .data-pill-button {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: calc(100% - 4px);
  padding: 0 0.6em;
  font: inherit;
  color: var(--dj-text);
  background: transparent;
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.data-pill-anchor .data-pill-button:hover {
  background: var(--dj-hover);
}

/* Expanded: the drawer grows upward from the pill's corner over the lower part of the diagram. */
.data-pill-anchor .data-pill-drawer {
  display: flex;
  flex-direction: column;
  width: min(35em, var(--data-pill-room, 35em));
  max-height: var(--data-pill-room-height, 46vh);
  overflow: hidden;
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  border-radius: var(--data-pill-radius);
  box-shadow: var(--dj-shadow-2);
  transform-origin: bottom left;
  animation: data-pill-grow 180ms var(--dj-ease);
}

.data-pill-anchor.data-pill--workspace .data-pill-drawer {
  width: min(520px, var(--data-pill-room, 520px));
}

@keyframes data-pill-grow {
  from { opacity: 0; transform: scale(0.94) translateY(6px); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  .data-pill-anchor .data-pill-drawer { animation: none; }
}

.data-pill-anchor .data-pill-drawer-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.2em;
  height: 2.9em;
  padding: 0 0.3em 0 0;
  font-size: 0.9em;
  font-weight: 500;
  border-bottom: 1px solid var(--dj-line);
}

.data-pill-anchor.data-pill--workspace .data-pill-drawer-head {
  height: 36px;
  font-size: 12.5px;
}

.data-pill-anchor .data-pill-drawer-head .data-pill-select {
  height: 2.2em;
  align-self: center;
}

.data-pill-anchor .data-pill-gap {
  flex: 1 1 0;
}

.data-pill-anchor .data-pill-reset,
.data-pill-anchor .data-pill-collapse {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35em;
  height: 2.2em;
  min-width: 2.2em;
  padding: 0 0.35em;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text);
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.data-pill-anchor .data-pill-reset {
  color: var(--dj-accent);
}

.data-pill-anchor .data-pill-reset:hover,
.data-pill-anchor .data-pill-collapse:hover {
  background: var(--dj-hover);
}

/* Label-left rows of about 21px, the controls in a fixed column. */
.data-pill-anchor .data-pill-rows {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15.5em, 1fr));
  align-content: start;
  gap: 0 1.4em;
  padding: 0.3em 0.8em 0.5em;
  font-size: 0.9em;
  font-weight: 500;
}

.data-pill-anchor.data-pill--workspace .data-pill-rows {
  font-size: 12.5px;
}

.data-pill-anchor .data-pill-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6em;
  min-width: 0;
  min-height: 2.3em;
}

.data-pill-anchor .data-pill-row .data-pill-name {
  flex: 0 1 auto;
  font-size: 1em;
}

.data-pill-anchor .data-pill-row > .data-control {
  flex: none;
  width: 8.4em;
}
</style>
