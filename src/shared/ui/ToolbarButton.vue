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
  background: 'var(--diagram-toolbar-button-background, white)',
  border: '1px solid var(--diagram-toolbar-button-border, #ccc)',
  borderRadius: '3px',
  padding: '3px 6px',
  display: 'flex',
  alignItems: 'center',
  gap: '3px',
  // Lock to a system UI font so the button always reads as a control rather than
  // inheriting the deck theme's display/serif font.
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontSize: '11px',
  lineHeight: '1',
  color: 'var(--diagram-toolbar-button-color, #333)',
  boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
}

// On a slide the icon takes the tile's accent; in a fullscreen modeler, outside any tile, the button's text colour.
const iconStyle: CSSProperties = {
  display: 'flex',
  color: 'var(--diagram-js-tile-accent, currentColor)',
}

const resolvedStyle = computed<CSSProperties>(() => {
  if (!props.position) return baseStyle
  return { ...baseStyle, position: 'absolute', ...props.position }
})
</script>

<style>
.diagram-theme-dark {
  --diagram-toolbar-button-background: #262626;
  --diagram-toolbar-button-border: #4d4d4d;
  --diagram-toolbar-button-color: #e6e6e6;
}
</style>
