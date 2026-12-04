// The contract of the dev-server endpoint that writes a diagram into the deck's public/ folder.
// The modeler calls it from the browser, `src/shared/server/` answers it in `slidev dev`. A built deck has no endpoint.

// Relative to the deck's base URL.
export const DECK_SAVE_ROUTE = '__diagram-js/save'

// POST: write `source` to `path`, the file prop as the slide writes it (`/diagrams/x.bpmn`).
export interface DeckSaveRequest {
  readonly path: string
  readonly source: string
  // SHA-256 (hex) of the text the tile read; null for a new file.
  readonly baseHash: string | null
  // Skips the conflict check: Overwrite after a conflict.
  readonly force: boolean
}

// 200 { hash } · 409 { hash, changedAt } · 400/403/413/500 { message }.
export interface DeckSaveResponse {
  readonly hash?: string
  // When the file on disk changed (ms since the epoch), for the conflict dialog.
  readonly changedAt?: number
  readonly message?: string
}

// GET: whether this browser may write.
export interface DeckFileStatus {
  readonly writable: boolean
}
