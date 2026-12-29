// @vitest-environment node
import { SlideInspection } from '../../../tools/render-check/SlideInspection.mjs'

describe('SlideInspection.diagramFailures', () => {
  const slide = {
    number: 3,
    diagrams: [{ component: 'Bpmn', source: '/a.bpmn' }, { component: 'DmnDrd', source: '/b.dmn' }],
  }
  const drawn = { drawn: true, error: null }

  it('accepts a slide with every diagram drawn', () => {
    expect(SlideInspection.diagramFailures(slide, [drawn, drawn])).toEqual([])
  })

  it('names the diagram that draws nothing', () => {
    expect(SlideInspection.diagramFailures(slide, [drawn, { drawn: false, error: null }]))
      .toEqual([{ slide: 3, source: '<DmnDrd> /b.dmn', reason: 'nothing drawn' }])
  })

  it('reports the error a component shows, even next to a drawn diagram', () => {
    expect(SlideInspection.diagramFailures(slide, [{ drawn: true, error: 'No group "x"' }, drawn]))
      .toEqual([{ slide: 3, source: '<Bpmn> /a.bpmn', reason: 'No group "x"' }])
  })

  it('reports a diagram that is missing from the slide', () => {
    expect(SlideInspection.diagramFailures(slide, [drawn]))
      .toEqual([{ slide: 3, source: '<Bpmn> /a.bpmn, <DmnDrd> /b.dmn', reason: '1 of 2 expected diagrams on the slide' }])
  })

  it('reports a slide that did not open', () => {
    expect(SlideInspection.diagramFailures(slide, null)).toMatchObject([{ slide: 3, reason: 'the slide did not open' }])
  })
})
