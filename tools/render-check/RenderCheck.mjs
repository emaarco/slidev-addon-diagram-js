import { join } from 'node:path'
import { chromium } from 'playwright-chromium'
import { DeckSlides } from './DeckSlides.mjs'
import { RenderReport } from './RenderReport.mjs'
import { ServedDeck } from './ServedDeck.mjs'
import { SlideInspection } from './SlideInspection.mjs'

const PARALLEL_SLIDES = 4

/** Opens every slide of a built deck in Chromium and reports each diagram that does not draw. */
export class RenderCheck {
  static async run(deckDir, addonDir) {
    const slides = await DeckSlides.read(deckDir, addonDir)
    const deck = await ServedDeck.start(join(deckDir, 'dist'))
    try {
      const browser = await chromium.launch()
      try {
        return new RenderReport(slides, await RenderCheck.#inspectAll(slides, new SlideInspection(browser, deck)))
      } finally {
        await browser.close()
      }
    } finally {
      await deck.close()
    }
  }

  static async #inspectAll(slides, inspection) {
    const waiting = [...slides]
    const failures = []
    await Promise.all(Array.from({ length: PARALLEL_SLIDES }, async () => {
      while (waiting.length > 0) failures.push(...await inspection.failuresOf(waiting.shift()))
    }))
    return failures
  }
}
