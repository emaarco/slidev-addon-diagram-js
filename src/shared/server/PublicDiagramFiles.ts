import { createHash, randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { access, lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { DeckSaveRequest, DeckSaveResponse } from '../lib/deckSave.ts'

// The model files a slide may write: the five notations' own formats, nothing else in public/.
const DIAGRAM_EXTENSIONS = ['.bpmn', '.dmn', '.tt', '.owm', '.storm']

// Why a write failed, in words for the error toast ("Couldn't save public/x.bpmn: the file is read-only").
const WRITE_FAILURES: Record<string, string> = {
  EACCES: 'the file is read-only',
  EPERM: 'the file is read-only',
  EROFS: 'the file system is read-only',
  ENOSPC: 'the disk is full',
  EISDIR: 'the path is a folder',
}

type Location = { readonly file: string } | { readonly refusal: string }

export interface WriteResult {
  readonly status: 200 | 403 | 409 | 500
  readonly body: DeckSaveResponse
}

/** The diagram files of a deck's public/ folder: where a slide path points, and a guarded, atomic write. */
export class PublicDiagramFiles {
  constructor(
    private readonly publicDir: string,
    // The deck's base URL: a slide may write its file prop with it.
    private readonly base = '/',
  ) {}

  // SHA-256 of a file's text, as the browser computes it: `fetch().text()` drops a leading BOM, so it is dropped here too.
  static hash(text: string): string {
    return createHash('sha256').update(text.replace(/^﻿/, '')).digest('hex')
  }

  // The file a slide path names inside public/, or why it may not be written there.
  async locate(slidePath: string): Promise<Location> {
    let decoded: string
    try {
      decoded = decodeURIComponent(slidePath)
    } catch {
      return { refusal: 'the path is not a valid URL path' }
    }
    const withinBase = decoded.startsWith(this.base) ? decoded.slice(this.base.length) : decoded.replace(/^\/+/, '')
    if (!withinBase || withinBase.includes('\0') || isAbsolute(withinBase) || /^[a-z]:/i.test(withinBase)) {
      return { refusal: 'the path is outside public/' }
    }
    const file = resolve(this.publicDir, withinBase)
    if (!PublicDiagramFiles.isInside(this.publicDir, file)) return { refusal: 'the path is outside public/' }
    if (!DIAGRAM_EXTENSIONS.includes(extname(file).toLowerCase())) {
      return { refusal: `only ${DIAGRAM_EXTENSIONS.join(', ')} files can be saved` }
    }
    // A symlink must not lead out: the nearest existing part of the path has to resolve inside public/.
    try {
      const realPublicDir = await realpath(this.publicDir)
      const realExisting = await realpath(await this.nearestExisting(file))
      if (!PublicDiagramFiles.isInside(realPublicDir, realExisting)) return { refusal: 'the path leads outside public/' }
    } catch {
      return { refusal: 'the path leads outside public/' }
    }
    return { file }
  }

  // Whether a slide path names a file in public/ that a slide may write and that exists.
  async exists(slidePath: string): Promise<boolean> {
    const location = await this.locate(slidePath)
    if ('refusal' in location) return false
    try {
      await lstat(location.file)
      return true
    } catch {
      return false
    }
  }

  // Writes unless the file changed since the browser read it (its hash differs from `baseHash`) or `force` is set.
  async write(request: DeckSaveRequest): Promise<WriteResult> {
    const location = await this.locate(request.path)
    if ('refusal' in location) return { status: 403, body: { message: location.refusal } }
    let onDisk: Awaited<ReturnType<PublicDiagramFiles['read']>>
    try {
      onDisk = await this.read(location.file)
    } catch {
      return { status: 500, body: { message: 'the file cannot be read' } }
    }
    if (onDisk && !request.force) {
      const hash = PublicDiagramFiles.hash(onDisk.text)
      if (hash !== request.baseHash) return { status: 409, body: { hash, changedAt: onDisk.changedAt } }
    }
    try {
      if (onDisk) await access(location.file, constants.W_OK)
      await PublicDiagramFiles.writeAtomically(location.file, request.source)
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code ?? 'EIO'
      return { status: 500, body: { message: WRITE_FAILURES[code] ?? (err as Error).message } }
    }
    return { status: 200, body: { hash: PublicDiagramFiles.hash(request.source) } }
  }

  // The file's text, or null for a file that does not exist yet. A file it cannot read throws: it is not a new file.
  private async read(file: string): Promise<{ text: string; changedAt: number } | null> {
    try {
      const [text, stats] = await Promise.all([readFile(file, 'utf8'), lstat(file)])
      return { text, changedAt: stats.mtimeMs }
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw err
    }
  }

  private async nearestExisting(file: string): Promise<string> {
    let candidate = file
    for (;;) {
      try {
        await lstat(candidate)
        return candidate
      } catch {
        const parent = dirname(candidate)
        if (parent === candidate) throw new Error('no part of the path exists')
        candidate = parent
      }
    }
  }

  // The folder itself counts as inside: a new file directly in public/ has public/ as its nearest existing part.
  private static isInside(folder: string, path: string): boolean {
    const fromFolder = relative(folder, path)
    return fromFolder !== '..' && !fromFolder.startsWith(`..${sep}`) && !isAbsolute(fromFolder)
  }

  // A temp file next to the target, then a rename: a reader never sees half a file. Missing folders are created.
  private static async writeAtomically(file: string, text: string): Promise<void> {
    const folder = dirname(file)
    await mkdir(folder, { recursive: true })
    const temp = join(folder, `.${basename(file)}.${randomBytes(4).toString('hex')}.tmp`)
    try {
      await writeFile(temp, text, 'utf8')
      await rename(temp, file)
    } catch (err) {
      await rm(temp, { force: true })
      throw err
    }
  }
}
