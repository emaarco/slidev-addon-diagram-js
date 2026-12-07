<template>
  <div class="dark-backdrop">
    <slot />
  </div>
</template>

<!-- Demo deck only: the dark ground a `theme="dark"` diagram needs on a light slide. It is the card, like the toolkit's
     DiagramFrame, so a tile inside draws none. -->
<style scoped>
.dark-backdrop {
  --diagram-js-tile-background: transparent;
  --diagram-js-tile-border: none;
  --diagram-js-tile-shadow: none;
  padding: 8px;
  color: var(--diagram-js-text-dark);
  background: var(--diagram-js-surface-dark);
  border-radius: var(--diagram-js-radius);
}
</style>
