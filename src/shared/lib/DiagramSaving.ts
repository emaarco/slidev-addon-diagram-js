import { shallowRef } from 'vue'
import { DiagramFile, type SaveOutcome } from './DiagramFile'
import { changedAgo } from './utils/changedAgo'

export type SaveNoticeAction = 'overwrite' | 'saveAs'

export interface SaveNotice {
  readonly tone: 'success' | 'info' | 'error'
  readonly message: string
  readonly actions: readonly SaveNoticeAction[]
}

const SUCCESS_SHOWN_MS = 4000

/**
 * Save and Save as in the fullscreen modeler: writes through the tile's `DiagramFile` and says how it went. A conflict
 * or a failed write keeps its notice until the presenter acts on it; a success fades.
 */
export class DiagramSaving {
  readonly notice = shallowRef<SaveNotice | null>(null)
  private fadeTimer: ReturnType<typeof setTimeout> | undefined

  constructor(readonly file: DiagramFile) {}

  // Writes the target without asking; a new diagram, or a built deck without a picked file, goes to Save as.
  save(sourceOf: () => Promise<string>): Promise<void> {
    if (!this.file.target.value) return this.saveAs(sourceOf)
    return this.report(async () => this.file.save(await sourceOf()))
  }

  overwrite(sourceOf: () => Promise<string>): Promise<void> {
    return this.report(async () => this.file.overwrite(await sourceOf()))
  }

  // The browser's save picker where there is one (Chromium), else a download.
  async saveAs(sourceOf: () => Promise<string>): Promise<void> {
    if (DiagramFile.canPickFile()) return this.report(() => this.file.saveToPickedFile(sourceOf))
    return this.report(async () => {
      const name = this.file.download(await sourceOf())
      this.show({ tone: 'info', message: `Downloaded ${name}. A download is a copy: Save as again after further edits.`, actions: [] })
      return { kind: 'cancelled' }
    })
  }

  dismiss(): void {
    this.show(null)
  }

  private async report(write: () => Promise<SaveOutcome>): Promise<void> {
    try {
      const outcome = await write()
      if (outcome.kind !== 'cancelled') this.show(DiagramSaving.noticeOf(outcome))
    } catch (err) {
      this.show({ tone: 'error', message: `Couldn't export the diagram: ${(err as Error).message}`, actions: [] })
    }
  }

  private show(notice: SaveNotice | null): void {
    clearTimeout(this.fadeTimer)
    this.notice.value = notice
    if (notice?.tone === 'success') this.fadeTimer = setTimeout(() => this.show(null), SUCCESS_SHOWN_MS)
  }

  private static noticeOf(outcome: Exclude<SaveOutcome, { kind: 'cancelled' }>): SaveNotice {
    switch (outcome.kind) {
      case 'saved':
        return { tone: 'success', message: `Saved ${outcome.label}`, actions: [] }
      case 'conflict': {
        const when = outcome.changedAt === null ? 'after you opened it' : changedAgo(outcome.changedAt)
        return {
          tone: 'error',
          message: `${outcome.label} changed on disk ${when}. Saving now replaces that change with yours.`,
          actions: ['overwrite', 'saveAs'],
        }
      }
      case 'failed':
        return { tone: 'error', message: `Couldn't save ${outcome.label}: ${outcome.reason}. Keep a copy with Save as…`, actions: ['saveAs'] }
      case 'unreachable':
        return { tone: 'error', message: "Couldn't reach the dev server. Start slidev dev again, or keep a copy with Save as…", actions: ['saveAs'] }
    }
  }
}
