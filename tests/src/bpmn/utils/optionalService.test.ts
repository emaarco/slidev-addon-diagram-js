import { describe, expect, it } from 'vitest'
import { optionalService } from '../../../../src/bpmn/utils/optionalService'

describe('optionalService', () => {
  it('returns a mounted service and null for one the injector has no provider for', () => {
    const keyboard = {}
    const service = (name: string) => {
      if (name === 'keyboard') return keyboard
      throw new Error(`No provider for "${name}"!`)
    }

    expect(optionalService(service, 'keyboard')).toBe(keyboard)
    expect(optionalService(service, 'dataSimulationPanel')).toBeNull()
    expect(optionalService(() => undefined, 'keyboard')).toBeNull()
  })
})
