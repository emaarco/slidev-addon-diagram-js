/**
 * Runs in the browser, so it can use nothing from outside its body. Null until the slide is mounted, then one entry
 * per diagram on it. Every component has one preview: a static SVG or a live viewer. It is drawn once a shape of the
 * model (not the canvas, a Wardley map's axes or a connection) is visible inside it; a decision table once a cell with
 * text is (dmn-js falls back to the requirement diagram, which would be the wrong view).
 */
export function diagramsOnSlide(slideNumber) {
  const slide = document.querySelector(`.slidev-page-active[data-slidev-no="${slideNumber}"]`)
  if (!slide) return null

  const isVisibleIn = (preview, element) => {
    const frame = preview.getBoundingClientRect()
    const box = element.getBoundingClientRect()
    return element.checkVisibility({ visibilityProperty: true }) && box.width > 0 && box.height > 0
      && box.right > frame.left && box.left < frame.right && box.bottom > frame.top && box.top < frame.bottom
  }

  return [...slide.querySelectorAll('.static-diagram, .live-diagram')].map((preview) => {
    const component = preview.closest('.diagram-tile, .wardley-map-explore') ?? preview
    const content = component.matches('.dmn-table-wrapper')
      ? [...preview.querySelectorAll('.tjs-table tbody td')].filter(cell => cell.textContent.trim())
      : [...preview.querySelectorAll('.djs-shape .djs-visual > *')]
    return {
      drawn: content.some(element => isVisibleIn(preview, element)),
      error: component.querySelector('.text-red-500, .bpmn-explore-error, .wardley-map-explore-error')?.textContent ?? null,
    }
  })
}
