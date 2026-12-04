import type { SourceFormat } from './notation'

type SourceRole = 'tag' | 'ns' | 'attr' | 'value' | 'punct' | 'meta' | 'text' | 'keyword' | 'number'

export interface SourceToken {
  readonly text: string
  readonly role: SourceRole
}

export interface SourceLine {
  // 1-based, as in the gutter.
  readonly number: number
  readonly tokens: readonly SourceToken[]
}

export interface LineRange {
  // 0-based line indices, inclusive.
  readonly start: number
  readonly end: number
}

// XML: declaration | comment | closing tag | opening or empty tag | text | a `<` that opens nothing on this line.
const XML_PART = /(<\?[^>]*\?>)|(<!--[\s\S]*?-->)|<\/([\w.-]+:)?([\w.-]+)\s*>|<([\w.-]+:)?([\w.-]+)((?:\s+[\w:.-]+\s*=\s*"[^"]*")*)\s*(\/?)>|([^<]+)|(<)/g
const XML_ATTRIBUTE = /(\s+)([\w.-]+:)?([\w.-]+)(=)("[^"]*")/g
const XML_ID = /\sid="([^"]+)"/
// The diagram interchange: drawing information the source view hides by default.
const LAYOUT_ROOTS = new Set(['BPMNDiagram', 'DMNDI'])
const LAYOUT_PREFIX = /^(bpmndi|dmndi|dc|di):$/
const JSON_PART = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],])|(\s+)|(.)/g
const DSL_PART = /^(\s*)([\w-]+)|("(?:[^"\\]|\\.)*")|(-?\d+(?:\.\d+)?)|([[\](),:>-]+)|(\s+)|([^\s"[\](),:>-]+)|(.)/g

interface OpenTag {
  readonly line: number
  readonly id: string | null
  readonly isLayoutRoot: boolean
}

/** A source text split into highlighted lines, with the line range of each element and of the layout block. */
export class SourceDocument {
  readonly lines: SourceLine[]
  private layoutRange: LineRange | null = null
  private readonly elementRanges = new Map<string, LineRange>()

  constructor(readonly text: string, readonly format: SourceFormat) {
    const rawLines = text.split('\n')
    this.lines = rawLines.map((line, index) => ({ number: index + 1, tokens: this.tokenize(line) }))
    if (format === 'XML') this.indexXml(rawLines)
  }

  // The BPMNDI / DMNDI block: drawing information the source view folds by default.
  get layout(): LineRange | null {
    return this.layoutRange
  }

  // The lines of an element: its XML element, the line that names its id in JSON (`"id": "x"`) or a DSL (`(id x)`).
  rangeOf(id: string): LineRange | undefined {
    if (this.format === 'XML') return this.elementRanges.get(id)
    const line = this.lineMentioning(this.format === 'JSON' ? `"id": "${id}"` : `(id ${id})`)
    return line === undefined ? undefined : { start: line, end: line }
  }

  // The first line that mentions the text, for notations whose source names elements by label.
  lineMentioning(text: string): number | undefined {
    if (!text.trim()) return undefined
    const index = this.text.split('\n').findIndex(line => line.includes(text))
    return index < 0 ? undefined : index
  }

  private tokenize(line: string): SourceToken[] {
    if (this.format === 'XML') return this.tokenizeXml(line)
    if (this.format === 'JSON') return this.tokenizeJson(line)
    return this.tokenizeDsl(line)
  }

  private tokenizeXml(line: string): SourceToken[] {
    const tokens: SourceToken[] = []
    for (const part of line.matchAll(XML_PART)) {
      if (part[1] || part[2]) tokens.push({ text: part[1] ?? part[2], role: 'meta' })
      else if (part[4]) {
        tokens.push({ text: '</', role: 'punct' })
        if (part[3]) tokens.push({ text: part[3], role: 'ns' })
        tokens.push({ text: part[4], role: 'tag' }, { text: '>', role: 'punct' })
      } else if (part[6]) {
        tokens.push({ text: '<', role: 'punct' })
        if (part[5]) tokens.push({ text: part[5], role: 'ns' })
        tokens.push({ text: part[6], role: 'tag' })
        for (const attribute of (part[7] ?? '').matchAll(XML_ATTRIBUTE)) {
          tokens.push({ text: attribute[1], role: 'text' })
          if (attribute[2]) tokens.push({ text: attribute[2], role: 'attr' })
          tokens.push({ text: attribute[3], role: 'attr' }, { text: '=', role: 'punct' }, { text: attribute[5], role: 'value' })
        }
        tokens.push({ text: part[8] ? ' />' : '>', role: 'punct' })
      } else tokens.push({ text: part[0], role: 'text' })
    }
    return tokens
  }

  private tokenizeJson(line: string): SourceToken[] {
    const tokens: SourceToken[] = []
    for (const part of line.matchAll(JSON_PART)) {
      if (part[1] && part[2]) tokens.push({ text: part[1], role: 'attr' }, { text: part[2], role: 'punct' })
      else if (part[1]) tokens.push({ text: part[1], role: 'value' })
      else if (part[3] || part[4]) tokens.push({ text: part[3] ?? part[4], role: 'number' })
      else if (part[5]) tokens.push({ text: part[5], role: 'punct' })
      else tokens.push({ text: part[0], role: 'text' })
    }
    return tokens
  }

  private tokenizeDsl(line: string): SourceToken[] {
    const tokens: SourceToken[] = []
    for (const part of line.matchAll(DSL_PART)) {
      if (part[2]) {
        if (part[1]) tokens.push({ text: part[1], role: 'text' })
        tokens.push({ text: part[2], role: 'keyword' })
      } else if (part[3]) tokens.push({ text: part[3], role: 'value' })
      else if (part[4]) tokens.push({ text: part[4], role: 'number' })
      else if (part[5]) tokens.push({ text: part[5], role: 'punct' })
      else tokens.push({ text: part[0], role: 'text' })
    }
    return tokens
  }

  // Element ranges come from the semantic part only; a DI shape repeats the id it draws as `bpmnElement`.
  private indexXml(rawLines: string[]): void {
    const stack: OpenTag[] = []
    rawLines.forEach((line, index) => {
      for (const part of line.matchAll(XML_PART)) {
        if (part[4]) this.close(stack.pop(), index)
        else if (part[6]) {
          const isLayout = LAYOUT_PREFIX.test(part[5] ?? '')
          const id = isLayout ? null : (XML_ID.exec(part[7] ?? '')?.[1] ?? null)
          const tag = { line: index, id, isLayoutRoot: LAYOUT_ROOTS.has(part[6]) }
          if (part[8]) this.close(tag, index)
          else stack.push(tag)
        }
      }
    })
  }

  private close(tag: OpenTag | undefined, endLine: number): void {
    if (!tag) return
    if (tag.id && !this.elementRanges.has(tag.id)) this.elementRanges.set(tag.id, { start: tag.line, end: endLine })
    if (tag.isLayoutRoot && !this.layoutRange) this.layoutRange = { start: tag.line, end: endLine }
  }
}
