<template>
  <div class="workspace-source">
    <div class="workspace-source-tools">
      <button
        v-if="sourceDocument.layout"
        type="button"
        class="workspace-tool"
        :aria-pressed="showsLayout"
        @click="showsLayout = !showsLayout"
      >
        <WorkspaceIcon name="eye" :size="15" />{{ showsLayout ? 'Hide layout' : 'Show layout' }}
      </button>
      <button type="button" class="workspace-tool" @click="emit('copy')">
        <WorkspaceIcon name="copy" :size="15" />Copy
      </button>
    </div>

    <div ref="codeRef" class="workspace-source-code" tabindex="0" :aria-label="`${props.format} source`">
      <template v-for="row in rows" :key="row.key">
        <div v-if="row.kind === 'fold'" class="workspace-source-row">
          <span class="workspace-source-gutter">{{ row.number }}</span>
          <button type="button" class="workspace-source-fold" @click="showsLayout = true">
            <WorkspaceIcon name="chevron-right" :size="12" />Layout · {{ row.hiddenLines }} lines
          </button>
        </div>
        <div v-else class="workspace-source-row" :class="{ 'is-selected': row.selected }" :data-line="row.index">
          <span class="workspace-source-gutter">{{ row.line.number }}</span>
          <span class="workspace-source-text"><span
            v-for="(token, tokenIndex) in row.line.tokens"
            :key="tokenIndex"
            :class="`syntax-${token.role}`"
          >{{ token.text }}</span></span>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { SourceFormat } from '../../lib/notation'
import { type LineRange, SourceDocument, type SourceLine } from '../../lib/SourceDocument'
import WorkspaceIcon from './WorkspaceIcon.vue'

type SourceRow =
  | { kind: 'line'; key: string; index: number; line: SourceLine; selected: boolean }
  | { kind: 'fold'; key: string; number: number; hiddenLines: number }

const ROW_HEIGHT = 20

const props = defineProps<{
  text: string
  format: SourceFormat
  // The element to show: its lines are marked and scrolled into view.
  focusId: string | null
  focusLabel: string | null
}>()

const emit = defineEmits<{ copy: [] }>()

const codeRef = ref<HTMLDivElement | null>(null)
const showsLayout = ref(false)
const sourceDocument = computed(() => new SourceDocument(props.text, props.format))

const focusRange = computed<LineRange | null>(() => {
  const range = props.focusId ? sourceDocument.value.rangeOf(props.focusId) : undefined
  if (range) return range
  const line = props.focusLabel ? sourceDocument.value.lineMentioning(props.focusLabel) : undefined
  return line === undefined ? null : { start: line, end: line }
})

// The layout block collapses to one line until "Show layout".
const rows = computed<SourceRow[]>(() => {
  const layout = showsLayout.value ? null : sourceDocument.value.layout
  const range = focusRange.value
  const result: SourceRow[] = []
  sourceDocument.value.lines.forEach((line, index) => {
    if (layout && index >= layout.start && index <= layout.end) {
      if (index === layout.start) result.push({ kind: 'fold', key: 'layout', number: line.number, hiddenLines: layout.end - layout.start + 1 })
      return
    }
    result.push({ kind: 'line', key: String(index), index, line, selected: !!range && index >= range.start && index <= range.end })
  })
  return result
})

async function scrollToFocus(): Promise<void> {
  await nextTick()
  const range = focusRange.value
  const code = codeRef.value
  if (!range || !code) return
  const rowIndex = rows.value.findIndex(row => row.kind === 'line' && row.index === range.start)
  if (rowIndex >= 0) code.scrollTop = Math.max(0, rowIndex * ROW_HEIGHT - code.clientHeight / 3)
}

watch(focusRange, scrollToFocus, { immediate: true })
</script>

<style>
.diagram-workspace .workspace-source {
  position: absolute;
  inset: 0;
  z-index: 12;
  display: flex;
  flex-direction: column;
  background: var(--dj-ground);
}

.diagram-workspace .workspace-source-tools {
  position: absolute;
  top: 8px;
  right: 20px;
  z-index: 2;
  display: flex;
  gap: 6px;
  padding: 2px;
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  box-shadow: var(--dj-shadow-1);
}

.diagram-workspace .workspace-source-code {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 8px 0 24px;
  font: 400 13px/20px var(--dj-font-mono);
  outline: none;
}

.diagram-workspace .workspace-source-row {
  display: flex;
  min-width: max-content;
  height: 20px;
  white-space: pre;
}

.diagram-workspace .workspace-source-row.is-selected {
  background: var(--dj-hover);
  box-shadow: inset 2px 0 0 var(--dj-accent);
}

.diagram-workspace .workspace-source-gutter {
  position: sticky;
  left: 0;
  flex: none;
  width: 56px;
  padding-right: 16px;
  text-align: right;
  color: var(--dj-text-muted);
  background: inherit;
  user-select: none;
}

.diagram-workspace .workspace-source-text {
  padding-right: 24px;
}

.diagram-workspace .workspace-source-fold {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 18px;
  margin-top: 1px;
  padding: 0 8px;
  font: 500 12px/18px var(--dj-font);
  color: var(--dj-text-muted);
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-pill);
  cursor: pointer;
}

/* Syntax roles; light values reach 4.5:1 on the light ground, the dark ones on the dark ground. */
.diagram-workspace .workspace-source { --syntax-punct: var(--dj-text-muted); --syntax-tag: var(--dj-accent); --syntax-attr: var(--dj-text-muted); --syntax-value: var(--dj-text); --syntax-meta: var(--dj-text-muted); --syntax-number: var(--dj-danger); }
.diagram-workspace.diagram-theme-dark .workspace-source { --syntax-attr: var(--dj-warning); }
.diagram-workspace .syntax-punct, .diagram-workspace .syntax-ns { color: var(--syntax-punct); }
.diagram-workspace .syntax-tag, .diagram-workspace .syntax-keyword { color: var(--syntax-tag); font-weight: 600; }
.diagram-workspace .syntax-attr { color: var(--syntax-attr); }
.diagram-workspace .syntax-value { color: var(--syntax-value); }
.diagram-workspace .syntax-meta { color: var(--syntax-meta); font-style: italic; }
.diagram-workspace .syntax-number { color: var(--syntax-number); }
.diagram-workspace .syntax-text { color: var(--dj-text); }
</style>
