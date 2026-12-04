<template>
  <div
    data-save-notice
    class="save-notice"
    :class="`save-notice-${props.notice.tone}`"
    :role="props.notice.tone === 'error' ? 'alert' : 'status'"
  >
    <span class="save-notice-message">{{ props.notice.message }}</span>
    <button
      v-for="action in props.notice.actions"
      :key="action"
      type="button"
      class="save-notice-action"
      @click="emit('action', action)"
    >{{ ACTION_LABELS[action] }}</button>
    <button type="button" class="save-notice-dismiss" title="Dismiss" aria-label="Dismiss" @click="emit('dismiss')">×</button>
  </div>
</template>

<script setup lang="ts">
import type { SaveNotice, SaveNoticeAction } from '../lib/DiagramSaving'

const props = defineProps<{ notice: SaveNotice }>()
const emit = defineEmits<{ action: [action: SaveNoticeAction]; dismiss: [] }>()

const ACTION_LABELS: Record<SaveNoticeAction, string> = { overwrite: 'Overwrite', saveAs: 'Save as…' }
</script>

<style scoped>
.save-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: min(640px, calc(100vw - 240px));
  padding: 8px 8px 8px 12px;
  border: 1px solid #e6e2e2;
  border-left: 3px solid var(--save-notice-tone);
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 4px 16px rgb(29 29 29 / 12%);
  color: #22242a;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 12px;
  line-height: 1.4;
}

.save-notice-success { --save-notice-tone: #2e7d32; }
.save-notice-info { --save-notice-tone: #335de5; }
.save-notice-error { --save-notice-tone: #c62828; }

.save-notice-message {
  flex: 1;
}

.save-notice-action,
.save-notice-dismiss {
  cursor: pointer;
  border: 1px solid #ccc;
  border-radius: 3px;
  padding: 3px 8px;
  background: white;
  color: inherit;
  font: inherit;
  white-space: nowrap;
}

.save-notice-dismiss {
  border-color: transparent;
  background: transparent;
  font-size: 14px;
  line-height: 1;
}

.diagram-theme-dark .save-notice {
  border-color: #464646;
  background: #282828;
  color: #e6e6e6;
}

.diagram-theme-dark .save-notice-action {
  border-color: #4d4d4d;
  background: #262626;
}

.diagram-theme-dark .save-notice-success { --save-notice-tone: #66bb6a; }
.diagram-theme-dark .save-notice-info { --save-notice-tone: #6b8aff; }
.diagram-theme-dark .save-notice-error { --save-notice-tone: #ef5350; }
</style>
