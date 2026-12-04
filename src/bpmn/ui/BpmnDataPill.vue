<template>
  <DataPill
    :fields="fields"
    :inline="fields.map(field => field.name)"
    :scenarios="scenarioOptions"
    :scenarioId="props.data.scenarioId.value"
    :notice="props.data.error.value"
    :placement="props.placement"
    @update="update"
    @scenario="(id) => props.data.selectScenario(id)"
    @reset="props.data.reset()"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { DataField } from '../../shared/lib/dataPill'
import DataPill from '../../shared/ui/DataPill.vue'
import { type BpmnScenarioData, NO_DATA } from '../BpmnScenarioData'

// The scenario and the variables of a BPMN tile, on the tile and in the workspace. The result is the diagram itself:
// the marked path, and an amber marker on a gateway that waits or cannot decide (GatewayNotices).
const props = withDefaults(defineProps<{
  data: BpmnScenarioData
  placement?: 'tile' | 'workspace'
}>(), {
  placement: 'tile',
})

const scenarioOptions = computed(() => {
  if (!props.data.hasScenarioChoice.value) return []
  return [{ id: NO_DATA, label: 'No data' }, ...props.data.scenarios.value.map(scenario => ({ id: scenario.id, label: scenario.name }))]
})

const fields = computed<DataField[]>(() => props.data.controlled.value.map((variable): DataField => {
  const value = props.data.values.value[variable.name]
  const common = { name: variable.name, label: variable.name, changed: props.data.isChanged(variable.name) }
  if (variable.type === 'boolean') return { ...common, kind: 'boolean', value, hint: 'boolean' }
  if (variable.type === 'number') return { ...common, kind: 'number', value, range: variable.range, hint: `number · ${variable.range.min} to ${variable.range.max}` }
  return { ...common, kind: 'text', text: props.data.textOf(variable.name), invalid: props.data.invalidTexts.value.has(variable.name), hint: variable.type }
}))

function update(name: string, value: unknown): void {
  const field = fields.value.find(candidate => candidate.name === name)
  if (field?.kind === 'text') props.data.updateText(name, String(value))
  else props.data.update(name, value)
}
</script>
