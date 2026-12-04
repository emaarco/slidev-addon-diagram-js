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
    panelMode="path"
  >
    <template v-if="props.pathSimulation" #panel="{ inWorkspace }">
      <PathSimulationPanel
        :target="pathTarget"
        :revision="modelRevision"
        :variables="props.variables"
        :scenariosFilePath="props.scenariosFilePath"
        :controls="props.controls"
        :ranges="props.ranges"
        :scenario="props.scenario"
        :divider="!inWorkspace"
      />
    </template>
  </DiagramModeler>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import type { NumberRange, Variables } from '@emaarco/bpmn-js-data-simulation'
import '../../src/bpmn/bpmn.css'
import { BpmnModelerNotation } from '../../src/bpmn/BpmnModelerNotation'
import type { Engine } from '../../src/bpmn/engines/bpmnEngines'
import type { PathSimulationTarget } from '../../src/bpmn/PathSimulationTarget'
import PathSimulationPanel from '../../src/bpmn/ui/PathSimulationPanel.vue'
import { parseMaxScale } from '../../src/bpmn/utils/parseMaxScale'
import { DiagramFileLoader } from '../../src/shared/lib/DiagramFileLoader'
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

// The path is marked on the open workspace while it is in Path, else on the tile.
const previewTarget = shallowRef<PathSimulationTarget | null>(null)
const modelerTarget = shallowRef<PathSimulationTarget | null>(null)
const pathTarget = computed(() => modelerTarget.value ?? previewTarget.value)
const modelRevision = ref(0)
const scenariosLoader = new DiagramFileLoader('BPMN')

const notation = computed(() => new BpmnModelerNotation({
  engine: props.engine,
  tokenSimulation: props.tokenSimulation,
  transactionBoundaries: props.transactionBoundaries,
  // With an engine and scenarios the token simulation decides the gateways from the data.
  dataSimulation: props.tokenSimulation && props.engine && props.scenariosFilePath
    ? { engine: props.engine, loadScenarios: async () => JSON.parse(await scenariosLoader.fetchFile(props.scenariosFilePath!)) }
    : undefined,
  pathSimulation: props.pathSimulation
    ? {
        engine: props.engine ?? 'zeebe',
        onTarget: (target, of) => { (of === 'modeler' ? modelerTarget : previewTarget).value = target },
        onModelChanged: () => { modelRevision.value++ },
      }
    : undefined,
  maxScale: parseMaxScale(props.maxScale),
}, new DiagramTheme(theme.value)))
</script>
