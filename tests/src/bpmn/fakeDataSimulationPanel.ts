import DataSimulationModule from '@emaarco/bpmn-js-data-simulation'
import { vi } from 'vitest'

type Listener = (event?: any) => void

/**
 * The data simulation's real DataSimulationPanel, built from the package's module over a fake event bus, canvas,
 * palette and data simulation: a package update that moves what DataVariablesPanel reaches into fails here.
 */
export function mountDataSimulationPanel() {
  const listeners = new Map<string, Listener[]>()
  const fire = (event: string, payload?: object) => listeners.get(event)?.forEach(listener => listener(payload))
  const canvasContainer = document.createElement('div')
  document.body.append(canvasContainer)
  let enabled = true
  const services: Record<string, any> = {
    eventBus: {
      on: vi.fn((event: string, listener: Listener) => listeners.set(event, [...(listeners.get(event) ?? []), listener])),
      off: vi.fn((event: string, listener: Listener) => listeners.set(event, (listeners.get(event) ?? []).filter(other => other !== listener))),
    },
    canvas: { getContainer: () => canvasContainer },
    tokenSimulationPalette: { addEntry: vi.fn() },
    dataSimulation: {
      isEnabled: () => enabled,
      getSnapshot: () => ({ engineLabel: 'Zeebe', expressionLanguage: 'FEEL', instances: [], selectedInstanceId: null, scenarios: [], log: [] }),
      subscribe: () => () => {},
      selectInstance: vi.fn(),
      setInstanceVariables: vi.fn(),
    },
  }
  const [, DataSimulationPanel] = (DataSimulationModule as any).dataSimulationPanel
  services.dataSimulationPanel = new DataSimulationPanel(services.eventBus, services.canvas, services.tokenSimulationPalette, services.dataSimulation)
  const setEnabled = (value: boolean) => {
    enabled = value
    fire('dataSimulation.toggle', { enabled: value })
  }
  // diagram-js throws for a service it has no provider for.
  const service = (name: string) => {
    if (!(name in services)) throw new Error(`No provider for "${name}"!`)
    return services[name]
  }
  return { services, service, fire, listeners, canvasContainer, setEnabled }
}
