import type { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveNotation, LiveViewer } from '../shared/lib/notation'
import { WardleyExploreViewer } from './WardleyExploreViewer'

export interface WardleyExploreOptions {
  theme?: DiagramTheme
  // Called with every viewer once it has imported its map.
  onShown: (viewer: WardleyExploreViewer) => void
}

export class WardleyExploreNotation implements LiveNotation {
  readonly kind = 'Wardley Map'
  readonly rendering = 'live'

  constructor(private readonly options: WardleyExploreOptions) {}

  async createViewer(container: HTMLElement): Promise<LiveViewer> {
    return new WardleyExploreViewer(container, this.options.theme, this.options.onShown)
  }
}
