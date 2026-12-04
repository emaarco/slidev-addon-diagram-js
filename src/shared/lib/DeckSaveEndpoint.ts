import { DECK_SAVE_ROUTE, type DeckFileStatus, type DeckSaveRequest, type DeckSaveResponse } from './deckSave'
import { resolveWithinBase } from './utils/resolveWithinBase'

export type DeckWriteResult =
  | { readonly kind: 'saved'; readonly hash: string }
  | { readonly kind: 'conflict'; readonly changedAt: number | null }
  | { readonly kind: 'failed'; readonly reason: string }
  | { readonly kind: 'unreachable' }

const NOT_WRITABLE: DeckFileStatus = { writable: false, exists: false }

/** The browser side of the dev-server endpoint (`src/shared/server/`): asks whether the deck can be written, writes. */
export class DeckSaveEndpoint {
  private readonly url = resolveWithinBase(`/${DECK_SAVE_ROUTE}`)

  // Not writable in a built deck (no endpoint: a 404, or a static host's index page), from another machine and in an
  // insecure context, where the browser cannot hash the file it read. With `path` (a slide path) it also tells whether
  // that file exists.
  async status(path?: string): Promise<DeckFileStatus> {
    if (!globalThis.crypto?.subtle) return NOT_WRITABLE
    try {
      const response = await fetch(path ? `${this.url}?path=${encodeURIComponent(path)}` : this.url, { cache: 'no-store' })
      if (!response.ok || !response.headers?.get('content-type')?.includes('application/json')) return NOT_WRITABLE
      const status = await response.json() as Partial<DeckFileStatus>
      return { writable: status.writable === true, exists: status.exists === true }
    } catch {
      return NOT_WRITABLE
    }
  }

  async write(request: DeckSaveRequest): Promise<DeckWriteResult> {
    let response: Response
    try {
      response = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) })
    } catch {
      return { kind: 'unreachable' }
    }
    const body = await response.json().catch(() => ({})) as DeckSaveResponse
    if (response.ok && body.hash) return { kind: 'saved', hash: body.hash }
    if (response.status === 409) return { kind: 'conflict', changedAt: body.changedAt ?? null }
    if (response.status === 404) return { kind: 'unreachable' }
    return { kind: 'failed', reason: body.message ?? `the dev server answered ${response.status}` }
  }
}
