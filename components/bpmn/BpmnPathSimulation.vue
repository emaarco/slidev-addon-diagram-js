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
    panelMode="path"
  >
    <template #panel="{ inWorkspace }">
      <PathSimulationPanel
        :target="pathTarget"
        :revision="modelRevision"
        :variables="props.variables"
        :scenariosFilePath="props.scenariosFilePath"
        :controls="props.controls"
        :ranges="props.ranges"
        :scenario="props.scenario"
        :steps="props.steps"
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

// The path is marked on the open workspace while it is in Path, else on the tile.
const previewTarget = shallowRef<PathSimulationTarget | null>(null)
const modelerTarget = shallowRef<PathSimulationTarget | null>(null)
const pathTarget = computed(() => modelerTarget.value ?? previewTarget.value)
const modelRevision = ref(0)

// `engine` is the language the conditions are read in, not a modeler engine: no properties panel.
const notation = computed(() => new BpmnModelerNotation({
  tokenSimulation: false,
  transactionBoundaries: false,
  pathSimulation: {
    engine: props.engine,
    onTarget: (target, of) => { (of === 'modeler' ? modelerTarget : previewTarget).value = target },
    onModelChanged: () => { modelRevision.value++ },
  },
  maxScale: parseMaxScale(props.maxScale),
}, new DiagramTheme(theme.value)))
</script>
