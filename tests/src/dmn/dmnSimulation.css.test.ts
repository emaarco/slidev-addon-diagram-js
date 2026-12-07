import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'

const root = join(__dirname, '../../..')
const dmnCss = readFileSync(join(root, 'src/dmn/dmn.css'), 'utf8')
const mapping = readFileSync(join(root, 'src/dmn/dmnSimulation.css'), 'utf8')
const library = readFileSync(join(root, 'node_modules/@emaarco/dmn-js-simulation/dist/assets/dmn-js-simulation.css'), 'utf8')

// The public variables the library's stylesheet reads, apart from the sizes its host sets per row.
const SIZES = /^--dmn-sim-(inline-font-size|space-\d|radius-(sm|md))$/
const libraryVariables = [...new Set([...library.matchAll(/var\((--dmn-sim-[a-z0-9-]+)/g)].map(([, name]) => name))]
  .filter(name => !SIZES.test(name))

describe('dmnSimulation.css', () => {
  it('loads the library\'s stylesheet, then maps it onto the roles', () => {
    const libraryImport = dmnCss.indexOf("@import '@emaarco/dmn-js-simulation/assets/dmn-js-simulation.css';")
    expect(libraryImport).toBeGreaterThan(-1)
    expect(dmnCss.indexOf("@import './dmnSimulation.css';")).toBeGreaterThan(libraryImport)
  })

  it('sets every colour, font, radius, shadow and motion the library reads from a role (or none), so it follows the deck light and dark', () => {
    expect(libraryVariables.length).toBeGreaterThan(20)
    for (const name of libraryVariables) {
      expect(mapping, name).toMatch(new RegExp(`${name}: ([^;]*var\\(--dj-[a-z0-9-]+\\)|transparent;)`))
    }
    expect(mapping).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  })

  it('marks the matched rule with an accent band and an accent bar, not green', () => {
    expect(mapping).toContain('--dmn-sim-match-bg: color-mix(in srgb, var(--dj-accent) 9%, var(--dj-surface));')
    expect(mapping).toContain('--dmn-sim-match-accent: var(--dj-accent);')
    expect(mapping).toContain('--dmn-sim-fired: var(--dj-accent);')
  })
})
