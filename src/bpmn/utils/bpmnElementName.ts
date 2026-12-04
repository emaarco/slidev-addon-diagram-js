// A BPMN element's name for the workspace's location field and outline: a group's caption, else its name; empty when it
// has none (the id stands in).
export function bpmnElementName(element: { businessObject?: { name?: unknown, categoryValueRef?: { value?: unknown } } }): string {
  const name = element.businessObject?.categoryValueRef?.value ?? element.businessObject?.name
  return typeof name === 'string' ? name : ''
}
