import { describe, expect, it } from 'vitest'
import { normalizeSaveAsPath, staysInPublic } from '../../../../../src/shared/lib/utils/saveAsPath'

describe('saveAsPath', () => {
  it('adds the extension and drops a public/ prefix', () => {
    expect(normalizeSaveAsPath(' public/diagrams/order ', 'bpmn')).toBe('diagrams/order.bpmn')
    expect(normalizeSaveAsPath('order.xml', 'bpmn')).toBe('order.bpmn')
    expect(normalizeSaveAsPath('order.bpmn', 'bpmn')).toBe('order.bpmn')
  })

  it.each(['../x.bpmn', 'a/../../x.bpmn', '/x.bpmn', '\\x.bpmn', 'C:/x.bpmn', ''])('keeps %s out of public/', (path) => {
    expect(staysInPublic(path)).toBe(false)
  })

  it('accepts a folder inside public/', () => {
    expect(staysInPublic('diagrams/..order.bpmn')).toBe(true)
  })
})
