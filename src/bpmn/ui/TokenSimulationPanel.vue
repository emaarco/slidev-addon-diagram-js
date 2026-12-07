<template>
  <aside class="token-simulation-panel" :class="`token-simulation-panel--${props.placement}`" :aria-label="props.title">
    <header class="token-simulation-panel-head">
      <WorkspaceIcon :name="props.icon" :size="iconSize" />
      <span class="token-simulation-panel-title">{{ props.title }}</span>
      <button type="button" class="token-simulation-panel-close" title="Close" :aria-label="`Close the ${props.title.toLowerCase()}`" @click="emit('close')">
        <WorkspaceIcon name="x" :size="iconSize" />
      </button>
    </header>
    <slot />
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { LucideIconName } from '../../shared/lib/lucideIcons'
import WorkspaceIcon from '../../shared/ui/workspace/WorkspaceIcon.vue'

// The panel docked right in the view while the simulation runs (the log, the data simulation's variables): a raised
// surface with an accent head, its icon, title and ×.
const props = defineProps<{
  icon: LucideIconName
  title: string
  placement: 'tile' | 'workspace'
}>()

const emit = defineEmits<{ close: [] }>()

const iconSize = computed(() => (props.placement === 'tile' ? 10 : 14))
</script>

<style>
.dj-scope .token-simulation-panel {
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
.dj-scope .token-simulation-panel--tile {
  top: 36px;
  right: var(--diagram-js-tile-inset, 8px);
  bottom: 38px;
  width: 38%;
  font-size: 9px;
  border-radius: 8px;
}

.dj-scope .token-simulation-panel--workspace {
  top: 12px;
  right: 12px;
  bottom: 56px;
  width: 300px;
  font-size: 12.5px;
  border-radius: var(--dj-radius-md);
}

.dj-scope .token-simulation-panel-head {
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

.dj-scope .token-simulation-panel-close {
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

.dj-scope .token-simulation-panel-close:hover {
  background: color-mix(in srgb, var(--dj-on-accent) 18%, transparent);
}

.dj-scope .token-simulation-panel-close:focus-visible {
  outline: 2px solid var(--dj-on-accent);
  outline-offset: -2px;
}
</style>
