<template>
  <Teleport v-for="cell in cells" :key="cell.key" :to="cell.element">
    <button
      v-if="cell.kind === 'index'"
      v-show="props.data.isAnyChanged"
      type="button"
      class="decision-value-reset"
      title="Reset"
      aria-label="Reset the values"
      @click="props.data.reset()"
    >
      <WorkspaceIcon name="rotate-ccw" :size="11" />
    </button>
    <DataFieldControl
      v-else-if="cell.kind === 'input'"
      :field="cell.field"
      wide
      @update="(value) => props.data.update(cell.field.name, String(value))"
    />
    <span v-else-if="cell.kind === 'answered'" class="decision-value-answer" :title="`From ${cell.from}`">{{ cell.text }}</span>
    <span v-else-if="cell.kind === 'result'" class="decision-value-result">{{ cell.text }}</span>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onUnmounted, shallowRef, watch } from 'vue'
import type { EvaluationResult } from '@emaarco/dmn-js-simulation'
import type { DataField } from '../../shared/lib/dataPill'
import DataFieldControl from '../../shared/ui/DataFieldControl.vue'
import WorkspaceIcon from '../../shared/ui/workspace/WorkspaceIcon.vue'
import type { DecisionData } from '../DecisionData'
import type { DecisionView } from '../DecisionView'
import { formatValue } from '../utils/formatValue'

// One cell of the value row, under the header cell of the same column.
interface RowSlot {
  readonly key: string
  readonly element: HTMLTableCellElement
  readonly kind: 'index' | 'input' | 'output' | 'other'
  // An input column's id, or an output column's position among the outputs.
  readonly column: string | number | null
}

type RowCell =
  | { key: string; element: HTMLTableCellElement; kind: 'index' | 'empty' }
  | { key: string; element: HTMLTableCellElement; kind: 'input'; field: DataField }
  | { key: string; element: HTMLTableCellElement; kind: 'answered'; text: string; from: string }
  | { key: string; element: HTMLTableCellElement; kind: 'result'; text: string }

/**
 * The input values of a decision table as a row directly under its header: each input column gets its control, a
 * column a required decision answers shows that decision's value, an output column the result once every input has a
 * value (with the matched rules highlighted below). dmn-js renders the table, so the row is added to its <thead> after
 * every render and the controls are teleported into its cells.
 */
const props = defineProps<{
  data: DecisionData
  view: DecisionView
  // The element the table renders in, and a number that changes with every render of it.
  root: HTMLElement | null
  renderCount: number
}>()

const ROW_CLASS = 'decision-value-row'
const slots = shallowRef<readonly RowSlot[]>([])
let generation = 0

const cells = computed<RowCell[]>(() => {
  const simulation = props.view.simulation.value
  const run = props.view.run.value
  const required = run && 'required' in run ? run.required : []
  return slots.value.map((slot): RowCell => {
    const { key, element } = slot
    if (slot.kind === 'index') return { key, element, kind: 'index' }
    if (slot.kind === 'output') {
      const output = simulation?.outputs[slot.column as number]
      const result = props.view.result.value
      return output && result ? { key, element, kind: 'result', text: resultOf(result, output.name) } : { key, element, kind: 'empty' }
    }
    const column = simulation?.columns.find(candidate => candidate.input.id === slot.column)
    if (!column) return { key, element, kind: 'empty' }
    if (column.answeredBy === null) return { key, element, kind: 'input', field: props.data.fieldOf(column.input) }
    const answer = required.find(candidate => candidate.decisionId === column.answeredBy)
    return { key, element, kind: 'answered', text: answer ? formatValue(answer.value) : '–', from: answer?.decisionName ?? column.answeredBy }
  })
})

// What the reported rules give for one output: the aggregate, or each rule's value; a dash when no rule matched.
function resultOf(result: EvaluationResult, outputName: string): string {
  if (result.aggregation) return result.aggregation.output === outputName ? formatValue(result.aggregation.value) : '–'
  const values = result.outputs.map(output => formatValue(output[outputName]))
  return values.length ? values.join(', ') : '–'
}

// Adds the row under the table's header, one cell per header cell (with its classes, so hidden columns stay hidden).
function addRow(): void {
  removeRow()
  const headerRow = props.root?.querySelector<HTMLTableRowElement>('.dmn-decision-table-container thead tr')
  if (!headerRow || !props.view.simulation.value) return
  generation++
  const row = document.createElement('tr')
  row.className = ROW_CLASS
  let outputIndex = 0
  slots.value = [...headerRow.cells].map((headerCell, index) => {
    const cell = document.createElement('td')
    cell.className = `${headerCell.className} decision-value-cell`
    row.append(cell)
    const isOutput = headerCell.classList.contains('output-cell')
    return {
      key: `${generation}-${index}`,
      element: cell,
      kind: headerCell.classList.contains('index-column') ? 'index' : headerCell.dataset.colId ? 'input' : isOutput ? 'output' : 'other',
      column: headerCell.dataset.colId ?? (isOutput ? outputIndex++ : null),
    }
  })
  headerRow.after(row)
}

function removeRow(): void {
  props.root?.querySelectorAll(`.${ROW_CLASS}`).forEach(row => row.remove())
  slots.value = []
}

watch(() => [props.root, props.renderCount, props.view.simulation.value], addRow, { flush: 'post', immediate: true })
onUnmounted(removeRow)
</script>

<style>
/* The value row sits in the table head: a quiet band in the ground colour, the controls as boxed fields. */
.dmn-decision-table-container thead tr.decision-value-row td {
  height: auto;
  padding: 2px !important;
  vertical-align: middle;
  font-family: var(--dj-font);
  font-weight: 500;
  background: var(--dj-ground) !important;
  border-bottom: 1px solid var(--dj-line);
}

.dmn-decision-table-container thead tr.decision-value-row .data-control,
.dmn-decision-table-container thead tr.decision-value-row .data-control-choice,
.dmn-decision-table-container thead tr.decision-value-row .data-control-input {
  width: 100%;
}

.dmn-decision-table-container thead tr.decision-value-row .data-control-input {
  height: auto;
  min-height: 20px;
}

.decision-value-answer,
.decision-value-result {
  display: block;
  font-family: var(--dj-font);
  padding: 0 0.3em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.decision-value-answer {
  color: var(--dj-text-muted);
  font-style: italic;
}

.decision-value-result {
  font-weight: 600;
  color: var(--dj-text);
}

.decision-value-reset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  color: var(--dj-accent);
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.decision-value-reset:hover {
  background: var(--dj-hover);
}

.decision-value-reset:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: -2px;
}
</style>
