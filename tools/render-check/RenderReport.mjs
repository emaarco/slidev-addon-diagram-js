/** What the check found, as text: every failure with its slide, the diagram's source and the reason. */
export class RenderReport {
  #slides
  #failures

  constructor(slides, failures) {
    this.#slides = slides
    this.#failures = failures.toSorted((a, b) => a.slide - b.slide)
  }

  get hasFailures() {
    return this.#failures.length > 0
  }

  toString() {
    const diagramCount = this.#slides.flatMap(({ diagrams }) => diagrams).length
    const checked = `${this.#slides.length} slides with ${diagramCount} diagrams`
    if (!this.hasFailures) return `Render check: ${checked}, all drawn without errors.`

    const lines = this.#failures.map(({ slide, source, reason }) => `  slide ${slide} · ${source || 'no diagram'} · ${reason}`)
    return [`Render check: ${lines.length} failures in ${checked}:`, ...lines].join('\n')
  }
}
