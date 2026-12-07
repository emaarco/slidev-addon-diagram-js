<template>
  <button
    ref="switchRef"
    type="button"
    class="token-simulation-switch"
    :class="placementClass"
    :aria-pressed="isActive"
    :title="switchTitle"
    :aria-label="isActive ? 'Stop simulating' : 'Simulate'"
    @click="props.simulation.toggle()"
  >
    <WorkspaceIcon :name="isActive ? 'square' : 'play'" :size="iconSize" />{{ isActive ? 'Stop' : 'Simulate' }}
  </button>

  <div v-if="isActive" class="token-simulation-controls" :class="placementClass" role="group" aria-label="Simulation">
    <button
      type="button"
      class="token-simulation-play"
      :title="withKey(playLabel, playKey)"
      :aria-label="playLabel"
      @click="props.simulation.playPause()"
    >
      <WorkspaceIcon :name="isPlaying ? 'pause' : 'play'" :size="iconSize" />
    </button>
    <button
      type="button"
      :title="withKey('Reset', 'R')"
      aria-label="Reset"
      :disabled="!props.simulation.canReset.value"
      @click="props.simulation.reset()"
    >
      <WorkspaceIcon name="rotate-ccw" :size="iconSize" />
    </button>
    <button
      type="button"
      class="token-simulation-speed"
      :title="`Speed: ${speedLabel} (½× · 1× · 2×)`"
      :aria-label="`Speed ${speedLabel}`"
      @click="props.simulation.cycleSpeed()"
    >{{ speedLabel }}</button>
    <span class="token-simulation-divider"></span>
    <button
      type="button"
      :title="withKey('Log', 'L')"
      aria-label="Log"
      :aria-pressed="openPanel === 'log'"
      @click="props.simulation.togglePanel('log')"
    >
      <WorkspaceIcon name="scroll-text" :size="iconSize" />
    </button>
    <button
      v-if="props.simulation.hasVariables.value"
      type="button"
      title="Variables"
      aria-label="Variables"
      :aria-pressed="openPanel === 'variables'"
      @click="props.simulation.togglePanel('variables')"
    >
      <WorkspaceIcon name="braces" :size="iconSize" />
    </button>
  </div>

  <span v-if="isActive" class="token-simulation-frame" :class="[placementClass, { 'is-paused': props.simulation.paused.value }]" aria-hidden="true"></span>
  <TokenSimulationLog
    v-if="isActive && openPanel === 'log'"
    :trail="props.simulation.trail.value"
    :placement="props.placement"
    @close="props.simulation.closePanel()"
  />
  <TokenSimulationVariables
    v-else-if="isActive && openPanel === 'variables'"
    :simulation="props.simulation"
    :placement="props.placement"
    @close="props.simulation.closePanel()"
  />
</template>

<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref } from 'vue'
import { PillRoom } from '../../shared/lib/PillRoom'
import { isTyping } from '../../shared/lib/utils/isTyping'
import WorkspaceIcon from '../../shared/ui/workspace/WorkspaceIcon.vue'
import type { TokenSimulation } from '../TokenSimulation'
import TokenSimulationLog from './TokenSimulationLog.vue'
import TokenSimulationVariables from './TokenSimulationVariables.vue'

// The token simulation's part of the bottom-left row: Simulate / Stop, and while it is on its controls (▶/❚❚, reset,
// speed, the log, with data the variables) and a frame around the view. The plugin's own chrome is hidden (bpmn.css).
const props = withDefaults(defineProps<{
  simulation: TokenSimulation
  placement?: 'tile' | 'workspace'
}>(), {
  placement: 'tile',
})

const switchRef = ref<HTMLButtonElement | null>(null)
const isActive = computed(() => props.simulation.active.value)
const openPanel = computed(() => props.simulation.panel.value)
const isPlaying = computed(() => props.simulation.running.value && !props.simulation.paused.value)
const placementClass = computed(() => `token-simulation--${props.placement}`)
const iconSize = computed(() => (props.placement === 'tile' ? 10 : 14))
const speedLabel = computed(() => `${props.simulation.speed.value === 0.5 ? '½' : props.simulation.speed.value}×`)
// The keys work where the modeler takes them: in the workspace, on the focused canvas.
function withKey(title: string, key: string | null): string {
  return props.placement === 'workspace' && key ? `${title} (${key})` : title
}
const switchTitle = computed(() => withKey(isActive.value ? 'Stop simulating' : 'Simulate', 'T'))
const playLabel = computed(() => {
  if (!props.simulation.running.value) return 'Start at the start event'
  return props.simulation.paused.value ? 'Resume' : 'Pause'
})
// Space pauses and resumes a run; it does not start one.
const playKey = computed(() => (props.simulation.running.value ? 'Space' : null))

// On a tile the button takes its room at the bottom, so the diagram fits above it even without a data pill.
const pillRoom = props.placement === 'tile' ? inject(PillRoom.key, null) : null
let measuredButton: HTMLButtonElement | null = null
let resizeObserver: ResizeObserver | null = null

// In the workspace Esc closes the open panel before the window; a dialog over the window (Save as) and the data pill's
// open drawer in the same row take it first, and it does nothing while typing (the Variables' JSON editor).
function closePanelOnEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !openPanel.value || !isActive.value || isTyping(event)) return
  const dialog = (event.target as Element | null)?.closest?.('[role="dialog"]')
  if (dialog && switchRef.value && !dialog.contains(switchRef.value)) return
  if (switchRef.value?.parentElement?.querySelector('.data-pill-drawer')) return
  props.simulation.closePanel()
  event.stopImmediatePropagation()
}

onMounted(() => {
  const button = switchRef.value
  if (pillRoom && button) {
    measuredButton = button
    pillRoom.measure(button)
    // A preloaded slide lays the tile out later: measure again once the button has its size.
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => pillRoom.measure(button))
      resizeObserver.observe(button)
    }
  }
  if (props.placement === 'workspace') document.addEventListener('keydown', closePanelOnEscape, true)
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  if (measuredButton) pillRoom?.release(measuredButton)
  document.removeEventListener('keydown', closePanelOnEscape, true)
})
</script>

<style>
/* Simulate / Stop: an island of its own, first in the bottom-left row. Off it is glass with an accent play icon, on it
   is filled: on and off differ at a glance. Tile 22px (one family with Open and the data pill), workspace 32px. */
.dj-scope .token-simulation-switch {
  flex: none;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px 0 6px;
  font: 500 9.5px/1 var(--dj-font);
  color: var(--dj-text);
  white-space: nowrap;
  background: color-mix(in srgb, var(--dj-raised) 88%, transparent);
  backdrop-filter: blur(10px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  box-shadow: var(--dj-shadow-1);
  cursor: pointer;
  pointer-events: auto;
}

.dj-scope .token-simulation-switch .workspace-icon {
  color: var(--dj-accent);
  fill: currentColor;
}

.dj-scope .token-simulation-switch:hover {
  background: var(--dj-hover);
}

.dj-scope .token-simulation-switch[aria-pressed="true"] {
  color: var(--dj-on-accent);
  background: var(--dj-accent-fill);
  border-color: var(--dj-accent-fill);
}

.dj-scope .token-simulation-switch[aria-pressed="true"] .workspace-icon {
  color: var(--dj-on-accent);
}

.dj-scope .token-simulation-switch[aria-pressed="true"]:hover {
  background: color-mix(in srgb, var(--dj-accent-fill) 88%, #000000);
}

.dj-scope .token-simulation-switch.token-simulation--workspace {
  gap: 7px;
  height: 32px;
  padding: 0 14px 0 11px;
  font-size: 13px;
  border-radius: var(--dj-radius-md);
}

/* The run's controls: flat icon buttons like the zoom panel, hover only, no borders inside. */
.dj-scope .token-simulation-controls {
  flex: none;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 1px;
  height: 22px;
  padding: 0 2px;
  font: 600 9.5px/1 var(--dj-font);
  color: var(--dj-text);
  background: color-mix(in srgb, var(--dj-raised) 88%, transparent);
  backdrop-filter: blur(10px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  box-shadow: var(--dj-shadow-1);
  pointer-events: auto;
}

.dj-scope .token-simulation-controls button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 3px;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}

.dj-scope .token-simulation-controls button:hover:not(:disabled) {
  background: var(--dj-hover);
}

.dj-scope .token-simulation-controls button:disabled {
  color: var(--dj-contour);
  cursor: default;
}

.dj-scope .token-simulation-controls button[aria-pressed="true"] {
  color: var(--dj-accent);
  background: var(--dj-hover);
}

.dj-scope .token-simulation-controls button:focus-visible,
.dj-scope .token-simulation-switch:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

.dj-scope .token-simulation-controls .token-simulation-play {
  color: var(--dj-accent);
}

.dj-scope .token-simulation-controls .token-simulation-play .workspace-icon {
  fill: currentColor;
}

.dj-scope .token-simulation-controls .token-simulation-speed {
  min-width: 22px;
  font-variant-numeric: tabular-nums;
}

.dj-scope .token-simulation-divider {
  width: 1px;
  height: 10px;
  margin: 0 2px;
  background: var(--dj-line);
}

.dj-scope .token-simulation-controls.token-simulation--workspace {
  gap: 2px;
  height: 32px;
  padding: 0 4px;
  font-size: 12.5px;
  border-radius: var(--dj-radius-md);
}

.dj-scope .token-simulation-controls.token-simulation--workspace button {
  min-width: 24px;
  height: 24px;
  padding: 0 4px;
  border-radius: var(--dj-radius-sm);
}

.dj-scope .token-simulation-controls.token-simulation--workspace .token-simulation-speed {
  min-width: 32px;
}

.dj-scope .token-simulation-controls.token-simulation--workspace .token-simulation-divider {
  height: 14px;
  margin: 0 3px;
}

/* While the simulation is on: a 2px accent frame inside the view (the row is a layer over the whole view); muted while
   paused. It never takes a click. */
.dj-scope .token-simulation-frame {
  position: absolute;
  inset: 0;
  z-index: 1;
  box-shadow: inset 0 0 0 2px var(--dj-accent);
  pointer-events: none;
}

.dj-scope .token-simulation-frame.token-simulation--tile {
  border-radius: calc(var(--diagram-js-tile-radius, var(--diagram-js-radius, 12px)) - 1px);
}

.dj-scope .token-simulation-frame.is-paused {
  box-shadow: inset 0 0 0 2px var(--dj-contour);
}
</style>
