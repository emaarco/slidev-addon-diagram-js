<template>
  <span class="data-control" :class="{ 'data-control--wide': props.wide }">
    <label v-if="field.kind === 'boolean'" class="data-control-switch" :class="{ 'is-set': field.value !== undefined }">
      <input
        type="checkbox"
        role="switch"
        :name="field.name"
        :aria-label="field.label"
        :checked="field.value === true"
        :indeterminate="field.value === undefined"
        @change="emit('update', ($event.target as HTMLInputElement).checked)"
      />
      <span class="data-control-switch-value">{{ field.value === undefined ? '–' : String(field.value === true) }}</span>
    </label>

    <template v-else-if="field.kind === 'number' && field.range">
      <input
        type="range"
        class="data-control-slider"
        :class="{ 'is-unset': field.value === undefined }"
        :name="`${field.name}-slider`"
        :aria-label="`${field.label} slider`"
        :min="field.range.min"
        :max="field.range.max"
        :step="field.range.step"
        :value="field.value ?? field.range.min"
        :style="{ '--data-control-fill': `${fill}%` }"
        @input="updateNumber"
      />
      <input
        type="number"
        step="any"
        class="data-control-input data-control-number"
        :name="field.name"
        :aria-label="field.label"
        :value="field.value ?? ''"
        placeholder="–"
        @input="updateNumber"
      />
    </template>

    <!-- The options are suggestions: any other value can be typed too. -->
    <span v-else-if="field.kind === 'choice'" class="data-control-choice">
      <input
        type="text"
        class="data-control-input data-control-select"
        :name="field.name"
        :aria-label="field.label"
        :list="optionsId"
        :value="field.text ?? ''"
        placeholder="–"
        autocomplete="off"
        @input="emit('update', ($event.target as HTMLInputElement).value)"
      />
      <datalist :id="optionsId">
        <option v-for="option in field.options ?? []" :key="option" :value="option" />
      </datalist>
      <WorkspaceIcon name="chevron-down" :size="12" />
    </span>

    <input
      v-else
      type="text"
      class="data-control-input data-control-text"
      :class="{ 'is-invalid': field.invalid }"
      :name="field.name"
      :aria-label="field.label"
      :value="field.text ?? ''"
      :inputmode="field.kind === 'number' ? 'decimal' : undefined"
      placeholder="–"
      @input="emit('update', ($event.target as HTMLInputElement).value)"
    />
  </span>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { DataField } from '../lib/dataPill'
import WorkspaceIcon from './workspace/WorkspaceIcon.vue'

const props = defineProps<{ field: DataField; wide?: boolean }>()
const emit = defineEmits<{ update: [value: unknown] }>()

const field = computed(() => props.field)
const optionsId = `data-control-options-${useId()}`

// How far the slider is filled, in percent of its range.
const fill = computed(() => {
  const range = field.value.range
  const value = Number(field.value.value)
  if (!range || field.value.value === undefined || !Number.isFinite(value) || range.max === range.min) return 0
  return Math.min(100, Math.max(0, ((value - range.min) / (range.max - range.min)) * 100))
})

function updateNumber(event: Event): void {
  const number = (event.target as HTMLInputElement).valueAsNumber
  if (!Number.isNaN(number)) emit('update', number)
}
</script>

<style>
/* In the data pill a control is quiet: a value without a box until it is hovered or focused, as tall as the pill. In
   the drawer and in a value row (`wide`) the same controls are form fields: text and choices get a box. Sizes are in
   em of the surrounding text, so the tile (9px) and the workspace (12.5px) share them; no target is under 20px. */
.data-control {
  display: inline-flex;
  align-items: center;
  align-self: stretch;
  gap: 0.4em;
  min-width: 0;
  font-weight: 500;
}

.data-control--wide {
  display: flex;
  align-self: auto;
  min-height: 20px;
}

.data-control .data-control-input {
  box-sizing: border-box;
  height: 100%;
  min-height: 20px;
  min-width: 0;
  padding: 0 0.25em;
  font: inherit;
  font-weight: 500;
  color: var(--dj-text);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--dj-radius-sm);
}

.data-control--wide .data-control-input {
  height: 2.2em;
}

.data-control .data-control-input:hover {
  border-color: var(--dj-contour);
}

.data-control .data-control-input:focus {
  outline: none;
  background: var(--dj-surface);
  border-color: var(--dj-accent);
}

.data-control .data-control-input::placeholder {
  color: var(--dj-text-muted);
  font-weight: 400;
}

.data-control .data-control-input.is-invalid {
  border-color: var(--dj-danger);
}

/* A number reads as tabular text next to its slider. */
.data-control .data-control-number {
  width: 3.6em;
  text-align: left;
  font-variant-numeric: tabular-nums;
  -moz-appearance: textfield;
}

.data-control--wide .data-control-number {
  width: 3.8em;
}

.data-control .data-control-number::-webkit-inner-spin-button,
.data-control .data-control-number::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

/* Text and choices have no slider to show they take a value: they keep a hairline box. */
.data-control .data-control-text,
.data-control .data-control-select {
  border-color: var(--dj-line);
  background-color: var(--dj-surface);
}

.data-control .data-control-text {
  width: 7em;
}

.data-control .data-control-choice {
  position: relative;
  display: inline-flex;
  align-items: center;
  align-self: stretch;
  min-width: 0;
}

.data-control .data-control-choice .workspace-icon {
  position: absolute;
  right: 0.45em;
  width: 0.85em;
  height: 0.85em;
  pointer-events: none;
  color: var(--dj-text-muted);
}

.data-control .data-control-select {
  -webkit-appearance: none;
  appearance: none;
  cursor: text;
  width: 8.4em;
  padding-right: 1.5em;
  text-overflow: ellipsis;
}

/* The browser's own datalist indicator: the chevron stands in for it. */
.data-control .data-control-select::-webkit-calendar-picker-indicator {
  opacity: 0;
}

.data-control--wide .data-control-choice,
.data-control--wide .data-control-text,
.data-control--wide .data-control-select {
  width: 100%;
}

/* A slim slider in the brand: a 2px track filled in the interaction colour up to the value, a small solid thumb. */
.data-control .data-control-slider {
  -webkit-appearance: none;
  appearance: none;
  flex: none;
  width: 4.6em;
  height: 100%;
  min-height: 20px;
  margin: 0;
  background: transparent;
  cursor: pointer;
}

.data-control--wide .data-control-slider {
  width: 4.2em;
  height: 2.2em;
}

.data-control .data-control-slider:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: -2px;
  border-radius: 4px;
}

.data-control .data-control-slider::-webkit-slider-runnable-track {
  height: 2px;
  border-radius: 1px;
  background: linear-gradient(to right, var(--dj-accent) var(--data-control-fill, 0%), var(--dj-contour) var(--data-control-fill, 0%));
}

.data-control .data-control-slider::-moz-range-track {
  height: 2px;
  border-radius: 1px;
  background: linear-gradient(to right, var(--dj-accent) var(--data-control-fill, 0%), var(--dj-contour) var(--data-control-fill, 0%));
}

.data-control .data-control-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 9px;
  height: 9px;
  margin-top: -3.5px;
  border: 0;
  border-radius: 50%;
  background: var(--dj-accent);
  box-shadow: 0 0 0 2px var(--dj-raised);
}

.data-control .data-control-slider::-moz-range-thumb {
  width: 9px;
  height: 9px;
  border: 0;
  border-radius: 50%;
  background: var(--dj-accent);
  box-shadow: 0 0 0 2px var(--dj-raised);
}

.data-control .data-control-slider.is-unset::-webkit-slider-thumb {
  background: var(--dj-raised);
  box-shadow: inset 0 0 0 2px var(--dj-contour);
}

.data-control .data-control-slider.is-unset::-moz-range-thumb {
  background: var(--dj-raised);
  box-shadow: inset 0 0 0 2px var(--dj-contour);
}

/* A boolean as a small switch with its value next to it; unset shows the knob in the middle of a dashed track. */
.data-control .data-control-switch {
  display: inline-flex;
  align-items: center;
  align-self: stretch;
  gap: 0.45em;
  min-height: 20px;
  cursor: pointer;
  color: var(--dj-text);
}

.data-control .data-control-switch input {
  -webkit-appearance: none;
  appearance: none;
  position: relative;
  flex: none;
  width: 2em;
  height: 1.15em;
  margin: 0;
  background: var(--dj-hover);
  border: 1px solid var(--dj-contour);
  border-radius: 99px;
  cursor: pointer;
  transition: background-color var(--dj-motion-fast, 150ms) var(--dj-ease, ease);
}

.data-control .data-control-switch input::after {
  content: "";
  position: absolute;
  top: 0.12em;
  left: 0.12em;
  width: 0.75em;
  height: 0.75em;
  border-radius: 50%;
  background: var(--dj-text-muted);
  transition: transform var(--dj-motion-fast, 150ms) var(--dj-ease, ease);
}

.data-control .data-control-switch input:checked {
  background: var(--dj-accent);
  border-color: var(--dj-accent);
}

.data-control .data-control-switch input:checked::after {
  transform: translateX(0.85em);
  background: var(--dj-on-accent);
}

.data-control .data-control-switch input:indeterminate {
  background: transparent;
  border-style: dashed;
}

.data-control .data-control-switch input:indeterminate::after {
  transform: translateX(0.43em);
  background: var(--dj-contour);
}

.data-control .data-control-switch input:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

.data-control .data-control-switch-value {
  min-width: 2em;
  font-variant-numeric: tabular-nums;
}

.data-control .data-control-switch:not(.is-set) .data-control-switch-value {
  font-weight: 400;
  color: var(--dj-text-muted);
}

@media (prefers-reduced-motion: reduce) {
  .data-control .data-control-switch input,
  .data-control .data-control-switch input::after {
    transition: none;
  }
}
</style>
