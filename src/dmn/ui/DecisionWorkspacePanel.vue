<template>
  <div class="decision-workspace-panel">
    <div v-if="props.view.choices.value.length" class="decision-workspace-pick" role="group" aria-label="Pick a decision">
      <span>Pick a decision to simulate</span>
      <button v-for="choice in props.view.choices.value" :key="choice.id" type="button" @click="props.view.pick(choice.id)">
        {{ choice.name }}
      </button>
    </div>
    <p v-else-if="props.view.error.value" class="decision-workspace-error" role="alert">
      This decision cannot be simulated: {{ props.view.error.value }}
    </p>
    <template v-else-if="simulation">
      <DecisionInputs :data="props.data" :simulation="simulation">
        <button type="button" class="sim-reset" @click="props.data.reset()">Reset</button>
      </DecisionInputs>
      <p v-if="!props.view.hasValues.value" class="decision-workspace-hint">Enter a value to simulate the table.</p>
      <p v-else-if="run && 'error' in run" class="decision-workspace-error" role="alert">
        The table cannot be evaluated: {{ run.error }}
      </p>
      <DecisionResult v-else-if="run" :result="run.result" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { DecisionData } from '../DecisionData'
import type { DecisionView } from '../DecisionView'
import DecisionInputs from './DecisionInputs.vue'
import DecisionResult from './DecisionResult.vue'

// Simulate in the workspace: the inputs and the live result of the open table, or the decisions to pick from on a DRD.
const props = defineProps<{
  data: DecisionData
  view: DecisionView
}>()

const simulation = computed(() => props.view.simulation.value)
const run = computed(() => props.view.run.value)
</script>

<style>
.decision-workspace-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 320px;
}

.decision-workspace-pick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.decision-workspace-pick span {
  color: var(--dj-text-muted);
}

.decision-workspace-pick button {
  padding: 5px 12px;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text);
  background: var(--dj-surface);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.decision-workspace-pick button:hover {
  background: var(--dj-hover);
}

.decision-workspace-hint,
.decision-workspace-error {
  margin: 0;
  font-size: 13px;
  color: var(--dj-text-muted);
}

.decision-workspace-error {
  color: var(--dj-text);
  padding: 6px 10px;
  background: var(--dj-danger-surface);
  border: 1px solid var(--dj-danger);
  border-radius: var(--dj-radius-sm);
}
</style>
