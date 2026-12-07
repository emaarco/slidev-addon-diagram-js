<template>
  <aside class="token-simulation-log" :class="`token-simulation-log--${props.placement}`" aria-label="Simulation log">
    <header class="token-simulation-log-head">
      <WorkspaceIcon name="scroll-text" :size="iconSize" />
      <span class="token-simulation-log-title">Simulation log</span>
      <button type="button" class="token-simulation-log-close" title="Close" aria-label="Close the log" @click="emit('close')">
        <WorkspaceIcon name="x" :size="iconSize" />
      </button>
    </header>
    <!-- Divs, not a list: a deck's list styles (bullets, sizes) must not reach the rows. -->
    <div v-if="props.trail.length" ref="rowsRef" class="token-simulation-log-rows" role="log">
      <div
        v-for="(step, index) in props.trail"
        :key="step.number"
        class="token-simulation-log-row"
        :class="{ 'is-current': index === props.trail.length - 1 }"
      >
        <span class="token-simulation-log-number">{{ step.number }}</span>
        <svg class="token-simulation-log-kind" viewBox="0 0 24 24" aria-hidden="true">
          <circle v-if="step.kind === 'event'" cx="12" cy="12" r="8" />
          <path v-else-if="step.kind === 'gateway'" d="M12 3 21 12 12 21 3 12Z" />
          <rect v-else x="3" y="6" width="18" height="12" rx="3" />
        </svg>
        <span class="token-simulation-log-name">{{ step.name }}</span>
        <span v-if="step.color" class="token-simulation-log-instance" :style="{ background: step.color }"></span>
      </div>
    </div>
    <div v-else class="token-simulation-log-empty">Nothing yet. ▶ starts at the start event.</div>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import WorkspaceIcon from '../../shared/ui/workspace/WorkspaceIcon.vue'
import type { TrailStep } from '../TokenSimulation'

// The run's log, docked right in the view: one row per step, the newest marked and in view.
const props = defineProps<{
  trail: readonly TrailStep[]
  placement: 'tile' | 'workspace'
}>()

const emit = defineEmits<{ close: [] }>()

const rowsRef = ref<HTMLDivElement | null>(null)
const iconSize = computed(() => (props.placement === 'tile' ? 10 : 14))

// Every step is a new trail (a long run keeps its length once it drops the oldest steps).
watch(() => props.trail, async () => {
  await nextTick()
  const rows = rowsRef.value
  if (rows) rows.scrollTop = rows.scrollHeight
}, { immediate: true })
</script>

<style>
.dj-scope .token-simulation-log {
  position: absolute;
  z-index: 2;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: var(--dj-font);
  line-height: 1.3;
  color: var(--dj-text);
  text-align: left;
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  box-shadow: var(--dj-shadow-3);
  pointer-events: auto;
}

/* On a tile below Open, above the bottom row; in the workspace above the zoom row. */
.dj-scope .token-simulation-log--tile {
  top: 36px;
  right: var(--diagram-js-tile-inset, 8px);
  bottom: 38px;
  width: 38%;
  font-size: 9px;
  border-radius: 8px;
}

.dj-scope .token-simulation-log--workspace {
  top: 12px;
  right: 12px;
  bottom: 56px;
  width: 300px;
  font-size: 12.5px;
  border-radius: var(--dj-radius-md);
}

.dj-scope .token-simulation-log-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.6em;
  height: 2.6em;
  padding: 0 0.4em 0 0.9em;
  font-weight: 600;
  color: var(--dj-on-accent);
  background: var(--dj-accent-fill);
}

.dj-scope .token-simulation-log-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2em;
  height: 2em;
  margin-left: auto;
  padding: 0;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 0.4em;
  cursor: pointer;
}

.dj-scope .token-simulation-log-close:hover {
  background: color-mix(in srgb, var(--dj-on-accent) 18%, transparent);
}

.dj-scope .token-simulation-log-close:focus-visible {
  outline: 2px solid var(--dj-on-accent);
  outline-offset: -2px;
}

.dj-scope .token-simulation-log-rows {
  flex: 1;
  padding: 0.4em;
  overflow: auto;
}

.dj-scope .token-simulation-log-row {
  display: flex;
  align-items: center;
  gap: 0.6em;
  padding: 0.35em 0.5em;
  border-radius: 0.45em;
}

.dj-scope .token-simulation-log-row + .token-simulation-log-row {
  margin-top: 1px;
}

.dj-scope .token-simulation-log-row.is-current {
  font-weight: 600;
  background: var(--dj-hover);
}

.dj-scope .token-simulation-log-number {
  flex: none;
  width: 1.4em;
  text-align: right;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  color: var(--dj-text-muted);
}

.dj-scope .token-simulation-log-kind {
  flex: none;
  width: 1em;
  height: 1em;
  fill: none;
  stroke: var(--dj-text-muted);
  stroke-width: 2.5;
  stroke-linejoin: round;
}

.dj-scope .token-simulation-log-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dj-scope .token-simulation-log-instance {
  flex: none;
  width: 0.65em;
  height: 0.65em;
  margin-left: auto;
  border-radius: 50%;
}

.dj-scope .token-simulation-log-empty {
  padding: 0.9em;
  color: var(--dj-text-muted);
}
</style>
