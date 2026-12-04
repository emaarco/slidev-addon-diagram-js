<template>
  <DiagramModeler
    :notation="notation"
    :filePath="props.bpmnFilePath"
    :width="props.width"
    :height="props.height"
    :propertiesPanelOpen="props.propertiesPanelOpen"
    :theme="theme"
    :frame="props.frame"
    :save="props.save"
    openMode="model"
  >
    <!-- The data pill: on the tile while the preview runs with data, in the workspace in Path and in Simulate with data. -->
    <template v-if="data" #data="{ placement, mode }">
      <BpmnDataPill
        v-if="placement === 'tile' ? hasDataOnTile : mode === 'path' || (mode === 'simulate' && !!dataSimulation)"
        :data="data"
        :placement="placement"
      />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed } from 'vue'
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
  bpmnFilePath?: string
  width?: string
  height?: string
  engine?: Engine
  propertiesPanelOpen?: boolean
  maxScale?: number
  tokenSimulation?: boolean
  transactionBoundaries?: boolean
  pathSimulation?: boolean
  variables?: Variables
  scenariosFilePath?: string
  controls?: 'auto' | 'none' | string[]
  ranges?: Record<string, Partial<NumberRange>>
  scenario?: string
  theme?: DiagramThemeName
  frame?: TileFrame
  save?: boolean
}>(), {
  width: '100%',
  height: '500px',
  save: false,
  propertiesPanelOpen: false,
  tokenSimulation: false,
  transactionBoundaries: false,
  pathSimulation: false,
  controls: 'auto',
})

const theme = new DocumentTheme(() => props.theme).name

// The token simulation decides the gateways from data when there is data: the path's, or an engine's scenarios.
const runsWithData = props.tokenSimulation && (props.pathSimulation || (!!props.engine && !!props.scenariosFilePath))
// One data state for the tile and its workspace: the path on the tile and in Path, the start data in Simulate.
const data = props.pathSimulation || runsWithData ? new BpmnScenarioData(() => props) : null
// Without an engine the conditions are read as FEEL.
const conditionsEngine = props.engine ?? 'zeebe'
const dataSimulation = data && runsWithData ? { engine: conditionsEngine, data } : undefined
// The tile's preview: the path simulation, else the token simulation with its data.
const hasDataOnTile = props.pathSimulation || runsWithData

const notation = computed(() => new BpmnModelerNotation({
  engine: props.engine,
  tokenSimulation: props.tokenSimulation,
  transactionBoundaries: props.transactionBoundaries,
  dataSimulation,
  pathSimulation: data && props.pathSimulation ? { engine: conditionsEngine, data } : undefined,
  maxScale: parseMaxScale(props.maxScale),
}, new DiagramTheme(theme.value)))
</script>
