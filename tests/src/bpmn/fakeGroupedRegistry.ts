// An element registry of a small order process in one pool with three groups: Order and Shipping one above the other on
// the left, Payment on the right.
function group(id: string, caption: string, bounds: { x: number; y: number; width: number; height: number }) {
  const label = { id: `${id}_label`, type: 'label', x: bounds.x + 10, y: bounds.y + 10, width: 60, height: 20 }
  return { id, type: 'bpmn:Group', ...bounds, businessObject: { categoryValueRef: { value: caption } }, label }
}

const GROUP_PAYMENT = group('Group_Payment', 'Payment', { x: 500, y: 50, width: 300, height: 200 })
const GROUP_SHIPPING = group('Group_Shipping', 'Shipping', { x: 100, y: 300, width: 300, height: 150 })
const GROUP_ORDER = group('Group_Order', 'Order', { x: 100, y: 50, width: 300, height: 200 })

const EVENT_START = { id: 'Event_Start', type: 'bpmn:StartEvent', x: 110, y: 212, width: 36, height: 36 }
const EVENT_END = { id: 'Event_End', type: 'bpmn:EndEvent', x: 700, y: 122, width: 36, height: 36 }

const ELEMENTS = [
  { id: 'Process_1' },
  { id: 'Participant_Shop', type: 'bpmn:Participant', x: 50, y: 20, width: 800, height: 450 },
  GROUP_PAYMENT, GROUP_PAYMENT.label,
  GROUP_SHIPPING, GROUP_SHIPPING.label,
  GROUP_ORDER, GROUP_ORDER.label,
  { id: 'Task_Check', type: 'bpmn:Task', x: 150, y: 100, width: 100, height: 80 },
  { id: 'Task_Pay', type: 'bpmn:Task', x: 550, y: 100, width: 100, height: 80 },
  { id: 'Task_Ship', type: 'bpmn:Task', x: 150, y: 330, width: 100, height: 80 },
  EVENT_END,
  { id: 'Event_End_label', type: 'label', x: 690, y: 165, width: 56, height: 14, labelTarget: EVENT_END },
  // The start event lies in group Order, its label just below it.
  EVENT_START,
  { id: 'Event_Start_label', type: 'label', x: 100, y: 255, width: 56, height: 14, labelTarget: EVENT_START },
  { id: 'Flow_Check_Pay', type: 'bpmn:SequenceFlow', waypoints: [{ x: 250, y: 140 }, { x: 550, y: 140 }] },
  { id: 'Flow_Pay_End', type: 'bpmn:SequenceFlow', waypoints: [{ x: 650, y: 140 }, { x: 700, y: 140 }] },
]

export function fakeGroupedRegistry() {
  return { getAll: () => ELEMENTS }
}
