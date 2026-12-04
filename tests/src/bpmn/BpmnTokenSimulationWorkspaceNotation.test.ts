import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('./fakeBpmnJs')).FakeBpmnViewer }))
vi.mock('bpmn-js-token-simulation/lib/viewer', () => ({ default: 'token-simulation-viewer' }))
vi.mock('@emaarco/bpmn-js-data-simulation', () => ({ default: 'data-simulation' }))
vi.mock('../../../src/bpmn/engines/zeebe', () => ({ zeebeEngine: { additionalModules: [], moddleExtensions: {}, supportsTransactionBoundaries: false } }))
vi.mock('../../../src/bpmn/engines/camunda7', () => ({ camunda7Engine: { additionalModules: [], moddleExtensions: {}, supportsTransactionBoundaries: true } }))

import { BpmnTokenSimulationNotation } from '../../../src/bpmn/BpmnTokenSimulationNotation'
import { BpmnTokenSimulationWorkspaceNotation } from '../../../src/bpmn/BpmnTokenSimulationWorkspaceNotation'
import { bpmnJs } from './fakeBpmnJs'

const XML = '<definitions id="newsletter"/>'

describe('BpmnTokenSimulationWorkspaceNotation', () => {
  const notation = new BpmnTokenSimulationWorkspaceNotation(new BpmnTokenSimulationNotation({}))

  beforeEach(() => {
    bpmnJs.reset()
    bpmnJs.savedXml = XML
  })

  it('runs the token simulation in the canvas, fitted, and hands nothing back', async () => {
    const canvas = document.createElement('div')

    const session = await notation.openModeler(XML, { canvas })

    expect(bpmnJs.lastViewer().options.container).toBe(canvas)
    expect(bpmnJs.lastViewer().options.additionalModules).toContain('token-simulation-viewer')
    expect(bpmnJs.lastViewer().importXML).toHaveBeenCalledWith(XML)
    expect(bpmnJs.lastViewer().fittedViewbox()).toBeDefined()
    await expect(session.exportChanges()).resolves.toBeNull()
  })

  it('destroys the viewer when the diagram cannot be shown', async () => {
    bpmnJs.importError = new Error('broken XML')

    await expect(notation.openModeler(XML, { canvas: document.createElement('div') })).rejects.toThrow('broken XML')
    expect(bpmnJs.lastViewer().destroy).toHaveBeenCalledOnce()
  })

  it('destroys the viewer with the session', async () => {
    const session = await notation.openModeler(XML, { canvas: document.createElement('div') })

    session.destroy()

    expect(bpmnJs.lastViewer().destroy).toHaveBeenCalledOnce()
  })
})
