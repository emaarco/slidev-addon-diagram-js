<template>
  <button
    ref="buttonRef"
    type="button"
    class="simulation-switch"
    :class="placementClass"
    :aria-pressed="props.active"
    :title="title"
    :aria-label="props.active ? 'Stop simulating' : 'Simulate'"
    @click="emit('toggle')"
  >
    <WorkspaceIcon :name="props.active ? 'square' : 'play'" :size="props.placement === 'tile' ? 10 : 14" />{{ props.active ? 'Stop' : 'Simulate' }}
  </button>
  <span v-if="props.active" class="simulation-frame" :class="[placementClass, { 'is-paused': props.paused }]" aria-hidden="true"></span>
</template>

<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref } from 'vue'
import { PillRoom } from '../lib/PillRoom'
import WorkspaceIcon from './workspace/WorkspaceIcon.vue'

// Simulate / Stop, first in the bottom-left row of a tile and of the workspace, for every simulation (the BPMN token
// simulation, a DMN decision): an island of its own, never inside another. While on, a 2px accent frame lines the view.
const props = withDefaults(defineProps<{
  active: boolean
  placement?: 'tile' | 'workspace'
  // A paused run mutes the frame.
  paused?: boolean
  // The key that switches it, named in the title where the modeler takes it (the workspace).
  shortcut?: string | null
}>(), {
  placement: 'tile',
  paused: false,
  shortcut: null,
})

const emit = defineEmits<{ toggle: [] }>()

const buttonRef = ref<HTMLButtonElement | null>(null)
const placementClass = computed(() => `simulation--${props.placement}`)
const title = computed(() => {
  const label = props.active ? 'Stop simulating' : 'Simulate'
  return props.shortcut ? `${label} (${props.shortcut})` : label
})

// On a tile the button takes its room at the bottom, so the diagram fits above it even without another island.
const pillRoom = props.placement === 'tile' ? inject(PillRoom.key, null) : null
let measuredButton: HTMLButtonElement | null = null
let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  const button = buttonRef.value
  if (!pillRoom || !button) return
  measuredButton = button
  pillRoom.measure(button)
  // A preloaded slide lays the tile out later: measure again once the button has its size.
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => pillRoom.measure(button))
    resizeObserver.observe(button)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  if (measuredButton) pillRoom?.release(measuredButton)
})

defineExpose({ button: buttonRef })
</script>

<style>
/* Off it is glass with an accent play icon, on it is filled: on and off differ at a glance. Tile 22px (one family with
   Open and the data pill), workspace 32px. */
.dj-scope .simulation-switch {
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

.dj-scope .simulation-switch .workspace-icon {
  color: var(--dj-accent);
  fill: currentColor;
}

.dj-scope .simulation-switch:hover {
  background: var(--dj-hover);
}

.dj-scope .simulation-switch[aria-pressed="true"] {
  color: var(--dj-on-accent);
  background: var(--dj-accent-fill);
  border-color: var(--dj-accent-fill);
}

.dj-scope .simulation-switch[aria-pressed="true"] .workspace-icon {
  color: var(--dj-on-accent);
}

.dj-scope .simulation-switch[aria-pressed="true"]:hover {
  background: color-mix(in srgb, var(--dj-accent-fill) 88%, #000000);
}

.dj-scope .simulation-switch:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

.dj-scope .simulation-switch.simulation--workspace {
  gap: 7px;
  height: 32px;
  padding: 0 14px 0 11px;
  font-size: 13px;
  border-radius: var(--dj-radius-md);
}

/* While on: a 2px accent frame inside the view (the row is a layer over the whole view); muted while paused. It never
   takes a click. */
.dj-scope .simulation-frame {
  position: absolute;
  inset: 0;
  z-index: 1;
  box-shadow: inset 0 0 0 2px var(--dj-accent);
  pointer-events: none;
}

.dj-scope .simulation-frame.simulation--tile {
  border-radius: calc(var(--diagram-js-tile-radius, var(--diagram-js-radius, 12px)) - 1px);
}

.dj-scope .simulation-frame.is-paused {
  box-shadow: inset 0 0 0 2px var(--dj-contour);
}
</style>
