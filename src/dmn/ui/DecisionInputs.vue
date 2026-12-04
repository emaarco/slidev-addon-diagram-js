<template>
  <form class="sim-inputs" @submit.prevent="emit('submit')">
    <div v-for="(input, index) in props.simulation.inputs" :key="input.id" class="sim-field">
      <label :for="`${idPrefix}-${index}`">{{ input.label }}</label>
      <!-- The values the rules test for are suggestions, so a value outside them can be tried too. -->
      <input
        :id="`${idPrefix}-${index}`"
        :value="props.data.values.value[DecisionSimulation.keyOf(input)] ?? ''"
        :type="isNumberField(input) ? 'number' : 'text'"
        :placeholder="input.typeRef"
        :list="input.options.length ? `${idPrefix}-${index}-options` : undefined"
        @input="update(input, $event)"
      />
      <datalist v-if="input.options.length" :id="`${idPrefix}-${index}-options`">
        <option v-for="option in input.options" :key="option" :value="option" />
      </datalist>
    </div>
    <!-- The buttons: Simulate and Reset on the tile, Reset in the workspace. -->
    <slot />
  </form>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { type DmnInput, isNumericType } from '@emaarco/dmn-js-simulation'
import type { DecisionData } from '../DecisionData'
import { DecisionSimulation } from '../DecisionSimulation'

// One field per input of the decision, bound to the values the tile and the workspace share.
const props = defineProps<{
  data: DecisionData
  simulation: DecisionSimulation
}>()

const emit = defineEmits<{ submit: [] }>()

const idPrefix = useId()

function isNumberField(input: DmnInput): boolean {
  return isNumericType(input.typeRef) && !input.options.length
}

// A number field hands over a number, an emptied field no value.
function update(input: DmnInput, event: Event): void {
  const text = (event.target as HTMLInputElement).value
  props.data.update(DecisionSimulation.keyOf(input), isNumberField(input) && text !== '' ? Number(text) : text)
}
</script>

<style>
.dj-scope .sim-inputs {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
  font-family: var(--dj-font);
  color: var(--dj-text);
}

.dj-scope .sim-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.dj-scope .sim-field label {
  font-size: 11px;
  font-weight: 600;
  color: var(--dj-text-muted);
}

.dj-scope .sim-field input {
  min-width: 120px;
  padding: 4px 6px;
  font-size: 13px;
  color: var(--dj-text);
  background: var(--dj-surface);
  border: 1px solid var(--dj-contour);
  border-radius: var(--dj-radius-sm);
}

.dj-scope .sim-inputs button {
  padding: 5px 12px;
  font-family: inherit;
  font-size: 13px;
  color: var(--dj-text);
  background: var(--dj-surface);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

/* The accent role: the one filled button. */
.dj-scope .sim-inputs button.sim-run {
  font-weight: 600;
  color: var(--dj-on-accent);
  background: var(--dj-accent-fill);
  border-color: var(--dj-accent-fill);
}
</style>
