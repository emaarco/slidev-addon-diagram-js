// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DeckSlides } from '../../../tools/render-check/DeckSlides.mjs'

describe('DeckSlides', () => {
  const dir = mkdtempSync(join(tmpdir(), 'deck-slides-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it('numbers the slides from 1 and keeps those without a diagram', async () => {
    mkdirSync(join(dir, 'components/bpmn'), { recursive: true })
    writeFileSync(join(dir, 'components/bpmn/Bpmn.vue'), '')
    writeFileSync(join(dir, 'slides.md'), '---\ntheme: default\n---\n\n# Cover\n\n---\nclass: dark\n---\n\n<Bpmn bpmnFilePath="/a.bpmn" />\n')

    expect(await DeckSlides.read(dir, dir)).toEqual([
      { number: 1, diagrams: [] },
      { number: 2, diagrams: [{ component: 'Bpmn', source: '/a.bpmn' }] },
    ])
  })
})
