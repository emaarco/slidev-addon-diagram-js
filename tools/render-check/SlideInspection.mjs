import { diagramsOnSlide } from './diagramsOnSlide.mjs'

const DRAW_TIMEOUT_MS = 10_000
const POLL_INTERVAL_MS = 50

/** Opens one slide in a browser context of its own (Slidev syncs the tabs of a shared one) and lists what is wrong. */
export class SlideInspection {
  #browser
  #deck

  constructor(browser, deck) {
    this.#browser = browser
    this.#deck = deck
  }

  async failuresOf(slide) {
    const context = await this.#browser.newContext({ viewport: { width: 980, height: 552 } })
    const errors = []
    try {
      await this.#isolate(context)
      const page = await context.newPage()
      page.on('console', message => message.type() === 'error' && errors.push(`console error: ${message.text().split('\n')[0]}`))
      page.on('pageerror', error => errors.push(`uncaught error: ${error.message}`))

      await page.goto(this.#deck.urlOf(slide.number))
      const diagrams = await this.#settledDiagrams(page, slide)
      return [...SlideInspection.diagramFailures(slide, diagrams), ...this.#onSlide(slide, errors)]
    } catch (error) {
      return this.#onSlide(slide, [...errors, `could not be inspected: ${error.message}`])
    } finally {
      await context.close()
    }
  }

  static diagramFailures({ number, diagrams: expected }, shown) {
    const allSources = expected.map(SlideInspection.#label).join(', ')
    if (!shown) return [{ slide: number, source: allSources, reason: 'the slide did not open' }]
    if (shown.length !== expected.length) {
      return [{ slide: number, source: allSources, reason: `${shown.length} of ${expected.length} expected diagrams on the slide` }]
    }
    return shown.flatMap(({ drawn, error }, index) => {
      if (drawn && !error) return []
      return [{ slide: number, source: SlideInspection.#label(expected[index]), reason: error ?? 'nothing drawn' }]
    })
  }

  static #label({ component, source }) {
    return `<${component}> ${source}`
  }

  #onSlide({ number, diagrams }, reasons) {
    const source = diagrams.map(SlideInspection.#label).join(', ')
    return reasons.map(reason => ({ slide: number, source, reason }))
  }

  // A visible tab in a real browser gets Slidev's wake lock, a headless one only with the permission. Web fonts and
  // other hosts answer empty, so the check does not depend on them.
  async #isolate(context) {
    await context.grantPermissions(['screen-wake-lock'])
    await context.route(url => url.origin !== this.#deck.origin, route => route.fulfill({ contentType: 'text/css', body: '' }))
  }

  // Waits until every expected diagram is drawn or shows its error, then for the errors of requests still running.
  async #settledDiagrams(page, { number, diagrams }) {
    const deadline = Date.now() + DRAW_TIMEOUT_MS
    let shown = await page.evaluate(diagramsOnSlide, number)
    while (!this.#isSettled(shown, diagrams.length) && Date.now() < deadline) {
      await page.waitForTimeout(POLL_INTERVAL_MS)
      shown = await page.evaluate(diagramsOnSlide, number)
    }
    await page.waitForLoadState('networkidle')
    return page.evaluate(diagramsOnSlide, number)
  }

  #isSettled(shown, expectedCount) {
    return shown?.length === expectedCount && shown.every(({ drawn, error }) => drawn || error)
  }
}
