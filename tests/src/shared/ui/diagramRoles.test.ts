import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'

const root = join(__dirname, '../../../..')
const roles = readFileSync(join(root, 'src/shared/ui/diagramRoles.css'), 'utf8')

function stylesheets(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return stylesheets(path)
    return /\.(vue|css)$/.test(name) ? [path] : []
  })
}

describe('diagramRoles.css', () => {
  it('takes the accent from --diagram-js-accent, then the theme primary, never a brand token', () => {
    expect(roles).toContain('--dj-accent: var(--diagram-js-accent, var(--slidev-theme-primary, #3AB9D5));')
    expect(roles).toContain('--dj-accent: var(--diagram-js-accent-dark, var(--diagram-js-accent, var(--slidev-theme-primary, #3AB9D5)));')
    expect(roles).not.toMatch(/--miragon-|--cd-/)
  })

  it('lets a host set four colours, the filled buttons, the fonts and the radius, light and dark', () => {
    for (const input of ['accent', 'surface', 'text', 'line']) {
      expect(roles).toContain(`var(--diagram-js-${input},`)
      expect(roles).toContain(`var(--diagram-js-${input}-dark,`)
    }
    for (const input of ['accent-fill', 'font', 'font-mono', 'radius']) expect(roles).toContain(`var(--diagram-js-${input},`)
  })

  it('keeps a dark tile dark in print and export, like its canvas', () => {
    expect(roles).not.toContain('@media')
  })

  it('switches to dark on a .dj-scope with the dark theme class', () => {
    expect(roles).toContain('.dj-scope.diagram-theme-dark {')
  })

  it('keeps brand tokens, the brand font and brand hex out of the components', () => {
    const files = ['components', 'src'].flatMap((dir) => stylesheets(join(root, dir)))
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      expect(text, file).not.toMatch(/var\(--miragon-|var\(--cd-|Geist|#335DE5|#6B8AFF/i)
    }
  })
})
