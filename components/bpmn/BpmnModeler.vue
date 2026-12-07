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
    <!-- Bottom-left: Simulate with its controls wherever the token simulation runs (the tile's preview unless the path
         simulation takes it), and the data pill on the tile while the preview runs with data, in the workspace in Path
         and whenever the token simulation runs with data. -->
    <template v-if="props.tokenSimulation || data" #data="{ placement, mode }">
      <TokenSimulationControls
        v-if="props.tokenSimulation && (placement === 'workspace' || !props.pathSimulation)"
        :simulation="simulations[placement]"
        :placement="placement"
      />
      <BpmnDataPill
        v-if="data && (placement === 'tile' ? hasDataOnTile : mode === 'path' || !!dataSimulation)"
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
import { TokenSimulation } from '../../src/bpmn/TokenSimulation'
import BpmnDataPill from '../../src/bpmn/ui/BpmnDataPill.vue'
import TokenSimulationControls from '../../src/bpmn/ui/TokenSimulationControls.vue'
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
// One data state for the tile and its workspace: the path on the tile and in Path, the start data of the token simulation.
const data = props.pathSimulation || runsWithData ? new BpmnScenarioData(() => props) : null
// Without an engine the conditions are read as FEEL.
const conditionsEngine = props.engine ?? 'zeebe'
const dataSimulation = data && runsWithData ? { engine: conditionsEngine, data } : undefined
// The tile's preview: the path simulation, else the token simulation with its data.
const hasDataOnTile = props.pathSimulation || runsWithData
// The token simulation's controls of the tile and of the workspace, each over its own diagram's simulation.
const simulations = { tile: new TokenSimulation(), workspace: new TokenSimulation() }

const notation = computed(() => new BpmnModelerNotation({
  engine: props.engine,
  tokenSimulation: props.tokenSimulation,
  transactionBoundaries: props.transactionBoundaries,
  dataSimulation,
  simulations,
  pathSimulation: data && props.pathSimulation ? { engine: conditionsEngine, data } : undefined,
  maxScale: parseMaxScale(props.maxScale),
}, new DiagramTheme(theme.value)))
</script>
