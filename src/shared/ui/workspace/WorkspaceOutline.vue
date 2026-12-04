<template>
  <div class="workspace-outline" role="navigation" aria-label="Outline" @mouseleave="emit('hint', null)">
    <label class="workspace-outline-filter">
      <WorkspaceIcon name="search" :size="14" />
      <input
        ref="filterRef"
        v-model="query"
        type="text"
        placeholder="Filter elements"
        aria-label="Filter elements"
        @keydown.enter.prevent="revealFirstMatch"
      />
      <kbd>{{ props.shortcut }}</kbd>
    </label>

    <div class="workspace-outline-list">
      <template v-if="query.trim()">
        <button
          v-for="entry in matches"
          :key="entry.id"
          type="button"
          class="workspace-outline-row workspace-outline-row--flat"
          :class="{ 'is-current': entry.id === props.currentId }"
          :title="entry.id"
          @mouseenter="emit('hint', entry.id)"
          @click="emit('reveal', entry.id)"
        >
          <span class="workspace-outline-label">{{ entry.label }}</span>
          <span class="workspace-outline-group">{{ entry.group }}</span>
        </button>
        <p v-if="!matches.length" class="workspace-outline-none">Nothing matches "{{ query }}"</p>
      </template>

      <template v-else>
        <div v-for="group in groups" :key="group.name" role="group">
          <button type="button" class="workspace-outline-head" :aria-expanded="isOpen(group)" @click="toggle(group.name)">
            <WorkspaceIcon :name="isOpen(group) ? 'chevron-down' : 'chevron-right'" :size="14" />
            {{ group.name }}
            <span class="workspace-outline-count">{{ group.entries.length }}</span>
          </button>
          <template v-if="isOpen(group)">
            <button
              v-for="entry in group.entries"
              :key="entry.id"
              type="button"
              class="workspace-outline-row"
              :class="{ 'is-current': entry.id === props.currentId }"
              :title="entry.id"
              @mouseenter="emit('hint', entry.id)"
              @click="emit('reveal', entry.id)"
            >
              <span class="workspace-outline-label">{{ entry.label }}</span>
            </button>
          </template>
        </div>
        <p v-if="!groups.length" class="workspace-outline-none">No elements yet</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { OutlineEntry } from '../../lib/notation'
import WorkspaceIcon from './WorkspaceIcon.vue'

interface OutlineGroup {
  readonly name: string
  readonly entries: OutlineEntry[]
}

// A small diagram opens with every group expanded; a larger one only with the group that holds the selection.
const SMALL_DIAGRAM_ENTRIES = 24

const props = defineProps<{
  entries: readonly OutlineEntry[]
  currentId: string | null
  focusFilter?: boolean
  // The key that opens the outline, shown in the filter.
  shortcut: string
}>()

const emit = defineEmits<{ reveal: [id: string]; hint: [id: string | null] }>()

const query = ref('')
const filterRef = ref<HTMLInputElement | null>(null)
// Groups the user opened or closed by hand; reset whenever the selection moves.
const toggled = ref(new Map<string, boolean>())

const groups = computed<OutlineGroup[]>(() => {
  const byName = new Map<string, OutlineEntry[]>()
  props.entries.forEach((entry) => {
    if (!byName.has(entry.group)) byName.set(entry.group, [])
    byName.get(entry.group)!.push(entry)
  })
  return [...byName].map(([name, entries]) => ({ name, entries }))
})

const matches = computed(() => {
  const text = query.value.trim().toLowerCase()
  return props.entries.filter(entry => entry.label.toLowerCase().includes(text) || entry.id.toLowerCase().includes(text))
})

// Collapsed except the group holding the selection (all of them on a small diagram), unless the user decided otherwise.
function isOpen(group: OutlineGroup): boolean {
  const opensAll = groups.value.length === 1 || props.entries.length <= SMALL_DIAGRAM_ENTRIES
  return toggled.value.get(group.name) ?? (opensAll || group.entries.some(entry => entry.id === props.currentId))
}

function toggle(name: string): void {
  const group = groups.value.find(candidate => candidate.name === name)!
  toggled.value = new Map(toggled.value).set(name, !isOpen(group))
}

function revealFirstMatch(): void {
  if (matches.value[0]) emit('reveal', matches.value[0].id)
}

watch(() => props.currentId, () => { toggled.value = new Map() })
watch(() => props.focusFilter, (focus) => { if (focus) filterRef.value?.focus() })
onMounted(() => { if (props.focusFilter) filterRef.value?.focus() })
</script>

<style>
.diagram-workspace .workspace-outline {
  position: absolute;
  top: 12px;
  z-index: 15;
  width: 280px;
  max-height: calc(100% - 24px);
  display: flex;
  flex-direction: column;
  background: color-mix(in srgb, var(--dj-raised) 84%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-2);
}

.diagram-workspace .workspace-outline-filter {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  margin: 8px 8px 6px;
  padding: 0 8px;
  color: var(--dj-text-muted);
  background: var(--dj-ground);
  border: 1px solid var(--dj-contour);
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-outline-filter:focus-within {
  border-color: var(--dj-accent);
}

.diagram-workspace .workspace-outline-filter input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  font: inherit;
  color: var(--dj-text);
}

.diagram-workspace .workspace-outline-filter kbd {
  font: 400 11px/16px var(--dj-font-mono);
  padding: 0 5px;
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  background: var(--dj-ground);
}

.diagram-workspace .workspace-outline-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding-bottom: 6px;
  overscroll-behavior: contain;
}

.diagram-workspace .workspace-outline-head,
.diagram-workspace .workspace-outline-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 28px;
  padding: 0 10px 0 8px;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  font: inherit;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.diagram-workspace .workspace-outline-head {
  font-size: 12px;
  font-weight: 600;
  color: var(--dj-text-muted);
}

.diagram-workspace .workspace-outline-row {
  padding-left: 28px;
  color: var(--dj-text);
}

.diagram-workspace .workspace-outline-row--flat {
  padding-left: 12px;
}

.diagram-workspace .workspace-outline-head:hover,
.diagram-workspace .workspace-outline-row:hover {
  background: var(--dj-hover);
}

.diagram-workspace .workspace-outline-row.is-current {
  background: var(--dj-hover);
  border-left-color: var(--dj-accent);
}

.diagram-workspace .workspace-outline-label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.diagram-workspace .workspace-outline-count,
.diagram-workspace .workspace-outline-group {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  color: var(--dj-text-muted);
  font-variant-numeric: tabular-nums;
}

.diagram-workspace .workspace-outline-none {
  margin: 0;
  padding: 6px 12px;
  color: var(--dj-text-muted);
}
</style>
