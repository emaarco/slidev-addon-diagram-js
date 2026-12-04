<template>
  <DataPill
    :fields="fields"
    :inline="fields.map(field => field.name)"
    :emptyNote="emptyNote"
    :notice="notice"
    :placement="props.placement"
    @update="(name, value) => props.data.update(name, String(value))"
    @reset="props.data.reset()"
  >
    <template v-if="props.view.choices.value.length" #lead>
      <span class="decision-pill-pick">Pick a decision</span>
      <button
        v-for="choice in props.view.choices.value"
        :key="choice.id"
        type="button"
        class="data-pill-button"
        @click="props.view.pick(choice.id)"
      >{{ choice.name }}</button>
    </template>
  </DataPill>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { DataField } from '../../shared/lib/dataPill'
import DataPill from '../../shared/ui/DataPill.vue'
import type { DecisionData } from '../DecisionData'
import { DecisionSimulation } from '../DecisionSimulation'
import type { DecisionView } from '../DecisionView'
import { formatMessage } from '../utils/formatMessage'

// The inputs of a decision in the data pill. The result is the table itself: the highlighted rules. On a DRD the pill
// asks which decision to simulate; a problem with the decision or the run is its notice.
const props = withDefaults(defineProps<{
  data: DecisionData
  // The tile's or the workspace's decision.
  view: DecisionView
  // Leave out the inputs the table's value row already sets (DecisionValueRow): only a required decision's own
  // inputs stay in the pill.
  besideValueRow?: boolean
  placement?: 'tile' | 'workspace'
}>(), {
  besideValueRow: false,
  placement: 'tile',
})

const fields = computed<DataField[]>(() => {
  const simulation = props.view.simulation.value
  if (!simulation) return []
  const inRow = new Set(props.besideValueRow
    ? simulation.columns.filter(column => column.answeredBy === null).map(column => DecisionSimulation.keyOf(column.input))
    : [])
  return simulation.inputs.filter(input => !inRow.has(DecisionSimulation.keyOf(input))).map(input => props.data.fieldOf(input))
})

// Why the open decision cannot be simulated: the diagram has no table, or the table does not parse.
const emptyNote = computed(() => {
  const error = props.view.error.value
  return error ? `Cannot simulate: ${error}` : undefined
})

// A run that fails (an edited cell that is no FEEL), or a hit policy the matches break.
const notice = computed(() => {
  const run = props.view.run.value
  if (run && 'error' in run) return `Cannot evaluate: ${run.error}`
  const violation = props.view.result.value?.violation
  return violation ? formatMessage(violation) : null
})
</script>

<style>
.decision-pill-pick {
  flex: none;
  padding: 0 0.45em 0 0.2em;
  color: var(--dj-text-muted);
  white-space: nowrap;
}
</style>
