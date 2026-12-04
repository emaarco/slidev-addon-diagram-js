<template>
  <button :style="resolvedStyle" :title="props.title" @click="emit('click', $event)">
    <span v-if="$slots.icon" :style="iconStyle"><slot name="icon" /></span>
    <span v-if="props.label">{{ props.label }}</span>
  </button>
</template>

<script setup lang="ts">
import { type CSSProperties, computed } from 'vue'

const props = defineProps<{
  title: string
  label?: string
  position?: { top?: string; right?: string; bottom?: string; left?: string; zIndex?: number }
}>()

const emit = defineEmits<{ (e: 'click', ev: MouseEvent): void }>()

const baseStyle: CSSProperties = {
  cursor: 'pointer',
  background: 'var(--dj-surface)',
  border: '1px solid var(--dj-line)',
  borderRadius: 'var(--dj-radius-sm)',
  padding: '3px 6px',
  display: 'flex',
  alignItems: 'center',
  gap: '3px',
  // The UI font role, so the button reads as a control rather than in the deck theme's display/serif font.
  fontFamily: 'var(--dj-font)',
  fontSize: '11px',
  lineHeight: '1',
  color: 'var(--dj-text)',
  boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
}

// The icon takes the accent role, on a tile and in a fullscreen modeler.
const iconStyle: CSSProperties = {
  display: 'flex',
  color: 'var(--dj-accent, currentColor)',
}

const resolvedStyle = computed<CSSProperties>(() => {
  if (!props.position) return baseStyle
  return { ...baseStyle, position: 'absolute', ...props.position }
})
</script>
