import { join } from 'node:path'
import { parser } from '@slidev/cli'
import { DiagramComponents } from './DiagramComponents.mjs'

/** The slides of a deck as Slidev numbers them, each with the diagrams its markdown asks for. */
export class DeckSlides {
  static async read(deckDir, addonDir) {
    const components = DiagramComponents.ofAddon(addonDir)
    const { slides } = await parser.load({ userRoot: deckDir, roots: [deckDir] }, join(deckDir, 'slides.md'))
    return slides.map(({ index, content }) => ({ number: index + 1, diagrams: components.usedIn(content) }))
  }
}
