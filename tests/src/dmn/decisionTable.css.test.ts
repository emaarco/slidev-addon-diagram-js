import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, '../../../src/dmn/decisionTable.css'), 'utf8')

// The declarations of the first rule whose selector is exactly `selector`.
function declarations(selector: string): string {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

describe('decisionTable.css', () => {
  it('keeps a deck\'s table margin off the decision table, on the tile and in the workspace', () => {
    expect(declarations(':is(.dmn-table-wrapper .live-diagram-canvas, .diagram-workspace .workspace-canvas) .tjs-table'))
      .toContain('margin: 0 !important;')
  })

  // The workspace is teleported out of the tile's `.live-diagram-canvas`: it keeps the box beside its palette.
  it('hides the definitions\' name box of a DRD on a tile', () => {
    expect(declarations('.live-diagram-canvas .dmn-drd-container .dmn-definitions')).toContain('display: none;')
  })
})
