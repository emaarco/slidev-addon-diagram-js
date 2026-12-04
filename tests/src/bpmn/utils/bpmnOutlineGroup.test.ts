import { describe, expect, it } from 'vitest'
import { BPMN_OUTLINE_GROUP_ORDER, bpmnOutlineGroup } from '../../../../src/bpmn/utils/bpmnOutlineGroup'

// A business object that is an instance of `types` (bpmn-js answers for every super type too).
function element(...types: string[]) {
  return { businessObject: { $instanceOf: (type: string) => types.includes(type) } }
}

describe('bpmnOutlineGroup', () => {
  it('groups a BPMN element by its kind, a sub-process before the tasks', () => {
    expect(bpmnOutlineGroup(element('bpmn:Group'))).toBe('Groups')
    expect(bpmnOutlineGroup(element('bpmn:Lane'))).toBe('Lanes')
    expect(bpmnOutlineGroup(element('bpmn:StartEvent', 'bpmn:Event'))).toBe('Events')
    expect(bpmnOutlineGroup(element('bpmn:SubProcess', 'bpmn:Activity'))).toBe('Sub-processes')
    expect(bpmnOutlineGroup(element('bpmn:UserTask', 'bpmn:Activity'))).toBe('Tasks')
    expect(bpmnOutlineGroup(element('bpmn:ExclusiveGateway', 'bpmn:Gateway'))).toBe('Gateways')
  })

  it('leaves out data objects, annotations and shapes without a business object', () => {
    expect(bpmnOutlineGroup(element('bpmn:TextAnnotation'))).toBeNull()
    expect(bpmnOutlineGroup({})).toBeNull()
  })

  it('orders the groups', () => {
    expect(BPMN_OUTLINE_GROUP_ORDER).toEqual(['Groups', 'Pools', 'Lanes', 'Events', 'Sub-processes', 'Tasks', 'Gateways'])
  })
})
