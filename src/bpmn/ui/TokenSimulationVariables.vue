<template>
  <TokenSimulationPanel class="token-simulation-variables" icon="braces" title="Variables" :placement="props.placement" @close="emit('close')">
    <!-- The data simulation's own panel moves in here while this box is mounted: no children of ours. -->
    <div ref="bodyRef" class="token-simulation-variables-body"></div>
  </TokenSimulationPanel>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { TokenSimulation } from '../TokenSimulation'
import TokenSimulationPanel from './TokenSimulationPanel.vue'

// The data simulation's Variables panel (the instance's variables, its issues, Edit) in the log's place.
const props = defineProps<{
  simulation: TokenSimulation
  placement: 'tile' | 'workspace'
}>()

const emit = defineEmits<{ close: [] }>()

const bodyRef = ref<HTMLDivElement | null>(null)

onMounted(() => props.simulation.showVariablesIn(bodyRef.value!))
onBeforeUnmount(() => props.simulation.hideVariables())
</script>

<style>
.dj-scope .token-simulation-variables-body {
  position: relative;
  flex: 1;
  min-height: 0;
}

/* The package sizes its text in px: on a tile the panel is zoomed to the tile's text. */
.dj-scope .token-simulation-panel--tile .token-simulation-variables-body {
  --token-simulation-variables-zoom: 0.72;
}
</style>
