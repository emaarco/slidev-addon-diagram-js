interface BpmnBusinessObject {
  $instanceOf?(type: string): boolean
}

// The outline's groups, the first type that matches wins: a sub-process is an activity too.
const OUTLINE_GROUPS: readonly [type: string, group: string][] = [
  ['bpmn:Group', 'Groups'],
  ['bpmn:Participant', 'Pools'],
  ['bpmn:Lane', 'Lanes'],
  ['bpmn:Event', 'Events'],
  ['bpmn:SubProcess', 'Sub-processes'],
  ['bpmn:Activity', 'Tasks'],
  ['bpmn:Gateway', 'Gateways'],
]

// The outline's groups in their order.
export const BPMN_OUTLINE_GROUP_ORDER = OUTLINE_GROUPS.map(([, group]) => group)

// A BPMN element's group in the workspace outline; null for what the outline leaves out (data objects, annotations).
export function bpmnOutlineGroup(element: { businessObject?: BpmnBusinessObject }): string | null {
  const businessObject = element.businessObject
  if (!businessObject?.$instanceOf) return null
  return OUTLINE_GROUPS.find(([type]) => businessObject.$instanceOf!(type))?.[1] ?? null
}
