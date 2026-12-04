<template>
  <div class="workspace-toasts">
    <div
      v-for="toast in props.stack.toasts.value"
      :key="toast.id"
      class="workspace-toast"
      :class="`is-${toast.kind}`"
      :role="toast.kind === 'danger' ? 'alert' : 'status'"
      :aria-live="toast.kind === 'danger' ? undefined : 'polite'"
    >
      <WorkspaceIcon :name="ICONS[toast.kind]" :size="16" />
      <span class="workspace-toast-text">
        <template v-for="(part, index) in parts(toast)" :key="index"><b v-if="part.bold">{{ part.text }}</b><template v-else>{{ part.text }}</template></template>
      </span>
      <button v-if="toast.action" type="button" class="workspace-toast-action" @click="props.stack.act(toast)">{{ toast.action.label }}</button>
      <button type="button" class="workspace-toast-close" aria-label="Close" title="Close" @click="props.stack.dismiss(toast.id)">
        <WorkspaceIcon name="x" :size="16" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { LucideIconName } from '../../lib/lucideIcons'
import type { Toast, ToastKind, ToastStack } from '../../lib/ToastStack'
import WorkspaceIcon from './WorkspaceIcon.vue'

const ICONS: Record<ToastKind, LucideIconName> = { success: 'circle-check', info: 'info', danger: 'circle-alert' }

const props = defineProps<{ stack: ToastStack }>()

function parts(toast: Toast): { text: string; bold: boolean }[] {
  const at = toast.emphasis ? toast.text.indexOf(toast.emphasis) : -1
  if (at < 0) return [{ text: toast.text, bold: false }]
  const end = at + toast.emphasis!.length
  return [
    { text: toast.text.slice(0, at), bold: false },
    { text: toast.emphasis!, bold: true },
    { text: toast.text.slice(end), bold: false },
  ]
}
</script>

<style>
/* Toasts: bottom centre inside the window, clear of the zoom row; the status is the left border and the icon,
   the text stays --dj-text. */
.diagram-workspace .workspace-toasts {
  position: absolute;
  left: 50%;
  bottom: 60px;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: min(480px, calc(100% - 24px));
  transform: translateX(-50%);
  pointer-events: none;
}

.diagram-workspace .workspace-toast {
  --workspace-toast-status: var(--dj-info);
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  max-width: 100%;
  padding: 4px 4px 4px 12px;
  color: var(--dj-text);
  background: var(--dj-raised);
  border: 1px solid var(--dj-line);
  border-left: 4px solid var(--workspace-toast-status);
  border-radius: var(--dj-radius-md);
  box-shadow: var(--dj-shadow-3);
  line-height: 1.5;
  pointer-events: auto;
  animation: workspace-toast-in var(--dj-motion-base) var(--dj-ease-out);
}

.diagram-workspace .workspace-toast.is-success { --workspace-toast-status: var(--dj-success); }
.diagram-workspace .workspace-toast.is-danger { --workspace-toast-status: var(--dj-danger); }

.diagram-workspace .workspace-toast > .workspace-icon {
  color: var(--workspace-toast-status);
}

/* Light: the green mark needs a dark outline to reach 3:1; the left border carries the colour. */
.diagram-workspace:not(.diagram-theme-dark) .workspace-toast.is-success > .workspace-icon {
  color: var(--dj-text);
}

.diagram-workspace .workspace-toast-text {
  flex: 1 1 auto;
  min-width: 0;
  padding: 6px 0;
}

.diagram-workspace .workspace-toast-text b {
  font-weight: 600;
}

.diagram-workspace .workspace-toast-action,
.diagram-workspace .workspace-toast-close {
  flex: none;
  display: grid;
  place-items: center;
  height: 32px;
  font: inherit;
  font-weight: 600;
  color: var(--dj-text);
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-toast-action {
  padding: 0 10px;
  white-space: nowrap;
}

.diagram-workspace .workspace-toast-close {
  width: 32px;
  color: var(--dj-text-muted);
}

.diagram-workspace .workspace-toast-action:hover,
.diagram-workspace .workspace-toast-close:hover {
  background: var(--dj-hover);
}

@keyframes workspace-toast-in {
  from { opacity: 0; transform: translateY(8px); }
}

@media (prefers-reduced-motion: reduce) {
  .diagram-workspace .workspace-toast { animation: none; }
}
</style>
