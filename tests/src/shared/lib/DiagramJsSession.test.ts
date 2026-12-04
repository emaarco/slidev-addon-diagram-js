import { describe, expect, it, vi } from 'vitest'
import { DiagramJsSession } from '../../../../src/shared/lib/DiagramJsSession'
import { type FakeElement, fakeDiagramServices } from '../fakeDiagramJs'

const SUB_PROCESS: FakeElement = { id: 'SubProcess_1', label: 'Checkout' }
const TASK: FakeElement = { id: 'Task_2', label: 'Ship order', parent: SUB_PROCESS }
const UNNAMED: FakeElement = { id: 'Gateway_3' }
const LABEL: FakeElement = { id: 'Task_2_label', labelTarget: TASK, parent: SUB_PROCESS }

function openSession(overrides = {}, sources = ['title Board']) {
  const diagram = fakeDiagramServices()
  const destroy = vi.fn()
  const exportSource = vi.fn()
  sources.forEach(source => exportSource.mockResolvedValueOnce(source))
  exportSource.mockResolvedValue(sources[sources.length - 1])
  const session = new DiagramJsSession({ get: diagram.get, destroy }, {
    exportSource,
    labelOf: element => String(element.label ?? ''),
    ...overrides,
  })
  return { session, diagram, destroy }
}

describe('DiagramJsSession', () => {
  it('locates the selected element in its containers, after the diagram\'s own name', () => {
    const { session, diagram } = openSession()
    diagram.root.label = 'Bike order'

    expect(session.location()).toEqual([{ id: 'root', label: 'Bike order' }])
    diagram.select(TASK)
    expect(session.location()).toEqual([
      { id: 'root', label: 'Bike order' },
      { id: 'SubProcess_1', label: 'Checkout' },
      { id: 'Task_2', label: 'Ship order' },
    ])
  })

  it('names an element without a name by its id and skips labels', () => {
    const { session, diagram } = openSession()

    diagram.select(UNNAMED)
    expect(session.location()).toEqual([{ id: 'Gateway_3', label: 'Gateway_3' }])
    diagram.select(LABEL)
    expect(session.location()).toEqual([{ id: 'SubProcess_1', label: 'Checkout' }])
  })

  it('reports edits, selections and zoom changes', () => {
    const { session, diagram } = openSession()
    const changes: string[] = []
    session.onChange(change => changes.push(change))

    diagram.fire('commandStack.changed')
    diagram.select(TASK)
    diagram.fire('canvas.viewbox.changed')

    expect(changes).toEqual(['model', 'selection', 'zoom'])
  })

  it('hands back only a source that differs from the one it opened with', async () => {
    await expect(openSession({}, ['title Board']).session.exportChanges()).resolves.toBeNull()
    await expect(openSession({}, ['title Board', 'title Edited']).session.exportChanges()).resolves.toBe('title Edited')
  })

  it('zooms around the centre of the canvas the palette leaves free', () => {
    const { session, diagram } = openSession()
    const { canvas } = diagram.services
    canvas.zoom.mockReturnValue(0.75)
    session.setLeftInset(200)

    session.zoomTo(1.5)

    expect(session.zoom()).toBe(0.75)
    expect(canvas.zoom).toHaveBeenCalledWith(1.5, { x: 500, y: 300 })
  })

  it('refits for a new left inset until the user moves the canvas', () => {
    const { session, diagram } = openSession()
    const fits = () => diagram.services.canvas.viewbox.mock.calls.filter(([box]: [unknown]) => box).length

    session.setLeftInset(60)
    expect(fits()).toBe(1)

    diagram.fire('canvas.viewbox.changed')
    session.setLeftInset(340)
    expect(fits()).toBe(1)

    session.fit()
    expect(fits()).toBe(2)
  })

  it('cleans up and destroys the diagram', () => {
    const onDestroy = vi.fn()
    const { session, destroy } = openSession({ onDestroy })

    session.destroy()

    expect(onDestroy).toHaveBeenCalledOnce()
    expect(destroy).toHaveBeenCalledOnce()
  })
})
