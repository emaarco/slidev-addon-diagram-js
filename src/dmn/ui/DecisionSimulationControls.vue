<template>
  <SimulateSwitch
    v-if="props.simulation.available.value"
    :active="props.simulation.active.value"
    :placement="props.placement"
    @toggle="props.simulation.toggle()"
  />
  <!-- The library's own row (inputs, result, Reset) in an island of ours: the island stays mounted, so the element the
       library renders into never changes; it shows only while the row has something in it. -->
  <div
    ref="islandRef"
    class="decision-simulation-inputs"
    :class="`simulation--${props.placement}`"
    :hidden="!props.simulation.available.value || !props.simulation.active.value"
  ></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import SimulateSwitch from '../../shared/ui/SimulateSwitch.vue'
import type { DecisionSimulation } from '../DecisionSimulation'

// A DMN simulation's part of the bottom-left row, on the tile and in the workspace: Simulate / Stop, then the inputs
// of the open decision table or of the DRD, rendered by @emaarco/dmn-js-simulation. The result marks the table's rules
// and the DRD's decisions.
const props = withDefaults(defineProps<{
  simulation: DecisionSimulation
  placement?: 'tile' | 'workspace'
}>(), {
  placement: 'tile',
})

const islandRef = ref<HTMLDivElement | null>(null)

onMounted(() => islandRef.value?.append(props.simulation.inputsHost))
onUnmounted(() => props.simulation.inputsHost.remove())
</script>

<style>
/* The island: glass on the roles, like Simulate beside it. The library's row inside follows --dmn-sim-inline-font-size
   and the spacing and radius variables (src/dmn/dmnSimulation.css maps its colours onto the roles). */
.dj-scope .decision-simulation-inputs {
  flex: 0 1 auto;
  min-width: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  height: 22px;
  padding: 0 3px 0 8px;
  overflow-x: auto;
  scrollbar-width: none;
  background: color-mix(in srgb, var(--dj-raised) 88%, transparent);
  backdrop-filter: blur(10px);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  box-shadow: var(--dj-shadow-1);
  pointer-events: auto;
  --dmn-sim-inline-font-size: 9px;
  --dmn-sim-space-1: 2px;
  --dmn-sim-space-2: 4px;
  --dmn-sim-space-3: 7px;
  --dmn-sim-radius-md: 4px;
  --dmn-sim-radius-sm: 3px;
}

/* On a tile the bpmn.io mark sits at the right end of the row: the island leaves it free and scrolls instead. */
.dj-scope .decision-simulation-inputs.simulation--tile {
  margin-right: 56px;
}

.dj-scope .decision-simulation-inputs[hidden],
.dj-scope .decision-simulation-inputs:not(:has(.dmn-sim--inline)) {
  display: none;
}

.dj-scope .decision-simulation-inputs.simulation--workspace {
  height: 32px;
  padding: 0 6px 0 14px;
  border-radius: var(--dj-radius-md);
  --dmn-sim-inline-font-size: 12.5px;
  --dmn-sim-space-1: 4px;
  --dmn-sim-space-2: 6px;
  --dmn-sim-space-3: 12px;
  --dmn-sim-radius-md: 6px;
  --dmn-sim-radius-sm: 4px;
}
</style>
