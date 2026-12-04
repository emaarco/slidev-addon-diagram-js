import { describe, expect, it } from 'vitest'
import { SourceDocument } from '../../../../src/shared/lib/SourceDocument'

const BPMN = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions id="Definitions_1">
  <bpmn:process id="Process_1">
    <bpmn:task id="Task_1" name="Ship order">
      <bpmn:incoming>Flow_1</bpmn:incoming>
    </bpmn:task>
    <bpmn:endEvent id="End_1" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diagram_1">
    <bpmndi:BPMNShape id="Task_1_di" bpmnElement="Task_1" />
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`

describe('SourceDocument', () => {
  it('splits the source into numbered lines', () => {
    const document = new SourceDocument(BPMN, 'XML')

    expect(document.lines).toHaveLength(12)
    expect(document.lines[3].number).toBe(4)
  })

  it('highlights tags, namespaces, attributes and values', () => {
    const [, , , task] = new SourceDocument(BPMN, 'XML').lines

    expect(task.tokens.filter(token => token.role !== 'text')).toEqual([
      { text: '<', role: 'punct' },
      { text: 'bpmn:', role: 'ns' },
      { text: 'task', role: 'tag' },
      { text: 'id', role: 'attr' },
      { text: '=', role: 'punct' },
      { text: '"Task_1"', role: 'value' },
      { text: 'name', role: 'attr' },
      { text: '=', role: 'punct' },
      { text: '"Ship order"', role: 'value' },
      { text: '>', role: 'punct' },
    ])
    expect(task.tokens.map(token => token.text).join('')).toBe('    <bpmn:task id="Task_1" name="Ship order">')
  })

  it('knows the lines of each element, not of the shape that draws it', () => {
    const document = new SourceDocument(BPMN, 'XML')

    expect(document.rangeOf('Task_1')).toEqual({ start: 3, end: 5 })
    expect(document.rangeOf('End_1')).toEqual({ start: 6, end: 6 })
    expect(document.rangeOf('Task_1_di')).toBeUndefined()
  })

  it('finds the layout block of the diagram interchange', () => {
    expect(new SourceDocument(BPMN, 'XML').layout).toEqual({ start: 8, end: 10 })
  })

  it('has no layout block without one', () => {
    expect(new SourceDocument('<definitions id="d" />', 'XML').layout).toBeNull()
  })

  it('highlights JSON keys, strings and numbers', () => {
    const [line] = new SourceDocument('{ "name": "Platform", "size": 2 }', 'JSON').lines

    expect(line.tokens.filter(token => token.role === 'attr').map(token => token.text)).toEqual(['"name"', '"size"'])
    expect(line.tokens.filter(token => token.role === 'value').map(token => token.text)).toEqual(['"Platform"'])
    expect(line.tokens.filter(token => token.role === 'number').map(token => token.text)).toEqual(['2'])
  })

  it('highlights the keyword of a DSL line and finds a line by the label it mentions', () => {
    const document = new SourceDocument('title Tea Shop\ncomponent Kettle [0.43, 0.35]', 'OWM')

    expect(document.lines[1].tokens[0]).toEqual({ text: 'component', role: 'keyword' })
    expect(document.lineMentioning('Kettle')).toBe(1)
    expect(document.lineMentioning('Teapot')).toBeUndefined()
  })

  it('finds an element by the id it names in JSON and in a DSL', () => {
    const tt = new SourceDocument('{\n  "nodes": [\n    {\n      "id": "team_checkout",', 'JSON')
    const storm = new SourceDocument('title Checkout\naggregate Order [420, 290] (id agg_order)', 'Storm')

    expect(tt.rangeOf('team_checkout')).toEqual({ start: 3, end: 3 })
    expect(storm.rangeOf('agg_order')).toEqual({ start: 1, end: 1 })
    expect(storm.rangeOf('agg_other')).toBeUndefined()
  })
})
