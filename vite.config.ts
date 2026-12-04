import { defineConfig } from 'vite'
import { DiagramSaveEndpoint } from './src/shared/server/DiagramSaveEndpoint.ts'

export default defineConfig({
  // The `save` prop writes through the dev server; a built deck has no endpoint. Other machines may only write with
  // DIAGRAM_JS_SAVE_REMOTE=true (`slidev --remote` shares the dev server with the audience).
  plugins: [DiagramSaveEndpoint.plugin({ allowRemote: process.env.DIAGRAM_JS_SAVE_REMOTE === 'true' })],
  server: {
    allowedHosts: ['.localhost'],
  },
  optimizeDeps: {
    include: [
      'bpmn-js/lib/Viewer',
      'bpmn-js/lib/Modeler',
      'bpmn-js-token-simulation/lib/viewer',
      'bpmn-js-properties-panel',
      'camunda-bpmn-js-behaviors/lib/camunda-cloud',
      'camunda-transaction-boundaries',
      'dmn-js/lib/Viewer',
      'dmn-js/lib/Modeler',
      'dmn-js-properties-panel',
      '@emaarco/dmn-js-simulation',
      '@emaarco/bpmn-js-data-simulation',
      '@miragon/team-topologies-renderer',
      '@miragon/team-topologies-schema-model',
      '@miragon/wardley-renderer',
      '@miragon/event-storming-renderer',
    ],
  },
})
