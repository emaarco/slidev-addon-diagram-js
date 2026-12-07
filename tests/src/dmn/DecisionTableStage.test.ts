import { afterEach, describe, expect, it } from 'vitest'
import { DecisionTableStage } from '../../../src/dmn/DecisionTableStage'

// jsdom lays nothing out: the room is the table's container's client box; the head row (30px) and the table scale with
// the zoom (the font), and `borders` px of the table do not.
function stage(room: { width: number, height: number }, natural: { width: number, height: number }, borders = 0) {
  const root = document.createElement('div')
  root.innerHTML = '<div class="tjs-container"><div class="decision-table-properties"></div><div class="tjs-table-container"><table class="tjs-table"></table></div></div>'
  const container = root.querySelector<HTMLElement>('.tjs-container')!
  Object.defineProperty(container, 'clientWidth', { value: room.width })
  Object.defineProperty(container, 'clientHeight', { value: room.height })
  const zoom = () => Number(root.style.getPropertyValue('--dmn-table-zoom') || 1)
  const head = root.querySelector<HTMLElement>('.decision-table-properties')!
  const table = root.querySelector<HTMLElement>('.tjs-table')!
  Object.defineProperty(head, 'offsetHeight', { get: () => 30 * zoom() })
  Object.defineProperty(table, 'offsetWidth', { get: () => (natural.width - borders) * zoom() + borders })
  Object.defineProperty(table, 'offsetHeight', { get: () => (natural.height - 30) * zoom() })
  head.getBoundingClientRect = () => new DOMRect(0, 0, room.width, head.offsetHeight)
  return { root, stage: new DecisionTableStage(root), zoom }
}

describe('DecisionTableStage', () => {
  afterEach(() => document.body.replaceChildren())

  it('fits the whole table into its room, by the side that runs out first, a pixel short in height', () => {
    const { stage: tableStage, zoom } = stage({ width: 800, height: 301 }, { width: 400, height: 200 })

    tableStage.fit({ min: 0.6, max: 2 })

    expect(zoom()).toBe(1.5)
    expect(tableStage.currentZoom()).toBe(1.5)
  })

  it('never grows a small table past the cap, and lets a large one scroll below the floor', () => {
    const small = stage({ width: 800, height: 600 }, { width: 200, height: 100 })
    small.stage.fit({ min: 0.6, max: 1.3 })
    expect(small.zoom()).toBe(1.3)

    const large = stage({ width: 200, height: 100 }, { width: 800, height: 600 })
    large.stage.fit({ min: 0.6, max: 1.3 })
    expect(large.zoom()).toBe(0.6)
  })

  it('zooms by a CSS variable on its root and measures the table at its natural width only while it fits', () => {
    const { root, stage: tableStage } = stage({ width: 800, height: 300 }, { width: 400, height: 200 })

    tableStage.fit({ min: 0.6, max: 2 })
    tableStage.zoomTo(0.8)

    expect(root.style.getPropertyValue('--dmn-table-zoom')).toBe('0.8')
    expect(root.style.getPropertyValue('--dmn-table-width')).toBe('')
  })

  it('takes in the borders, which do not shrink with the font', () => {
    const { stage: tableStage } = stage({ width: 200, height: 600 }, { width: 400, height: 100 }, 40)

    tableStage.fit({ min: 0.1, max: 3 })

    // 0.5× leaves the table 180 + 40 px wide; one correction step brings it into the 200px.
    expect(tableStage.currentZoom()).toBeLessThan(0.5)
    expect(tableStage.currentZoom() * 360 + 40).toBeLessThanOrEqual(200.5)
  })

  it('fits the table with its margins and the scroller\'s border and padding above the room\'s bottom', () => {
    const { root, stage: tableStage, zoom } = stage({ width: 800, height: 301 }, { width: 400, height: 200 })
    // jsdom computes the styles of attached elements only. A deck's table margin and dmn-js' scroller border are px
    // that do not scale with the font.
    document.body.append(root)
    root.querySelector<HTMLElement>('.tjs-table')!.style.margin = '8px 0 20px'
    root.querySelector<HTMLElement>('.tjs-table-container')!.style.cssText = 'border-bottom: 1px solid; padding: 1px 0'

    tableStage.fit({ min: 0.6, max: 2 })

    // 200px scale with the zoom, 31px do not: (300 - 31) / 200.
    expect(zoom()).toBeCloseTo(1.345)
    expect(zoom() * 200 + 31).toBeLessThanOrEqual(300)
  })

  it('fits the table with its side margins and the scroller\'s side borders into the room\'s width', () => {
    const { root, stage: tableStage, zoom } = stage({ width: 440, height: 600 }, { width: 400, height: 100 })
    document.body.append(root)
    root.querySelector<HTMLElement>('.tjs-table')!.style.margin = '0 9px'
    root.querySelector<HTMLElement>('.tjs-table-container')!.style.cssText = 'border-left: 1px solid; border-right: 1px solid'

    tableStage.fit({ min: 0.1, max: 2 })

    // (440 - 20) / 400.
    expect(zoom()).toBeCloseTo(1.05)
  })

  it('marks a table whose rules carry no annotation, until one has', () => {
    const { root, stage: tableStage } = stage({ width: 800, height: 300 }, { width: 400, height: 200 })

    tableStage.markAnnotations([{}, { description: '  ' }])
    expect(root.classList).toContain('decision-table-without-annotations')

    tableStage.markAnnotations([{}, { description: 'Only on weekends' }])
    expect(root.classList).not.toContain('decision-table-without-annotations')
  })

  it('names the head row once dmn-js has drawn it', () => {
    const { stage: tableStage } = stage({ width: 800, height: 300 }, { width: 400, height: 200 })

    expect(tableStage.headRow()).toEqual(new DOMRect(0, 0, 800, 30))
  })
})
