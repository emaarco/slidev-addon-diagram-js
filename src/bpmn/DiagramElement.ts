/** The parts of a diagram-js element of a BPMN diagram that a walk through its groups reads. */
export interface DiagramElement {
  readonly id: string
  readonly type?: string
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
  readonly waypoints?: readonly { x: number, y: number }[]
  readonly label?: DiagramElement
  readonly labelTarget?: DiagramElement
  readonly businessObject?: { categoryValueRef?: { value?: string } }
}
