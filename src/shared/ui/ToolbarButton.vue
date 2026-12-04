<template>
  <button type="button" class="diagram-toolbar-button" :style="props.position ? { position: 'absolute', ...props.position } : undefined" :title="props.title" @click="emit('click', $event)">
    <slot name="icon" />
    <span v-if="props.label" class="diagram-toolbar-button-label">{{ props.label }}</span>
    <slot name="after" />
  </button>
</template>

<script setup lang="ts">
const props = defineProps<{
  title: string
  label?: string
  position?: { top?: string; right?: string; bottom?: string; left?: string; zIndex?: number }
}>()

const emit = defineEmits<{ (e: 'click', ev: MouseEvent): void }>()
</script>

<style>
/* The tile's Open button: 22px high, a hairline border and a hairline shadow on glass. The label slides
   out while the tile is hovered or the button has the focus. The tile is a .dj-scope, so the roles follow the theme. */
.diagram-toolbar-button {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0;
  height: 22px;
  min-width: 22px;
  padding: 0 5px;
  cursor: pointer;
  /* A UI font, so the button reads as a control rather than inheriting the deck theme's display font. */
  font-family: var(--dj-font);
  font-size: 9px;
  font-weight: 500;
  line-height: 1;
  color: var(--dj-text);
  background: color-mix(in srgb, var(--dj-raised) 88%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  box-shadow: var(--dj-shadow-1);
  transition: gap var(--dj-motion-fast) var(--dj-ease), background-color var(--dj-motion-fast) var(--dj-ease);
}

.diagram-toolbar-button-label {
  max-width: 0;
  overflow: hidden;
  white-space: nowrap;
  opacity: 0;
  transition: max-width var(--dj-motion-fast) var(--dj-ease), opacity var(--dj-motion-fast) var(--dj-ease);
}

.diagram-modeler:hover .diagram-toolbar-button,
.diagram-toolbar-button:focus-visible {
  gap: 4px;
}

.diagram-modeler:hover .diagram-toolbar-button-label,
.diagram-toolbar-button:focus-visible .diagram-toolbar-button-label {
  max-width: 9em;
  opacity: 1;
}

.diagram-toolbar-button:hover {
  background: var(--dj-hover);
}

.diagram-toolbar-button:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .diagram-toolbar-button,
  .diagram-toolbar-button-label {
    transition: none;
  }
}
</style>
