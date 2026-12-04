import { computed, shallowRef } from 'vue'
import { DiagramFile, type SaveOutcome } from './DiagramFile'
import type { ToastAction, ToastStack } from './ToastStack'

// The file on disk changed since the tile read it: the workspace asks before Overwrite.
export interface SaveConflict {
  readonly label: string
  readonly changedAt: number | null
}

/**
 * Save and Save as in the workspace: writes through the tile's `DiagramFile` and says how it went in a toast. A file that
 * changed on disk becomes a `conflict` the workspace asks about; a failed write offers Save as in its toast. Save as asks
 * where in a dialog (`isAskingWhere`) when the deck can be written, else it goes to this computer.
 */
export class DiagramSaving {
  private readonly openConflict = shallowRef<SaveConflict | null>(null)
  private readonly askingWhere = shallowRef(false)
  readonly conflict = computed(() => this.openConflict.value)
  readonly isAskingWhere = computed(() => this.askingWhere.value)

  constructor(
    readonly file: DiagramFile,
    private readonly toasts: ToastStack,
  ) {}

  // Writes the target without asking; a new diagram, or a built deck without a picked file, goes to Save as.
  save(sourceOf: () => Promise<string>): Promise<void> {
    if (!this.file.target.value) return this.saveAs(sourceOf)
    return this.report(sourceOf, async () => this.file.save(await sourceOf()))
  }

  // Overwrite after a conflict: the presenter chose their version over the one on disk.
  overwrite(sourceOf: () => Promise<string>): Promise<void> {
    this.dismissConflict()
    return this.report(sourceOf, async () => this.file.overwrite(await sourceOf()))
  }

  // In `slidev dev` the Save as dialog asks where; a built deck goes straight to this computer.
  async saveAs(sourceOf: () => Promise<string>): Promise<void> {
    this.dismissConflict()
    if (this.file.canWriteDeck.value) {
      this.askingWhere.value = true
      return
    }
    return this.saveToComputer(this.file.suggestedName(), sourceOf)
  }

  // Into the deck's public/ (`path` inside it): the tile shows the new file for the session, the toast offers the prop.
  async saveToDeck(path: string, sourceOf: () => Promise<string>, copyProp: ToastAction): Promise<void> {
    this.askingWhere.value = false
    return this.report(sourceOf, async () => this.file.saveToDeck(path, await sourceOf()), outcome => this.toasts.show(
      'success',
      `Saved ${outcome.label}. Point the slide at it to keep it after a reload.`,
      { emphasis: outcome.label, action: copyProp },
    ))
  }

  // The browser's save picker where there is one (Chromium), else a download.
  async saveToComputer(name: string, sourceOf: () => Promise<string>): Promise<void> {
    this.askingWhere.value = false
    if (DiagramFile.canPickFile()) return this.report(sourceOf, () => this.file.saveToPickedFile(sourceOf, name))
    return this.report(sourceOf, async () => {
      const downloaded = this.file.download(await sourceOf(), name)
      this.toasts.show('info', `Downloaded ${downloaded}. A download is a copy: Save as again after further edits.`, { emphasis: downloaded })
      return { kind: 'cancelled' }
    })
  }

  // Cancel in the Save as dialog.
  stopAskingWhere(): void {
    this.askingWhere.value = false
  }

  // Cancel in the conflict dialog: the edits stay, the file stays as it is on disk.
  dismissConflict(): void {
    this.openConflict.value = null
  }

  private async report(
    sourceOf: () => Promise<string>,
    write: () => Promise<SaveOutcome>,
    onSaved = (outcome: { label: string }) => this.toasts.show('success', `Saved ${outcome.label}`, { emphasis: outcome.label }),
  ): Promise<void> {
    let outcome: SaveOutcome
    try {
      outcome = await write()
    } catch (err) {
      this.toasts.show('danger', `Couldn't export the diagram: ${(err as Error).message}`)
      return
    }
    const keepACopy = { label: 'Save as…', run: () => void this.saveAs(sourceOf) }
    switch (outcome.kind) {
      case 'saved':
        return onSaved(outcome)
      case 'conflict':
        this.openConflict.value = { label: outcome.label, changedAt: outcome.changedAt }
        return
      case 'failed':
        return this.toasts.show('danger', `Couldn't save ${outcome.label}: ${outcome.reason}. Keep a copy with Save as…`, { emphasis: outcome.label, action: keepACopy })
      case 'unreachable':
        return this.toasts.show('danger', "Couldn't reach the dev server. Start slidev dev again, or keep a copy with Save as…", { action: keepACopy })
    }
  }
}
