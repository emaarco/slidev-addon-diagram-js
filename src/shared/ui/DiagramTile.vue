<template>
  <div
    ref="tileRef"
    class="diagram-tile dj-scope"
    :class="{ 'diagram-tile--card': props.frame === 'card', 'diagram-tile--frameless': props.frame === 'none', 'diagram-theme-dark': props.theme === 'dark' }"
    :style="{ maxWidth: shrunkWidth === null ? undefined : `${shrunkWidth}px` }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref } from 'vue'
import './diagramRoles.css'
import type { DiagramThemeName } from '../lib/DiagramTheme'
import type { TileFrame } from '../lib/TileFrame'
import { shrinkWrapWidth } from '../lib/utils/shrinkWrapWidth'

const props = withDefaults(defineProps<{
  frame?: TileFrame
  theme?: DiagramThemeName
}>(), {
  frame: 'card',
})

// The box a LiveDiagram or StaticDiagram fits its diagram into.
const PREVIEW_SELECTOR = '.live-diagram, .static-diagram'

const tileRef = ref<HTMLDivElement | null>(null)
const shrunkWidth = ref<number | null>(null)

// `frame="none"`: called after each render, so the tile is as wide as the drawn diagram. Once shrunk the diagram fills
// the width, so the measurement keeps the width it has. `bottomInset` is the px a data pill takes below the diagram.
async function shrinkToDrawnDiagram(bottomInset = 0): Promise<void> {
  if (props.frame !== 'none') return
  await nextTick()
  const preview = tileRef.value?.querySelector<HTMLElement>(PREVIEW_SELECTOR)
  if (preview) shrunkWidth.value = shrinkWrapWidth(preview, bottomInset) ?? shrunkWidth.value
}

// A new source may draw a wider diagram: it renders at full width and is measured again.
function resetToFullWidth(): void {
  shrunkWidth.value = null
}

defineExpose({ shrinkToDrawnDiagram, resetToFullWidth })
</script>

<style scoped>
/* The tile is a .dj-scope: its controls take their colours, font and radius from the roles in diagramRoles.css, the
   accent from --diagram-js-accent, else the theme's primary. */
.diagram-tile {
  box-sizing: border-box;
}

/* A quiet card from the host's text colour, so it fits any theme, light or dark. A host that frames the tile itself
   turns it off: --diagram-js-tile-background: transparent, --diagram-js-tile-border: none, --diagram-js-tile-shadow:
   none. */
.diagram-tile--card {
  background: var(--diagram-js-tile-background, color-mix(in srgb, currentColor 2.5%, transparent));
  border: var(--diagram-js-tile-border, 1px solid color-mix(in srgb, currentColor 13%, transparent));
  border-radius: var(--diagram-js-tile-radius, var(--diagram-js-radius, 12px));
  box-shadow: var(--diagram-js-tile-shadow, none);
}

/* No card; the max-width from shrinkToDrawnDiagram() centres the tile on the drawn diagram. */
.diagram-tile--frameless {
  margin-inline: auto;
}
</style>
