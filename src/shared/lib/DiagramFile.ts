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
 * The file behind a modeler tile: its name, where Save writes, whether the tile or its open workspace holds edits that
 * are not in it, and the writes themselves. In `slidev dev` it writes the tile's own file through the dev server; Save as
 * into the deck or a file picked with Save as replaces it as the target for the session, a picked one also in a built
 * deck.
 */
export class DiagramFile {
  readonly hasUnsavedEdits = ref(false)
  readonly saving = ref(false)
  // The dev server writes public/ for this browser; false in a built deck and on other machines.
  private readonly deckWritable = ref(false)
  private readonly picked = shallowRef<PickedFile | null>(null)
  private readonly endpoint = new DeckSaveEndpoint()
  // The file prop as the slide writes it (`/diagrams/x.bpmn`); Save as into the deck replaces it for the session.
  private readonly deckPath = ref<string | null>(null)
  // A tile without a file prop: Save asks where to write it.
  readonly isNew: boolean
  private baseHash: Promise<string> | null = null
  // The text the tile started from or last wrote.
  private savedSource: string | null = null
  // The text the edits have led to so far: unsaved while it differs from the saved one.
  private editedSource: string | null = null

  // The file prop as the slide sets it, or null for a new diagram; Save as does not change the slide.
  readonly slidePath: string | null

  constructor(filePath: string | undefined, private readonly extension: string) {
    this.slidePath = filePath || null
    this.deckPath.value = this.slidePath
    this.isNew = !filePath
  }

  // The dev server writes public/ for this browser: Save as offers the deck.
  readonly canWriteDeck = computed(() => this.deckWritable.value)

  // The tab's name: a picked file, the tile's file, or `New diagram.<ext>`.
  readonly name = computed(() => this.picked.value?.name ?? this.deckPath.value?.split('/').pop() ?? `New diagram.${this.extension}`)

  readonly target = computed<SaveTarget | null>(() => {
    if (this.picked.value) return { kind: 'picked', label: this.picked.value.name }
    if (this.deckWritable.value && this.deckPath.value) return { kind: 'deck', label: DiagramFile.deckLabel(this.deckPath.value) }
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

  // Whether `path` (inside public/, e.g. `diagrams/x.bpmn`) names a file that exists: Save as warns before replacing it.
  async existsInDeck(path: string): Promise<boolean> {
    return (await this.endpoint.status(`/${path}`)).exists
  }

  // The text the tile first rendered: its file's text (the base of the conflict check), or the blank diagram.
  loaded(source: string): void {
    if (this.savedSource !== null) return
    this.savedSource = source
    this.baseHash = this.deckPath.value && globalThis.crypto?.subtle ? sha256Hex(source) : null
  }

  // An edit in the open workspace, `source` the text it led to: an edit undone back to the file leaves nothing unsaved.
  edited(source: string): void {
    this.editedSource = source
    this.refreshUnsaved()
  }

  // Done: the tile shows `tileSource`; it is unsaved unless it is what was saved last.
  closed(tileSource: string): void {
    this.edited(tileSource)
  }

  // The name Save as suggests: a copy of the file, or `new-diagram.<ext>` for a new diagram.
  suggestedName(): string {
    const name = this.picked.value?.name ?? this.deckPath.value?.split('/').pop()
    if (!name) return `new-diagram.${this.extension}`
    return `${name.replace(/\.[^.]+$/, '')}-copy.${this.extension}`
  }

  // Save as into the deck suggests the copy next to the file, inside public/ (`diagrams/x-copy.bpmn`).
  suggestedDeckPath(): string {
    const folder = this.deckPath.value?.replace(/^\/+/, '').replace(/[^/]*$/, '') ?? ''
    return `${folder}${this.suggestedName()}`
  }

  // Save to the target; a conflict is reported, not overwritten. Without a target the caller opens Save as.
  async save(source: string): Promise<SaveOutcome> {
    if (this.target.value?.kind === 'picked') return this.writePicked(source)
    return this.writeDeck(this.deckPath.value, source, false)
  }

  // Overwrite after a conflict: the user chose their version over the one on disk.
  overwrite(source: string): Promise<SaveOutcome> {
    return this.writeDeck(this.deckPath.value, source, true)
  }

  // Save as into the deck (`path` inside public/): the new file becomes the tile's file for the session. The dialog has
  // warned when it exists, so it is replaced. A failed write keeps the old file.
  async saveToDeck(path: string, source: string): Promise<SaveOutcome> {
    const slidePath = `/${path.replace(/^\/+/, '')}`
    const outcome = await this.writeDeck(slidePath, source, true)
    if (outcome.kind === 'saved') {
      this.deckPath.value = slidePath
      this.picked.value = null
    }
    return outcome
  }

  // Save as with the browser's picker: the picked file becomes the target for the session.
  async saveToPickedFile(sourceOf: () => Promise<string>, suggestedName = this.suggestedName()): Promise<SaveOutcome> {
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
  download(source: string, name = this.suggestedName()): string {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([source], { type: 'text/plain' }))
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    return name
  }

  private async writeDeck(path: string | null, source: string, force: boolean): Promise<SaveOutcome> {
    if (this.saving.value || !path) return { kind: 'cancelled' }
    const label = DiagramFile.deckLabel(path)
    const isOwnFile = path === this.deckPath.value
    this.saving.value = true
    let result: DeckWriteResult
    try {
      const baseHash = isOwnFile ? await this.baseHash : null
      result = await this.endpoint.write({ path, source, baseHash, force })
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

  // An edit made while the write ran leads elsewhere and stays unsaved.
  private markSaved(source: string): void {
    this.savedSource = source
    this.refreshUnsaved()
  }

  private refreshUnsaved(): void {
    this.hasUnsavedEdits.value = this.editedSource !== null && this.editedSource !== this.savedSource
  }
}
