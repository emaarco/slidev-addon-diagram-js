import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import WorkspaceSource from '../../../../../src/shared/ui/workspace/WorkspaceSource.vue'

const BPMN = `<bpmn:definitions id="Definitions_1">
  <bpmn:process id="Process_1">
    <bpmn:task id="Task_1" name="Ship order" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diagram_1">
    <bpmndi:BPMNPlane id="Plane_1" bpmnElement="Process_1">
      <bpmndi:BPMNShape id="Task_1_di" bpmnElement="Task_1" />
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`

function mountSource(props: Partial<{ text: string; format: 'XML' | 'Storm'; focusId: string | null; focusLabel: string | null }> = {}) {
  return mount(WorkspaceSource, { props: { text: BPMN, format: 'XML', focusId: null, focusLabel: null, ...props } })
}

const gutter = (wrapper: ReturnType<typeof mountSource>) => wrapper.findAll('.workspace-source-gutter').map(cell => cell.text())

describe('WorkspaceSource.vue', () => {
  it('numbers the lines and folds the layout until Show layout', async () => {
    const wrapper = mountSource()
    expect(gutter(wrapper)).toEqual(['1', '2', '3', '4', '5', '10'])
    expect(wrapper.find('.workspace-source-fold').text()).toBe('Layout · 5 lines')

    await wrapper.findAll('button').find(button => button.text() === 'Show layout')!.trigger('click')

    expect(gutter(wrapper)).toHaveLength(10)
    expect(wrapper.find('.workspace-source-fold').exists()).toBe(false)
  })

  it('marks the lines of the current element', () => {
    const wrapper = mountSource({ focusId: 'Process_1' })

    expect(wrapper.findAll('.is-selected').map(row => row.find('.workspace-source-gutter').text())).toEqual(['2', '3', '4'])
  })

  it('marks the line that names the element where the source has no ids', () => {
    const wrapper = mountSource({ text: 'title Checkout\nevent Order Placed [620, 300]', format: 'Storm', focusId: 'shape_7', focusLabel: 'Order Placed' })

    expect(wrapper.find('.is-selected .workspace-source-gutter').text()).toBe('2')
  })

  it('asks for a copy', async () => {
    const wrapper = mountSource()

    await wrapper.findAll('button').find(button => button.text() === 'Copy')!.trigger('click')

    expect(wrapper.emitted('copy')).toHaveLength(1)
  })
})
