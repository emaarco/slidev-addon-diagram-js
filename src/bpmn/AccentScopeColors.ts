import { normalizeCssColor } from '../shared/lib/utils/normalizeCssColor'

// The token simulation's scope (process instance) colours from the deck's accent instead of the plugin's random hues.
const TOKEN_SIMULATION_SCOPE_CREATED = 'tokenSimulation.simulator.createScope'
// A new run (reset, or switched off and on) starts in the accent again.
const TOKEN_SIMULATION_RUN_CLEARED = ['tokenSimulation.resetSimulation', 'tokenSimulation.toggleMode']
const BEFORE_THE_PLUGIN = 1500
const MESSAGE_FLOW_COLORS = { primary: '#999999', auxiliary: '#FFFFFF' }
const FALLBACK_ACCENT = '#3AB9D5'
const FOLLOWING_COLORS = [
  { primary: '#6E7781', auxiliary: '#FFFFFF' },
  { primary: '#A8B0B9', auxiliary: '#1F2328' },
]

interface SimulationScope {
  element?: { type?: string }
  parent?: SimulationScope
  colors?: { primary: string; auxiliary: string }
}

interface EventBus {
  on(event: string | string[], priority: number, listener: (event: { scope: SimulationScope }) => void): void
}

interface Canvas {
  getContainer(): HTMLElement
}

/** Replaces the plugin's `coloredScopes`: the first instance of a run in the accent role (`--dj-accent`, read from the
 *  canvas), the next ones in two neutral greys; child scopes keep their parent's colour. */
export class AccentScopeColors {
  static readonly $inject = ['eventBus', 'canvas']
  private created = 0

  constructor(eventBus: EventBus, private readonly canvas: Canvas) {
    eventBus.on(TOKEN_SIMULATION_SCOPE_CREATED, BEFORE_THE_PLUGIN, ({ scope }) => {
      scope.colors = this.colorsOf(scope)
    })
    eventBus.on(TOKEN_SIMULATION_RUN_CLEARED, BEFORE_THE_PLUGIN, () => {
      this.created = 0
    })
  }

  private colorsOf(scope: SimulationScope): { primary: string; auxiliary: string } {
    if (scope.element?.type === 'bpmn:MessageFlow') return MESSAGE_FLOW_COLORS
    if (scope.parent?.colors) return scope.parent.colors
    const index = this.created++ % (FOLLOWING_COLORS.length + 1)
    if (index > 0) return FOLLOWING_COLORS[index - 1]
    const accent = this.accent()
    return { primary: accent, auxiliary: AccentScopeColors.textOn(accent) }
  }

  // Dark text on a light accent, white on a dark one, as the plugin decides for its own colours.
  private static textOn(color: string): string {
    const rgb = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(normalizeCssColor(color))
    if (!rgb) return '#FFFFFF'
    const [red, green, blue] = rgb.slice(1).map(Number)
    return (red * 299 + green * 587 + blue * 114) / 1000 >= 128 ? '#1F2328' : '#FFFFFF'
  }

  private accent(): string {
    const value = getComputedStyle(this.canvas.getContainer()).getPropertyValue('--dj-accent').trim()
    return value || FALLBACK_ACCENT
  }
}
