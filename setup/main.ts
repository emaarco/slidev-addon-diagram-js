import { defineAppSetup } from '@slidev/types'
import Bpmn from '../components/bpmn/Bpmn.vue'
import BpmnModeler from '../components/bpmn/BpmnModeler.vue'
import BpmnTokenSimulation from '../components/bpmn/BpmnTokenSimulation.vue'
import DarkBackdrop from './DarkBackdrop.vue'
import DarkModeToggle from './DarkModeToggle.vue'

// The toolkit theme ships a `bpmn` LAYOUT (layout: bpmn), which Slidev also
// exposes as a component named `Bpmn` — shadowing this addon's static <Bpmn>
// viewer so the layout renders itself recursively (blank). Registering the
// addon components here, after the theme, makes <Bpmn> resolve to the viewer.
// The two demo components stand in for raw HTML, which the deck's slides may not contain (npm run verify).
export default defineAppSetup(({ app }) => {
  app.component('Bpmn', Bpmn)
  app.component('BpmnModeler', BpmnModeler)
  app.component('BpmnTokenSimulation', BpmnTokenSimulation)
  app.component('DarkBackdrop', DarkBackdrop)
  app.component('DarkModeToggle', DarkModeToggle)
})
