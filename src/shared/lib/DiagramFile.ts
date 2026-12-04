import { computed, ref, shallowRef } from 'vue'
import { DeckSaveEndpoint, type DeckWriteResult } from './DeckSaveEndpoint'
import { sha256Hex } from './utils/sha256Hex'

// A file picked with the browser's save picker (File System Access API, Chromium).
interface PickedFile {
  readonly name: string
  createWritable(): Promise<{ write(text: string): Promise<void>; close(): Promise<void> }>
}

type SavePicker = (options: { suggestedName: string }) => Promise<PickedFile>

// Where Save writes without asking: a file picked with Save as, else the tile's file in the deck (`slidev dev`).
export interface SaveTarget {
  readonly kind: 'deck' | 'picked'
  readonly label: string
}

export type SaveOutcome =
  | { readonly kind: 'saved'; readonly label: string }
  | { readonly kind: 'conflict'; readonly label: string; readonly changedAt: number | null }
  | { readonly kind: 'failed'; readonly label: string; readonly reason: string }
  | { readonly kind: 'unreachable' }
  | { readonly kind: 'cancelled' }

/**
 * The file behind a modeler tile: where Save writes, whether the tile holds edits that are not in it, and the writes
 * themselves. In `slidev dev` it writes the tile's own file through the dev server; a file picked with Save as replaces
 * it as the target for the session, also in a built deck.
 */
export class DiagramFile {
  readonly hasUnsavedEdits = ref(false)
  readonly saving = ref(false)
  // The dev server writes public/ for this browser; false in a built deck and on other machines.
  private readonly deckWritable = ref(false)
  private readonly picked = shallowRef<PickedFile | null>(null)
  private readonly endpoint = new DeckSaveEndpoint()
  private readonly path: string | null
  private baseHash: Promise<string> | null = null
  // The text last read from or written to the file: Close compares the edited source with it.
  private savedSource: string | null = null

  constructor(filePath: string | undefined, private readonly extension: string) {
    this.path = filePath || null
  }

  readonly target = computed<SaveTarget | null>(() => {
    if (this.picked.value) return { kind: 'picked', label: this.picked.value.name }
    if (this.deckWritable.value && this.path) return { kind: 'deck', label: DiagramFile.deckLabel(this.path) }
    return null
  })

  // `public/x.bpmn` for a slide path `/x.bpmn`.
  private static deckLabel(path: string): string {
    return `public/${path.replace(/^\/+/, '')}`
  }

  static canPickFile(): boolean {
    return typeof (globalThis as { showSaveFilePicker?: SavePicker }).showSaveFilePicker === 'function'
  }

  // Asks the dev server once whether this browser may write the deck.
  async detectDeck(): Promise<void> {
    this.deckWritable.value = (await this.endpoint.status()).writable
  }

  // The text the tile fetched from its file: the base of the conflict check.
  loaded(source: string): void {
    if (this.savedSource !== null) return
    this.savedSource = source
    this.baseHash = globalThis.crypto?.subtle ? sha256Hex(source) : null
  }

  // Close: the edited source goes back to the tile; it is unsaved unless it is what was saved last.
  closed(editedSource: string | null): void {
    if (editedSource !== null) this.hasUnsavedEdits.value = editedSource !== this.savedSource
  }

  // The name Save as suggests: a copy of the file, or `new-diagram.<ext>` for a new diagram.
  suggestedName(): string {
    const name = this.picked.value?.name ?? this.path?.split('/').pop()
    if (!name) return `new-diagram.${this.extension}`
    return `${name.replace(/\.[^.]+$/, '')}-copy.${this.extension}`
  }

  // Save to the target; a conflict is reported, not overwritten. Without a target the caller opens Save as.
  async save(source: string): Promise<SaveOutcome> {
    if (this.target.value?.kind === 'picked') return this.writePicked(source)
    return this.writeDeck(source, false)
  }

  // Overwrite after a conflict: the user chose their version over the one on disk.
  overwrite(source: string): Promise<SaveOutcome> {
    return this.writeDeck(source, true)
  }

  // Save as with the browser's picker: the picked file becomes the target for the session.
  async saveToPickedFile(sourceOf: () => Promise<string>): Promise<SaveOutcome> {
    const suggestedName = this.suggestedName()
    let file: PickedFile
    try {
      file = await (globalThis as unknown as { showSaveFilePicker: SavePicker }).showSaveFilePicker({ suggestedName })
    } catch (err) {
      if ((err as Error).name === 'AbortError') return { kind: 'cancelled' }
      return { kind: 'failed', label: suggestedName, reason: (err as Error).message }
    }
    this.picked.value = file
    return this.writePicked(await sourceOf())
  }

  // Save as without a picker: a download is only a copy, the edits stay unsaved. Returns the file's name.
  download(source: string): string {
    const name = this.suggestedName()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([source], { type: 'text/plain' }))
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    return name
  }

  private async writeDeck(source: string, force: boolean): Promise<SaveOutcome> {
    if (this.saving.value || !this.path) return { kind: 'cancelled' }
    const label = DiagramFile.deckLabel(this.path)
    this.saving.value = true
    let result: DeckWriteResult
    try {
      result = await this.endpoint.write({ path: this.path, source, baseHash: await this.baseHash, force })
    } finally {
      this.saving.value = false
    }
    if (result.kind === 'saved') {
      this.baseHash = Promise.resolve(result.hash)
      this.markSaved(source)
      return { kind: 'saved', label }
    }
    if (result.kind === 'conflict') return { kind: 'conflict', label, changedAt: result.changedAt }
    if (result.kind === 'failed') return { kind: 'failed', label, reason: result.reason }
    return result
  }

  private async writePicked(source: string): Promise<SaveOutcome> {
    const file = this.picked.value!
    this.saving.value = true
    try {
      const writable = await file.createWritable()
      await writable.write(source)
      await writable.close()
    } catch (err) {
      return { kind: 'failed', label: file.name, reason: (err as Error).message }
    } finally {
      this.saving.value = false
    }
    this.markSaved(source)
    return { kind: 'saved', label: file.name }
  }

  private markSaved(source: string): void {
    this.savedSource = source
    this.hasUnsavedEdits.value = false
  }
}
