// dmn-js' decision table: its room (the head row with name and hit policy on top, the table scrolling below), the head
// row and the table.
const ROOM = '.tjs-container'
const HEAD_ROW = '.decision-table-properties'
const SCROLLER = '.tjs-table-container'
const TABLE = '.tjs-table'
// The pixel the fit leaves free below the table.
const ROUNDING_SLACK = 1
// On the root while no rule has an annotation: the annotations column stays narrow, a tile hides it (decisionTable.css).
const WITHOUT_ANNOTATIONS = 'decision-table-without-annotations'

export interface TableZoomRange {
  readonly min: number
  readonly max: number
}

// A rule of dmn-js' model: its annotation is the `description`.
interface AnnotatedRule {
  readonly description?: string
}

type Side = 'top' | 'right' | 'bottom' | 'left'
type Edge = 'margin' | 'border' | 'padding'

/**
 * A dmn-js decision table at its native size over the width of its room: the inputs and outputs take the width their
 * text needs and share the rest, the annotations column stays narrow while no rule has one, and a table wider than the
 * room scrolls sideways below its head row. The zoom is a CSS variable on the element dmn-js renders into (`--dmn-table-zoom`), which scales the
 * table's font (decisionTable.css; every size of the table is in em), so it outlives dmn-js re-rendering the table after
 * an edit, and dmn-js keeps placing its menus right.
 */
export class DecisionTableStage {
  private zoom = 1

  constructor(private readonly root: HTMLElement) {}

  currentZoom(): number {
    return this.zoom
  }

  zoomTo(zoom: number): void {
    this.zoom = zoom
    this.root.style.setProperty('--dmn-table-zoom', String(zoom))
  }

  // The zoom at which the whole table fits its room, width and height, within the range; a table that would get
  // smaller than `range.min` scrolls. Its borders do not scale with the font: measured at two zooms, the size is a line
  // (a fixed part and a part that scales), which gives the zoom that fills the room exactly.
  fit(range: TableZoomRange): void {
    this.zoomTo(1)
    const atOne = this.naturalSize()
    const room = this.room()
    if (!atOne || !room) return
    const first = Math.min(room.width / atOne.width, room.height / atOne.height)
    this.zoomTo(Math.max(Math.min(first, range.max), range.min))
    const atFirst = this.naturalSize()
    if (!atFirst || this.zoom === 1) return
    const fillingZoom = (side: 'width' | 'height') => {
      const scaling = (atOne[side] - atFirst[side]) / (1 - this.zoom)
      return scaling > 0 ? (room[side] - (atOne[side] - scaling)) / scaling : Number.POSITIVE_INFINITY
    }
    const exact = Math.min(fillingZoom('width'), fillingZoom('height'))
    if (Number.isFinite(exact)) this.zoomTo(Math.max(Math.min(exact, range.max), range.min))
  }

  // Marks the table whose rules carry no annotation, so its annotations column gives the inputs and outputs the room.
  markAnnotations(rules: readonly AnnotatedRule[]): void {
    this.root.classList.toggle(WITHOUT_ANNOTATIONS, !rules.some(rule => rule.description?.trim()))
  }

  // The table's head row (name and hit policy) on screen, or null before dmn-js has drawn it.
  headRow(): DOMRect | null {
    const row = this.root.querySelector(HEAD_ROW)?.getBoundingClientRect()
    return row?.height ? row : null
  }

  // The head row over the table as wide as its content wants (layout px), at the current zoom, with the margins, borders
  // and paddings between them and the room: dmn-js' border around the scroller, and a margin should a deck's stylesheet
  // still reach the table past decisionTable.css. A table that fits only without them scrolls its last rule away.
  private naturalSize(): { width: number, height: number } | null {
    const table = this.root.querySelector<HTMLElement>(TABLE)
    if (!table) return null
    const headRow = this.root.querySelector<HTMLElement>(HEAD_ROW)
    const scroller = this.root.querySelector<HTMLElement>(SCROLLER)
    this.root.style.setProperty('--dmn-table-width', 'max-content')
    const width = table.offsetWidth + DecisionTableStage.edges(table, 'left', 'right', 'margin')
      + DecisionTableStage.edges(scroller, 'left', 'right', 'margin', 'border', 'padding')
    const height = table.offsetHeight + DecisionTableStage.edges(table, 'top', 'bottom', 'margin')
      + DecisionTableStage.edges(scroller, 'top', 'bottom', 'margin', 'border', 'padding')
      + (headRow ? headRow.offsetHeight + DecisionTableStage.edges(headRow, 'top', 'bottom', 'margin') : 0)
    this.root.style.removeProperty('--dmn-table-width')
    return table.offsetWidth && table.offsetHeight ? { width, height } : null
  }

  // The px an element's margins, borders or paddings take on two opposite sides.
  private static edges(element: HTMLElement | null, start: Side, end: Side, ...boxes: Edge[]): number {
    if (!element) return 0
    const style = getComputedStyle(element)
    const property = (box: Edge, side: Side) => box === 'border' ? `border-${side}-width` : `${box}-${side}`
    const px = (box: Edge, side: Side) => parseFloat(style.getPropertyValue(property(box, side))) || 0
    return boxes.reduce((sum, box) => sum + px(box, start) + px(box, end), 0)
  }

  // The content box of the table's room (layout px), a pixel short in height: the rows round their heights, and a table
  // that filled the room exactly would scroll by a pixel and lose its bottom border.
  private room(): { width: number, height: number } | null {
    const room = this.root.querySelector<HTMLElement>(ROOM)
    if (!room) return null
    const width = room.clientWidth - DecisionTableStage.edges(room, 'left', 'right', 'padding')
    const height = room.clientHeight - DecisionTableStage.edges(room, 'top', 'bottom', 'padding') - ROUNDING_SLACK
    return width > 0 && height > 0 ? { width, height } : null
  }
}
