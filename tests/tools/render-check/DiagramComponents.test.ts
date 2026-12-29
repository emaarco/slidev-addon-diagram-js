import { resolve } from 'node:path'
import { DiagramComponents } from '../../../tools/render-check/DiagramComponents.mjs'

const components = new DiagramComponents(['Bpmn', 'BpmnModeler', 'WardleyMapExplore'])

describe('DiagramComponents', () => {
  it('lists the diagrams of a slide with their file, in document order', () => {
    const slide = '<div>\n  <BpmnModeler bpmnFilePath="/b.bpmn" save />\n  <Bpmn height="1px" bpmnFilePath="/a.bpmn"></Bpmn>\n</div>'

    expect(components.usedIn(slide)).toEqual([
      { component: 'BpmnModeler', source: '/b.bpmn' },
      { component: 'Bpmn', source: '/a.bpmn' },
    ])
  })

  it('reads a tag over several lines with > in an attribute', () => {
    const slide = '<WardleyMapExplore :steps="[\n  { from: \'A > B\' },\n]"\n  wardleyMapFilePath="/tea.owm" />'

    expect(components.usedIn(slide)).toEqual([{ component: 'WardleyMapExplore', source: '/tea.owm' }])
  })

  it('names the diagram file, not its scenarios', () => {
    const slide = '<Bpmn scenariosFilePath="/a.scenarios.json" bpmnFilePath="/a.bpmn" />'

    expect(components.usedIn(slide)).toEqual([{ component: 'Bpmn', source: '/a.bpmn' }])
  })

  it('keeps a diagram without a file', () => {
    expect(components.usedIn('<BpmnModeler save />')).toEqual([{ component: 'BpmnModeler', source: 'no file' }])
  })

  it('ignores components in code, comments and other tags', () => {
    const slide = '[`<Bpmn>`](docs)\n<!-- <Bpmn /> -->\n```html\n<Bpmn />\n```\n<BpmnOther />'

    expect(components.usedIn(slide)).toEqual([])
  })

  it('knows every public component of the addon', () => {
    const addon = DiagramComponents.ofAddon(resolve(import.meta.dirname, '../../..'))

    expect(addon.usedIn('<Bpmn /><DmnTable /><EventStorming />')).toHaveLength(3)
  })
})
