import { describe, expect, it, vi } from 'vitest'
import { DiagramJsSession } from '../../../../src/shared/lib/DiagramJsSession'
import { type FakeElement, fakeDiagramServices } from '../fakeDiagramJs'

const SUB_PROCESS: FakeElement = { id: 'SubProcess_1', label: 'Checkout' }
const TASK: FakeElement = { id: 'Task_2', label: 'Ship order', parent: SUB_PROCESS }
const UNNAMED: FakeElement = { id: 'Gateway_3' }
const LABEL: FakeElement = { id: 'Task_2_label', labelTarget: TASK, parent: SUB_PROCESS }

function openSession(overrides = {}, sources = ['title Board'], elements: FakeElement[] = []) {
  const diagram = fakeDiagramServices(elements)
  const destroy = vi.fn()
  const exportSource = vi.fn()
  sources.forEach(source => exportSource.mockResolvedValueOnce(source))
  exportSource.mockResolvedValue(sources[sources.length - 1])
  const session = new DiagramJsSession({ get: diagram.get, destroy }, {
    exportSource,
    exportSvg: () => Promise.resolve('<svg/>'),
    groupOf: element => (element.kind ? String(element.kind) : null),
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

  it('fits beside the first islands only where the notation asks for it', () => {
    const { session, diagram } = openSession({ refitsForIslands: false })
    const fits = () => diagram.services.canvas.viewbox.mock.calls.filter(([box]: [unknown]) => box)

    session.setLeftInset(60)
    session.setLeftInset(340)
    session.fit()

    expect(fits()).toHaveLength(2)
    expect(fits()[1]).toEqual(fits()[0])
  })

  it('cleans up and destroys the diagram', () => {
    const onDestroy = vi.fn()
    const { session, destroy } = openSession({ onDestroy })

    session.destroy()

    expect(onDestroy).toHaveBeenCalledOnce()
    expect(destroy).toHaveBeenCalledOnce()
  })

  describe('outline', () => {
    const NOTE: FakeElement = { id: 'Note', kind: 'Notes', label: 'Remember', x: 400, y: 0, width: 100, height: 60 }
    const LATE: FakeElement = { id: 'Late', kind: 'Events', label: 'Order shipped', x: 300, y: 100, width: 100, height: 60 }
    const EARLY: FakeElement = { id: 'Early', kind: 'Events', x: 0, y: 300, width: 100, height: 60 }
    const HIGH: FakeElement = { id: 'High', kind: 'Events', label: 'Order placed', x: 0, y: 100, width: 100, height: 60 }
    const FLOW: FakeElement = { id: 'Flow', kind: 'Events', waypoints: [] }
    const DRAWING: FakeElement = { id: 'Drawing', x: 0, y: 0, width: 10, height: 10 }
    const SHAPES = [NOTE, LATE, EARLY, HIGH, FLOW, DRAWING, { id: 'Late_label', labelTarget: LATE, kind: 'Events', x: 300, y: 170, width: 80, height: 20 }]

    it('lists the shapes with a group, left to right, then top to bottom, named or by id', () => {
      const { session } = openSession({}, undefined, SHAPES)

      expect(session.outline()).toEqual([
        { id: 'High', label: 'Order placed', group: 'Events' },
        { id: 'Early', label: 'Early', group: 'Events' },
        { id: 'Late', label: 'Order shipped', group: 'Events' },
        { id: 'Note', label: 'Remember', group: 'Notes' },
      ])
    })

    it('puts the groups in the notation\'s order and reads top first where the notation says so', () => {
      const { session } = openSession({ groupOrder: ['Notes', 'Events'], readsTopFirst: true }, undefined, SHAPES)

      expect(session.outline().map(entry => entry.id)).toEqual(['Note', 'High', 'Late', 'Early'])
    })

    it('selects a revealed element and centres it in the canvas right of the islands, at 100 % when shown small', () => {
      vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
      const { session, diagram } = openSession({}, undefined, SHAPES)
      const { canvas } = diagram.services
      canvas.viewbox.mockReturnValue({ x: 0, y: 0, scale: 0.5, outer: { width: 1000, height: 600 }, inner: { x: 0, y: 0, width: 500, height: 400 } })
      session.setLeftInset(200)

      session.reveal('Late')

      expect(session.currentId()).toBe('Late')
      // The element's centre (350, 130) lands in the middle of the free 800 px right of the inset: x 600, y 300.
      expect(canvas.viewbox).toHaveBeenLastCalledWith(expect.objectContaining({ x: -250, y: -170, width: 1000, height: 600 }))
      vi.unstubAllGlobals()
    })

    it('opens the plane of an element inside a collapsed sub-process', () => {
      vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
      const plane: FakeElement = { id: 'SubProcess_plane' }
      const { session, diagram } = openSession({}, undefined, [{ id: 'Inner', kind: 'Tasks', x: 0, y: 0, width: 100, height: 80, plane }])

      session.reveal('Inner')

      expect(diagram.services.canvas.setRootElement).toHaveBeenCalledWith(plane)
      vi.unstubAllGlobals()
    })

    it('rings the hovered element and moves the ring along', () => {
      const { session, diagram } = openSession({}, undefined, SHAPES)
      const ring = (id: string) => diagram.graphics(id).querySelector('.workspace-hint-ring')

      session.hint('Late')
      expect(ring('Late')!.getAttribute('width')).toBe('112')
      session.hint('Note')
      expect(ring('Late')).toBeNull()
      expect(ring('Note')).not.toBeNull()
      session.hint(null)
      expect(ring('Note')).toBeNull()
    })
  })
})
