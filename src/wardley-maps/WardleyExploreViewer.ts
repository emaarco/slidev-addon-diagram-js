import { Modeler, type WardleyExplore } from '@miragon/wardley-renderer'
import type { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveViewer } from '../shared/lib/notation'
import type { ExploreStep } from './ExploreStep'

interface ResolvedStep {
  readonly step: ExploreStep
  readonly nodeId?: string
}

/**
 * A Wardley Maps modeler in explore mode: shows a map from one component up to a step of a walk
 * along its value chain. Explore mode edits nothing and locks the canvas.
 */
export class WardleyExploreViewer implements LiveViewer {
  private readonly modeler: Modeler
  private stopPainting: (() => void) | undefined

  constructor(
    private readonly container: HTMLElement,
    private readonly theme: DiagramTheme | undefined,
    private readonly onShown: (viewer: WardleyExploreViewer) => void,
  ) {
    // The modeler removes its container on destroy; give it one of its own so the slide's stays.
    const modelerContainer = container.appendChild(document.createElement('div'))
    this.modeler = new Modeler({ container: modelerContainer })
  }

  async show(source: string): Promise<void> {
    await this.modeler.importDSL(source)
    this.stopPainting ??= this.theme?.darkCanvas()?.follow(this.container)
    this.onShown(this)
  }

  /**
   * Shows the component named `start` and what `steps` reveal from it; the last step's components
   * are outlined. Replays from the start, so a step back is a shorter walk. Throws before changing
   * the view when a name is not on the map.
   */
  walk(start: string, steps: readonly ExploreStep[]): void {
    const startId = this.nodeIdOf(start)
    const resolvedSteps = steps.map(step => this.resolve(step))

    const explore = this.explore
    explore.exit()
    explore.enter(startId)
    for (const { step, nodeId } of resolvedSteps) {
      if (step === 'all') explore.showAll()
      else if (step.chain) explore.revealChain(nodeId!, step.reveal)
      else explore.revealNeighbours(nodeId!, step.reveal)
    }
    this.modeler.get<{ select(element: null): void }>('selection').select(null)
    // A step scrolls what it reveals into view; the whole plot is already in view, so keep it still.
    this.fit()
  }

  fit(): void {
    this.modeler.get<{ resized(): void }>('canvas').resized()
    this.modeler.get<{ fitPlot(): void }>('wardleyImporter').fitPlot()
  }

  destroy(): void {
    this.stopPainting?.()
    this.modeler.destroy()
  }

  private get explore(): WardleyExplore {
    return this.modeler.get<WardleyExplore>('wardleyExplore')
  }

  private resolve(step: ExploreStep): ResolvedStep {
    return step === 'all' ? { step } : { step, nodeId: this.nodeIdOf(step.from) }
  }

  // A pipeline may share its name with its anchor component; the name means the component then.
  private nodeIdOf(name: string): string {
    const named = this.explore.nodes().filter(node => node.label === name)
    const node = named.find(candidate => candidate.type !== 'pipeline') ?? named[0]
    if (!node) throw new Error(`The map has no component "${name}"`)
    return node.id
  }
}
