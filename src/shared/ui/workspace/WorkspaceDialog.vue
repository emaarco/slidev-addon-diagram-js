<template>
  <div class="workspace-dialog-backdrop" @mousedown.self="emit('close')">
    <div
      ref="dialogRef"
      class="workspace-dialog"
      :class="{ 'is-confirm': props.confirm }"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
    >
      <div class="workspace-dialog-head">
        <h3 :id="titleId">{{ props.title }}</h3>
        <button type="button" class="workspace-dialog-close" aria-label="Close" title="Close" @click="emit('close')">
          <WorkspaceIcon name="x" :size="16" />
        </button>
      </div>
      <div class="workspace-dialog-body"><slot /></div>
      <div class="workspace-dialog-foot"><slot name="footer" /></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import WorkspaceIcon from './WorkspaceIcon.vue'

const props = defineProps<{
  title: string
  // A confirmation: 440px instead of 560px.
  confirm?: boolean
  // The element focused first; the first button otherwise (Cancel, for a destructive choice).
  initialFocus?: string
}>()

const emit = defineEmits<{ close: [] }>()

const dialogRef = ref<HTMLDivElement | null>(null)
const titleId = `workspace-dialog-${Math.random().toString(36).slice(2)}`
const returnFocusTo = document.activeElement as HTMLElement | null

// Esc closes, Tab stays inside. A capture listener, so the workspace's Esc (Done) never sees it.
function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'Tab' || !dialogRef.value) return
  const focusable = [...dialogRef.value.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')]
    .filter(element => element.offsetParent !== null || element === document.activeElement)
  if (!focusable.length) return
  const index = focusable.indexOf(document.activeElement as HTMLElement)
  if (event.shiftKey && index <= 0) {
    event.preventDefault()
    focusable[focusable.length - 1].focus()
  } else if (!event.shiftKey && index === focusable.length - 1) {
    event.preventDefault()
    focusable[0].focus()
  }
}

onMounted(async () => {
  document.addEventListener('keydown', onKeyDown, true)
  await nextTick()
  const first = props.initialFocus ? dialogRef.value?.querySelector<HTMLElement>(props.initialFocus) : null
  ;(first ?? dialogRef.value?.querySelector<HTMLElement>('.workspace-dialog-foot button'))?.focus()
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown, true)
  if (returnFocusTo?.isConnected) returnFocusTo.focus()
})
</script>

<style>
/* A backdrop with grayscale(1), the panel raised, a 600 header, the footer right-aligned. */
.diagram-workspace .workspace-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  background: var(--dj-backdrop);
  backdrop-filter: blur(3px) grayscale(1);
  animation: workspace-dialog-fade var(--dj-motion-fast) var(--dj-ease);
}

@keyframes workspace-dialog-fade {
  from { opacity: 0; }
}

.diagram-workspace .workspace-dialog {
  display: flex;
  flex-direction: column;
  width: min(560px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  color: var(--dj-text);
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-3);
  line-height: 1.5;
}

.diagram-workspace .workspace-dialog.is-confirm {
  width: min(440px, calc(100% - 32px));
}

.diagram-workspace .workspace-dialog-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 16px 8px 24px;
}

.diagram-workspace .workspace-dialog-head h3 {
  flex: 1;
  margin: 0;
  font-size: 21px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.diagram-workspace .workspace-dialog-close {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  color: var(--dj-text-muted);
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-dialog-close:hover {
  color: var(--dj-text);
  background: var(--dj-hover);
}

.diagram-workspace .workspace-dialog-body {
  display: grid;
  gap: 16px;
  padding: 8px 24px 24px;
  overflow: auto;
}

.diagram-workspace .workspace-dialog-body p {
  margin: 0;
  font-size: 16px;
  line-height: 1.6;
}

.diagram-workspace .workspace-dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 24px;
  border-top: 1px solid var(--dj-line);
}

.diagram-workspace .workspace-dialog-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  font: inherit;
  font-weight: 600;
  color: var(--dj-text);
  background: transparent;
  border: 1px solid var(--dj-contour);
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-dialog-button:hover {
  background: var(--dj-hover);
}

.diagram-workspace .workspace-dialog-button.is-primary {
  color: var(--dj-on-accent);
  background: var(--dj-accent-fill);
  border-color: var(--dj-accent-fill);
}

.diagram-workspace .workspace-dialog-button.is-primary:hover {
  background: color-mix(in srgb, var(--dj-accent-fill) 86%, #000000);
}

.diagram-workspace .workspace-dialog-button:focus-visible,
.diagram-workspace .workspace-dialog-close:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .diagram-workspace .workspace-dialog-backdrop { animation: none; }
}
</style>
