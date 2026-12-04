<template>
  <div
    class="sim-result"
    :class="{ 'sim-result--miss': !props.result.matchedRuleIndices.length, 'sim-result--warn': !!props.result.violation }"
  >
    <span class="sim-arrow">→</span>

    <!-- COLLECT with an aggregation collapses to a single scalar -->
    <span v-if="props.result.aggregation" class="sim-output">
      {{ props.result.aggregation.fn }}({{ props.result.aggregation.output }}) =
      <strong>{{ props.result.aggregation.value }}</strong>
    </span>

    <!-- One pill per reported output row (list policies show several) -->
    <template v-else-if="props.result.outputs.length">
      <span v-for="(output, index) in props.result.outputs" :key="index" class="sim-output">
        <template v-for="(value, key) in output" :key="key">
          {{ key }} = <strong>{{ formatValue(value) }}</strong>
        </template>
      </span>
    </template>

    <span v-else class="sim-none">no matching rule</span>

    <span v-if="props.result.violation" class="sim-violation">⚠ {{ formatMessage(props.result.violation) }}</span>

    <span v-if="props.result.reportedRuleIndices.length" class="sim-rule">
      {{ props.result.reportedRuleIndices.length > 1 ? 'Rules' : 'Rule' }}
      {{ props.result.reportedRuleIndices.map(index => index + 1).join(', ') }}
    </span>
  </div>
</template>

<script setup lang="ts">
import type { EvaluationResult } from '@emaarco/dmn-js-simulation'
import { formatMessage } from '../utils/formatMessage'
import { formatValue } from '../utils/formatValue'

// The outcome of one evaluation: the outputs, a broken hit policy, the reported rules.
const props = defineProps<{ result: EvaluationResult }>()
</script>

<style>
.dj-scope .sim-result {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  padding: 8px 10px;
  font-family: var(--dj-font);
  font-size: 14px;
  color: var(--dj-text);
  background: var(--dj-success-surface);
  border: 1px solid var(--dj-success);
  border-radius: var(--dj-radius-sm);
}

.dj-scope .sim-result--miss {
  background: var(--dj-danger-surface);
  border-color: var(--dj-danger);
}

.dj-scope .sim-result--warn {
  background: var(--dj-warning-surface);
  border-color: var(--dj-warning);
}

.dj-scope .sim-arrow {
  font-weight: 700;
}

/* Each reported output row as a pill — several appear for list policies. */
.dj-scope .sim-output {
  padding: 1px 6px;
  background: color-mix(in srgb, var(--dj-text) 6%, transparent);
  border-radius: 4px;
}

.dj-scope .sim-violation {
  flex-basis: 100%;
  font-size: 12px;
  font-weight: 600;
}

.dj-scope .sim-rule {
  margin-left: auto;
  font-size: 12px;
  opacity: 0.75;
}
</style>
