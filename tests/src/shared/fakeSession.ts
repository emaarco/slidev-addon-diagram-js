import { vi } from 'vitest'
import type { ModelerSession } from '../../../src/shared/lib/notation'

export type FakeSession = { [K in keyof Required<ModelerSession>]: ReturnType<typeof vi.fn> }

/** A ModelerSession that changed nothing, at 100 %, with no location of its own. */
export function fakeSession(source = 'title Order Checkout'): FakeSession {
  return {
    exportChanges: vi.fn().mockResolvedValue(null),
    exportSource: vi.fn().mockResolvedValue(source),
    exportSvg: vi.fn().mockResolvedValue('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    outline: vi.fn(() => []),
    reveal: vi.fn(),
    hint: vi.fn(),
    location: vi.fn(() => []),
    currentId: vi.fn(() => null),
    onChange: vi.fn(),
    setLeftInset: vi.fn(),
    zoom: vi.fn(() => 1),
    zoomTo: vi.fn(),
    fit: vi.fn(),
    resized: vi.fn(),
    destroy: vi.fn(),
  }
}
