import { describe, expect, it } from 'vitest'

import { shrinkWrapWidth } from '../../../../../src/shared/lib/utils/shrinkWrapWidth'

type Size = { width: number, height: number }

function withRect(element: Element, { width, height }: Size): void {
  element.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height, toJSON: () => ({}) })
}

// A preview `layoutWidth` layout px wide, drawn on screen at `box` (the slide's transform scales it).
function preview(box: Size, layoutWidth: number, inner: string): HTMLElement {
  const element = document.createElement('div')
  element.innerHTML = inner
  Object.defineProperty(element, 'offsetWidth', { value: layoutWidth })
  withRect(element, box)
  return element
}

const LIVE_PREVIEW = '<div class="djs-container"><svg><g class="viewport"></g></svg></div>'

describe('shrinkWrapWidth', () => {
  it('shrinks a live preview to the drawn diagram, with the margin above and below on each side', () => {
    const live = preview({ width: 1000, height: 400 }, 1000, LIVE_PREVIEW)
    withRect(live.querySelector('.viewport')!, { width: 500, height: 360 })

    // 20px above and below: 500 + 2 × 20, plus one px against rounding.
    expect(shrinkWrapWidth(live)).toBe(541)
  })

  it('answers in layout px when the slide is scaled', () => {
    const live = preview({ width: 1500, height: 600 }, 1000, LIVE_PREVIEW)
    withRect(live.querySelector('.viewport')!, { width: 750, height: 540 })

    expect(shrinkWrapWidth(live)).toBe(541)
  })

  it('counts the room a data pill takes below the diagram as no margin', () => {
    const live = preview({ width: 1500, height: 600 }, 1000, LIVE_PREVIEW)
    withRect(live.querySelector('.viewport')!, { width: 750, height: 480 })

    // 40 layout px (60 screen px) for the pill: 30 screen px above and below the diagram, 750 + 2 × 30 = 810 screen px.
    expect(shrinkWrapWidth(live, 40)).toBe(541)
  })

  it('measures a static SVG by its viewBox, letterboxed in its box', () => {
    const svgPreview = preview({ width: 1000, height: 400 }, 1000, '<div class="static-diagram-inner"><svg viewBox="0 0 200 100"></svg></div>')
    withRect(svgPreview.querySelector('svg')!, { width: 1000, height: 300 })

    // Drawn 600 × 300 inside the 1000 × 300 box, 50px above and below.
    expect(shrinkWrapWidth(svgPreview)).toBe(701)
  })

  it('keeps the drawn diagram clear of the bpmn.io watermark in the corner', () => {
    const live = preview({ width: 1000, height: 400 }, 1000, `${LIVE_PREVIEW}<a class="bjs-powered-by"></a>`)
    withRect(live.querySelector('.viewport')!, { width: 500, height: 360 })
    const watermark = live.querySelector('.bjs-powered-by')!
    watermark.getBoundingClientRect = () => ({ x: 950, y: 370, top: 370, left: 950, right: 985, bottom: 385, width: 35, height: 15, toJSON: () => ({}) })

    // 50px from the watermark's left edge to the preview's right edge, more than the 20px above and below.
    expect(shrinkWrapWidth(live)).toBe(601)
  })

  it('ignores a watermark below the drawn diagram, beside a data pill', () => {
    const live = preview({ width: 1000, height: 400 }, 1000, `${LIVE_PREVIEW}<a class="bjs-powered-by"></a>`)
    withRect(live.querySelector('.viewport')!, { width: 500, height: 320 })
    const watermark = live.querySelector('.bjs-powered-by')!
    watermark.getBoundingClientRect = () => ({ x: 950, y: 370, top: 370, left: 950, right: 985, bottom: 385, width: 35, height: 15, toJSON: () => ({}) })

    // The pill takes the bottom 40px: the diagram ends at 360, above the watermark; 20px above and below it.
    expect(shrinkWrapWidth(live, 40)).toBe(541)
  })

  it('keeps the drawn diagram clear of a DRD\'s definitions box in the top-left corner', () => {
    const live = preview({ width: 1000, height: 400 }, 1000, `${LIVE_PREVIEW}<div class="dmn-definitions"></div>`)
    withRect(live.querySelector('.viewport')!, { width: 500, height: 360 })
    const definitions = live.querySelector('.dmn-definitions')!
    definitions.getBoundingClientRect = () => ({ x: 20, y: 20, top: 20, left: 20, right: 140, bottom: 70, width: 120, height: 50, toJSON: () => ({}) })

    // 140px from the preview's left edge to the box's right edge, more than the 20px above and below.
    expect(shrinkWrapWidth(live)).toBe(781)
  })

  it('ignores a definitions box that sits above the drawn diagram', () => {
    const live = preview({ width: 1000, height: 400 }, 1000, `${LIVE_PREVIEW}<div class="dmn-definitions"></div>`)
    withRect(live.querySelector('.viewport')!, { width: 400, height: 200 })
    const definitions = live.querySelector('.dmn-definitions')!
    definitions.getBoundingClientRect = () => ({ x: 20, y: 20, top: 20, left: 20, right: 220, bottom: 90, width: 200, height: 70, toJSON: () => ({}) })

    // The diagram starts 100px down, below the box: only the 100px margin above and below counts.
    expect(shrinkWrapWidth(live)).toBe(601)
  })

  it('keeps the width when the diagram already fills it', () => {
    const live = preview({ width: 1000, height: 400 }, 1000, LIVE_PREVIEW)
    withRect(live.querySelector('.viewport')!, { width: 980, height: 200 })

    expect(shrinkWrapWidth(live)).toBeNull()
  })

  it('answers nothing before the preview is laid out or has drawn', () => {
    expect(shrinkWrapWidth(preview({ width: 0, height: 0 }, 0, LIVE_PREVIEW))).toBeNull()
    expect(shrinkWrapWidth(preview({ width: 1000, height: 400 }, 1000, '<p>Loading…</p>'))).toBeNull()
  })
})
