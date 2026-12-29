import { readdirSync } from 'node:fs'
import { basename, join } from 'node:path'

const CODE_AND_COMMENTS = /<!--[\s\S]*?-->|```[\s\S]*?```|`[^`\n]*`/g

/** The addon's public components: finds them in a slide's markdown, in document order. */
export class DiagramComponents {
  #tag

  constructor(names) {
    this.#tag = new RegExp(`<(${names.join('|')})(?=[\\s/>])((?:"[^"]*"|'[^']*'|[^"'>])*)>`, 'g')
  }

  static ofAddon(addonDir) {
    const files = readdirSync(join(addonDir, 'components'), { recursive: true })
    return new DiagramComponents(files.filter(file => file.endsWith('.vue')).map(file => basename(file, '.vue')))
  }

  usedIn(markdown) {
    return [...markdown.replace(CODE_AND_COMMENTS, '').matchAll(this.#tag)]
      .map(([, component, attributes]) => ({ component, source: this.#sourceIn(attributes) }))
  }

  #sourceIn(attributes) {
    return attributes.match(/\s(?!scenarios)\w+FilePath="([^"]*)"/)?.[1] ?? 'no file'
  }
}
