import { RenderReport } from '../../../tools/render-check/RenderReport.mjs'

const slides = [
  { number: 1, diagrams: [] },
  { number: 2, diagrams: [{ component: 'Bpmn', source: '/a.bpmn' }] },
]

describe('RenderReport', () => {
  it('says what it checked when everything is drawn', () => {
    const report = new RenderReport(slides, [])

    expect(report.hasFailures).toBe(false)
    expect(String(report)).toBe('Render check: 2 slides with 1 diagrams, all drawn without errors.')
  })

  it('lists every failure in slide order', () => {
    const report = new RenderReport(slides, [
      { slide: 2, source: '<Bpmn> /a.bpmn', reason: 'nothing drawn' },
      { slide: 1, source: '', reason: 'console error: x' },
    ])

    expect(report.hasFailures).toBe(true)
    expect(String(report)).toBe([
      'Render check: 2 failures in 2 slides with 1 diagrams:',
      '  slide 1 · no diagram · console error: x',
      '  slide 2 · <Bpmn> /a.bpmn · nothing drawn',
    ].join('\n'))
  })
})
