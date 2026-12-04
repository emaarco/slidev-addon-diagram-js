<template>
  <!-- eslint-disable-next-line vue/no-v-html -- the markup is a constant of lucideIcons.ts -->
  <svg class="workspace-icon" :width="props.size" :height="props.size" viewBox="0 0 24 24" aria-hidden="true" v-html="lucideIcons[props.name]"></svg>
</template>

<script setup lang="ts">
import { type LucideIconName, lucideIcons } from '../../lib/lucideIcons'

const props = withDefaults(defineProps<{ name: LucideIconName; size?: number }>(), { size: 16 })
</script>

<style>
.workspace-icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
