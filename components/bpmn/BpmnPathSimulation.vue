<template>
  <DiagramModeler
    class="bpmn-path-simulation"
    :notation="notation"
    :filePath="props.bpmnFilePath"
    :width="props.width"
    :height="props.height"
    :theme="theme"
    :frame="props.frame"
    :save="props.save"
    openMode="path"
  >
    <!-- The data pill: inside the tile, and in the workspace while Path runs. -->
    <template #data="{ placement, mode }">
      <BpmnDataPill v-if="placement === 'tile' || mode === 'path'" :data="data" :placement="placement" />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed, onUnmounted, useId, watch } from 'vue'
import { useSlideContext } from '@slidev/client'
import type { NumberRange, Variables } from '@emaarco/bpmn-js-data-simulation'
import '../../src/bpmn/bpmn.css'
import { BpmnModelerNotation } from '../../src/bpmn/BpmnModelerNotation'
import { BpmnScenarioData } from '../../src/bpmn/BpmnScenarioData'
import type { Engine } from '../../src/bpmn/engines/bpmnEngines'
import BpmnDataPill from '../../src/bpmn/ui/BpmnDataPill.vue'
import { parseMaxScale } from '../../src/bpmn/utils/parseMaxScale'
import { DiagramTheme, type DiagramThemeName } from '../../src/shared/lib/DiagramTheme'
import { DocumentTheme } from '../../src/shared/lib/DocumentTheme'
import type { TileFrame } from '../../src/shared/lib/TileFrame'
import DiagramModeler from '../../src/shared/ui/DiagramModeler.vue'

const props = withDefaults(defineProps<{
  bpmnFilePath: string
  engine?: Engine
  variables?: Variables
  scenariosFilePath?: string
  controls?: 'auto' | 'none' | string[]
  ranges?: Record<string, Partial<NumberRange>>
  scenario?: string
  steps?: Variables[]
  width?: string
  height?: string
  maxScale?: number
  theme?: DiagramThemeName
  frame?: TileFrame
  save?: boolean
}>(), {
  engine: 'zeebe',
  controls: 'auto',
  width: '100%',
  height: '400px',
  save: false,
})

const theme = new DocumentTheme(() => props.theme).name
// One data state for the tile and its workspace: a value set on the slide is there in Path, and back after Done.
const data = new BpmnScenarioData(() => props)

// `steps`: each slide click adds the variables of one more step.
if (props.steps?.length) {
  const steps = props.steps
  const { $clicks, $clicksContext } = useSlideContext()
  const clickKey = `bpmn-path-steps-${useId()}`
  $clicksContext.register(clickKey, { delta: 0, max: steps.length })
  onUnmounted(() => $clicksContext.unregister(clickKey))
  watch($clicks, click => data.setSteps(steps.slice(0, click)), { immediate: true })
}

// `engine` is the language the conditions are read in, not a modeler engine: no properties panel.
const notation = computed(() => new BpmnModelerNotation({
  tokenSimulation: false,
  transactionBoundaries: false,
  pathSimulation: { engine: props.engine, data },
  maxScale: parseMaxScale(props.maxScale),
}, new DiagramTheme(theme.value)))
</script>
