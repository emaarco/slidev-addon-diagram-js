// @vitest-environment node
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PublicDiagramFiles } from '../../../../src/shared/server/PublicDiagramFiles'

const ORIGINAL = '<definitions id="original" />'
const EDITED = '<definitions id="edited" />'

describe('PublicDiagramFiles', () => {
  let deck: string
  let publicDir: string
  let files: PublicDiagramFiles

  beforeEach(async () => {
    deck = await mkdtemp(join(tmpdir(), 'diagram-save-'))
    publicDir = join(deck, 'public')
    await mkdir(publicDir)
    await writeFile(join(publicDir, 'newsletter.bpmn'), ORIGINAL)
    await writeFile(join(deck, 'outside.bpmn'), ORIGINAL)
    files = new PublicDiagramFiles(publicDir)
  })

  afterEach(async () => {
    await chmod(join(publicDir, 'newsletter.bpmn'), 0o644).catch(() => {})
    await rm(deck, { recursive: true, force: true })
  })

  it('knows which diagram files exist, inside public/ only', async () => {
    expect(await files.exists('/newsletter.bpmn')).toBe(true)
    expect(await files.exists('/new.bpmn')).toBe(false)
    expect(await files.exists('/../outside.bpmn')).toBe(false)
  })

  describe('the path guard', () => {
    it.each([
      ['a parent folder', '/../outside.bpmn'],
      ['an encoded parent folder', '/%2e%2e/outside.bpmn'],
      ['a parent folder in the middle', '/diagrams/../../outside.bpmn'],
      ['an absolute path', '//etc/passwd.bpmn'],
      ['a Windows drive', '/C:/outside.bpmn'],
      ['a broken escape', '/%E0%A4%A.bpmn'],
    ])('refuses %s', async (_, path) => {
      const result = await files.write({ path, source: EDITED, baseHash: null, force: true })

      expect(result.status).toBe(403)
      expect(await readFile(join(deck, 'outside.bpmn'), 'utf8')).toBe(ORIGINAL)
    })

    it('refuses a symlinked folder that leads out of public/', async () => {
      await symlink(deck, join(publicDir, 'linked'))

      const result = await files.write({ path: '/linked/outside.bpmn', source: EDITED, baseHash: null, force: true })

      expect(result).toEqual({ status: 403, body: { message: 'the path leads outside public/' } })
      expect(await readFile(join(deck, 'outside.bpmn'), 'utf8')).toBe(ORIGINAL)
    })

    it('refuses a symlinked file that leads out of public/', async () => {
      await symlink(join(deck, 'outside.bpmn'), join(publicDir, 'linked.bpmn'))

      const result = await files.write({ path: '/linked.bpmn', source: EDITED, baseHash: null, force: true })

      expect(result.status).toBe(403)
      expect(await readFile(join(deck, 'outside.bpmn'), 'utf8')).toBe(ORIGINAL)
    })

    it.each(['/notes.md', '/style.css', '/newsletter.bpmn.js', '/diagrams'])('refuses %s: not a diagram file', async (path) => {
      const result = await files.write({ path, source: EDITED, baseHash: null, force: true })

      expect(result.status).toBe(403)
      expect(result.body.message).toContain('.bpmn, .dmn, .tt, .owm, .storm')
    })

    it('accepts the deck base in the path', async () => {
      const withBase = new PublicDiagramFiles(publicDir, '/deck/')

      const located = await withBase.locate('/deck/newsletter.bpmn')

      expect(located).toEqual({ file: join(publicDir, 'newsletter.bpmn') })
    })
  })

  describe('the conflict check', () => {
    it('writes when the file still has the text the browser read', async () => {
      const result = await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: PublicDiagramFiles.hash(ORIGINAL), force: false })

      expect(result).toEqual({ status: 200, body: { hash: PublicDiagramFiles.hash(EDITED) } })
      expect(await readFile(join(publicDir, 'newsletter.bpmn'), 'utf8')).toBe(EDITED)
    })

    it('answers 409 with the hash on disk when the file changed since', async () => {
      await writeFile(join(publicDir, 'newsletter.bpmn'), '<definitions id="from-git" />')

      const result = await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: PublicDiagramFiles.hash(ORIGINAL), force: false })

      expect(result.status).toBe(409)
      expect(result.body.hash).toBe(PublicDiagramFiles.hash('<definitions id="from-git" />'))
      expect(result.body.changedAt).toEqual(expect.any(Number))
      expect(await readFile(join(publicDir, 'newsletter.bpmn'), 'utf8')).toBe('<definitions id="from-git" />')
    })

    it('overwrites a changed file with force', async () => {
      await writeFile(join(publicDir, 'newsletter.bpmn'), '<definitions id="from-git" />')

      const result = await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: PublicDiagramFiles.hash(ORIGINAL), force: true })

      expect(result.status).toBe(200)
      expect(await readFile(join(publicDir, 'newsletter.bpmn'), 'utf8')).toBe(EDITED)
    })

    it('answers 409 for a new file whose name is taken', async () => {
      const result = await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: null, force: false })

      expect(result.status).toBe(409)
    })

    it('ignores a byte order mark, as the browser does when it reads the file', async () => {
      await writeFile(join(publicDir, 'newsletter.bpmn'), `\uFEFF${ORIGINAL}`)

      const result = await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: PublicDiagramFiles.hash(ORIGINAL), force: false })

      expect(result.status).toBe(200)
    })
  })

  describe('the write', () => {
    it('creates missing folders for a new file', async () => {
      const result = await files.write({ path: '/diagrams/order-intake.bpmn', source: EDITED, baseHash: null, force: false })

      expect(result.status).toBe(200)
      expect(await readFile(join(publicDir, 'diagrams', 'order-intake.bpmn'), 'utf8')).toBe(EDITED)
    })

    it('leaves no temp file behind', async () => {
      await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: PublicDiagramFiles.hash(ORIGINAL), force: false })

      expect(await readdir(publicDir)).toEqual(['newsletter.bpmn'])
    })

    it.skipIf(process.getuid?.() === 0)('keeps a file it cannot read instead of taking it for a new one', async () => {
      await chmod(join(publicDir, 'newsletter.bpmn'), 0o000)

      const result = await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: null, force: false })
      await chmod(join(publicDir, 'newsletter.bpmn'), 0o644)

      expect(result).toEqual({ status: 500, body: { message: 'the file cannot be read' } })
      expect(await readFile(join(publicDir, 'newsletter.bpmn'), 'utf8')).toBe(ORIGINAL)
    })

    it.skipIf(process.getuid?.() === 0)('reports a read-only file and keeps it', async () => {
      await chmod(join(publicDir, 'newsletter.bpmn'), 0o444)

      const result = await files.write({ path: '/newsletter.bpmn', source: EDITED, baseHash: PublicDiagramFiles.hash(ORIGINAL), force: false })

      expect(result).toEqual({ status: 500, body: { message: 'the file is read-only' } })
      expect(await readFile(join(publicDir, 'newsletter.bpmn'), 'utf8')).toBe(ORIGINAL)
      expect(await readdir(publicDir)).toEqual(['newsletter.bpmn'])
    })
  })
})
