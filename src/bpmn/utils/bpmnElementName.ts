// A BPMN element's name for the workspace's location field; empty when it has none (the id stands in).
export function bpmnElementName(element: { businessObject?: { name?: unknown } }): string {
  const name = element.businessObject?.name
  return typeof name === 'string' ? name : ''
}
