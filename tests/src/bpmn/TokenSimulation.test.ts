import { describe, expect, it, vi } from 'vitest'
import { TokenSimulation } from '../../../src/bpmn/TokenSimulation'

type Listener = (event?: any) => void

const PROCESS = { id: 'Process_1', type: 'bpmn:Process' }

// The plugin's services as far as the controls use them, with an event bus that fires like the plugin does.
function fakePlugin(elements: object[] = []) {
  const listeners = new Map<string, Listener[]>()
  const fire = (event: string, payload?: object) => listeners.get(event)?.forEach(listener => listener(payload))
  const startAction = vi.fn()
  const services: Record<string, any> = {
    eventBus: {
      on: vi.fn((event: string, listener: Listener) => listeners.set(event, [...(listeners.get(event) ?? []), listener])),
      off: vi.fn((event: string, listener: Listener) => listeners.set(event, (listeners.get(event) ?? []).filter(other => other !== listener))),
    },
    toggleMode: { toggleMode: vi.fn((active: boolean) => fire('tokenSimulation.toggleMode', { active })) },
    pauseSimulation: { toggle: vi.fn() },
    resetSimulation: { resetSimulation: vi.fn(() => fire('tokenSimulation.resetSimulation')) },
    animation: {
      getAnimationSpeed: () => 1,
      setAnimationSpeed: vi.fn((speed: number) => fire('tokenSimulation.animationSpeedChanged', { speed })),
    },
    elementRegistry: { filter: (test: (element: object) => boolean) => elements.filter(test) },
    scopeFilter: { isShown: () => true },
    contextPads: {
      // The trigger pad of a start event: one context, the root scope that subscribes to it.
      getHandlers: () => [{ createContextPads: (element: object) => [{ action: (contexts: unknown) => startAction(element, contexts), contexts: () => [{ scope: 'root' }] }] }],
    },
  }
  const simulation = new TokenSimulation()
  const service = (name: string) => services[name]
  simulation.attach(service)
  return { simulation, services, service, fire, startAction, listeners }
}

const instance = (overrides: object = {}) => ({ parent: null, element: { type: 'bpmn:Process' }, running: true, colors: { primary: '#0A84FF' }, ...overrides })

describe('TokenSimulation', () => {
  it('is off and at 1x until the plugin says otherwise', () => {
    const { simulation } = fakePlugin()

    expect(simulation.active.value).toBe(false)
    expect(simulation.running.value).toBe(false)
    expect(simulation.speed.value).toBe(1)
    expect(simulation.trail.value).toEqual([])
  })

  it('switches the plugin on and off and follows it when it switches itself (T)', () => {
    const { simulation, services, fire } = fakePlugin()

    simulation.toggle()
    expect(services.toggleMode.toggleMode).toHaveBeenLastCalledWith(true)
    expect(simulation.active.value).toBe(true)

    fire('tokenSimulation.toggleMode', { active: false })
    expect(simulation.active.value).toBe(false)
  })

  it('starts at the process\'s leftmost plain start event through the plugin\'s own start action', () => {
    const timerStart = { id: 'Timer', type: 'bpmn:StartEvent', x: 0, parent: PROCESS, businessObject: { eventDefinitions: [{}] } }
    const rightStart = { id: 'Right', type: 'bpmn:StartEvent', x: 400, parent: PROCESS, businessObject: {} }
    const leftStart = { id: 'Left', type: 'bpmn:StartEvent', x: 100, parent: PROCESS, businessObject: {} }
    const nestedStart = { id: 'Nested', type: 'bpmn:StartEvent', x: 50, parent: { id: 'Sub', type: 'bpmn:SubProcess' }, businessObject: {} }
    const { simulation, startAction } = fakePlugin([timerStart, rightStart, nestedStart, leftStart])
    simulation.toggle()

    simulation.playPause()

    expect(startAction).toHaveBeenCalledOnce()
    expect(startAction).toHaveBeenCalledWith(leftStart, [{ scope: 'root' }])
  })

  it('starts at a start event in a participant of a collaboration', () => {
    const participantStart = { id: 'Start', type: 'bpmn:StartEvent', parent: { id: 'Participant', type: 'bpmn:Participant' }, businessObject: {} }
    const { simulation, startAction } = fakePlugin([participantStart])
    simulation.toggle()

    simulation.playPause()

    expect(startAction).toHaveBeenCalledWith(participantStart, expect.anything())
  })

  it('switches itself on to start, and skips a start event whose pad offers nothing', () => {
    const start = { id: 'Start', type: 'bpmn:StartEvent', parent: PROCESS, businessObject: {} }
    const { simulation, services, startAction } = fakePlugin([start])
    services.scopeFilter.isShown = () => false

    simulation.playPause()

    expect(simulation.active.value).toBe(true)
    expect(startAction).not.toHaveBeenCalled()
  })

  it('runs while an instance is under way; ▶ then pauses and resumes', () => {
    const { simulation, services, fire } = fakePlugin()
    simulation.toggle()
    const scope = instance()

    fire('tokenSimulation.simulator.createScope', { scope })
    fire('tokenSimulation.playSimulation')
    expect(simulation.running.value).toBe(true)
    expect(simulation.paused.value).toBe(false)
    expect(simulation.canReset.value).toBe(true)

    simulation.playPause()
    expect(services.pauseSimulation.toggle).toHaveBeenCalledOnce()
    fire('tokenSimulation.pauseSimulation')
    expect(simulation.paused.value).toBe(true)

    Object.assign(scope, { running: false })
    fire('tokenSimulation.simulator.destroyScope', { scope })
    expect(simulation.running.value).toBe(false)
    expect(simulation.canReset.value).toBe(true)
  })

  it('counts only process instances, not their child scopes or a message flow', () => {
    const { simulation, fire } = fakePlugin()

    fire('tokenSimulation.simulator.createScope', { scope: instance({ parent: instance() }) })
    fire('tokenSimulation.simulator.createScope', { scope: instance({ element: { type: 'bpmn:MessageFlow' } }) })

    expect(simulation.running.value).toBe(false)
    expect(simulation.canReset.value).toBe(false)
  })

  it('logs every element a token enters, with its kind and its instance\'s colour', () => {
    const { simulation, fire } = fakePlugin()
    const scope = instance()
    const enter = (element: object, onScope: object = scope) => fire('tokenSimulation.simulator.trace', { action: 'enter', element, scope: onScope })

    fire('tokenSimulation.simulator.trace', { action: 'signal', element: { type: 'bpmn:StartEvent', businessObject: { name: 'Order received' } }, scope })
    enter({ type: 'bpmn:SequenceFlow', businessObject: {} })
    fire('tokenSimulation.simulator.trace', { action: 'exit', element: { type: 'bpmn:UserTask', businessObject: { name: 'Check' } }, scope })
    enter({ type: 'bpmn:ExclusiveGateway', businessObject: { name: '' } })
    enter({ type: 'bpmn:UserTask', businessObject: { name: 'Check' } }, { parent: scope })
    enter({ type: 'bpmn:Process', businessObject: {} })
    fire('tokenSimulation.simulator.trace', { action: 'signal', element: { type: 'bpmn:IntermediateCatchEvent', businessObject: { name: 'Paid' } }, scope })
    fire('tokenSimulation.simulator.trace', { action: 'signal', element: { type: 'bpmn:IntermediateCatchEvent', incoming: [{ source: { type: 'bpmn:EventBasedGateway' } }], businessObject: { name: 'Timeout' } }, scope })

    expect(simulation.trail.value).toEqual([
      { number: 1, name: 'Order received', kind: 'event', color: '#0A84FF' },
      { number: 2, name: 'Exclusive gateway', kind: 'gateway', color: '#0A84FF' },
      { number: 3, name: 'Check', kind: 'activity', color: '#0A84FF' },
      { number: 4, name: 'Timeout', kind: 'event', color: '#0A84FF' },
    ])
  })

  it('keeps the newest 500 steps of a long run', () => {
    const { simulation, fire } = fakePlugin()

    for (let step = 1; step <= 501; step++) {
      fire('tokenSimulation.simulator.trace', { action: 'enter', element: { type: 'bpmn:Task', businessObject: { name: `Step ${step}` } }, scope: instance() })
    }

    expect(simulation.trail.value).toHaveLength(500)
    expect(simulation.trail.value[0]).toMatchObject({ number: 2, name: 'Step 2' })
    expect(simulation.trail.value[499].number).toBe(501)
  })

  it('clears the run on reset and when switched off', () => {
    const { simulation, fire } = fakePlugin()
    simulation.toggle()
    fire('tokenSimulation.simulator.createScope', { scope: instance() })
    fire('tokenSimulation.simulator.trace', { action: 'enter', element: { type: 'bpmn:StartEvent', businessObject: {} }, scope: instance() })

    simulation.reset()
    expect(simulation.trail.value).toEqual([])
    expect(simulation.running.value).toBe(false)
    expect(simulation.canReset.value).toBe(false)

    fire('tokenSimulation.simulator.createScope', { scope: instance() })
    simulation.toggle()
    expect(simulation.canReset.value).toBe(false)
  })

  it('cycles the speed ½× → 1× → 2× → ½× and follows the plugin\'s speed', () => {
    const { simulation, services } = fakePlugin()

    simulation.cycleSpeed()
    expect(services.animation.setAnimationSpeed).toHaveBeenLastCalledWith(2)
    expect(simulation.speed.value).toBe(2)
    simulation.cycleSpeed()
    expect(simulation.speed.value).toBe(0.5)
    simulation.cycleSpeed()
    expect(simulation.speed.value).toBe(1)
  })

  it('lets go of the plugin on detach, but only of the one attached', () => {
    const first = fakePlugin()
    const second = fakePlugin()
    const { simulation } = first
    simulation.attach(second.service)

    simulation.detach(first.service)
    second.fire('tokenSimulation.toggleMode', { active: true })
    expect(simulation.active.value).toBe(true)
    expect(first.listeners.get('tokenSimulation.toggleMode')).toEqual([])

    simulation.detach(second.service)
    expect(simulation.active.value).toBe(false)
    second.fire('tokenSimulation.toggleMode', { active: true })
    expect(simulation.active.value).toBe(false)
    simulation.toggle()
    expect(second.services.toggleMode.toggleMode).not.toHaveBeenCalled()
  })
})
