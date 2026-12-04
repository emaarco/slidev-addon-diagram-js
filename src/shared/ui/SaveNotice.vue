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
  border: 1px solid var(--dj-line);
  border-left: 3px solid var(--save-notice-tone);
  border-radius: var(--dj-radius-sm);
  background: var(--dj-raised);
  box-shadow: var(--dj-shadow-2);
  color: var(--dj-text);
  font-family: var(--dj-font);
  font-size: 12px;
  line-height: 1.4;
}

.save-notice-success { --save-notice-tone: var(--dj-success); }
.save-notice-info { --save-notice-tone: var(--dj-accent); }
.save-notice-error { --save-notice-tone: var(--dj-danger); }

.save-notice-message {
  flex: 1;
}

.save-notice-action,
.save-notice-dismiss {
  cursor: pointer;
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  padding: 3px 8px;
  background: var(--dj-surface);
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
</style>
