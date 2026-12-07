import panelStyles from './dataVariablesPanel.css?inline'
import { optionalService } from './utils/optionalService'

type ServiceLookup = (name: string) => unknown

// The parts of the data simulation's VariablesPanel this class uses. The package keeps the panel in a private field
// and opens it from the token simulation's palette, which the addon hides.
interface VariablesPanel {
  readonly element: HTMLElement
  toggle(shown: boolean): void
}

interface Canvas {
  getContainer(): HTMLElement
}

/**
 * The data simulation's Variables panel (its instance, variables and issues), opened from the addon's controls instead
 * of the hidden palette. While shown it lives in the controls' panel box: its shadow host moves there, gets a sheet that
 * drops the package's own head and position, and goes back into the canvas when the box closes.
 */
export class DataVariablesPanel {
  private shownIn: HTMLElement | null = null
  private styled = false

  private constructor(
    private readonly panel: VariablesPanel,
    private readonly canvas: Canvas,
    private readonly dataSimulation: { isEnabled(): boolean },
  ) {}

  // Null where the data simulation is not mounted, or its panel is not what this class knows.
  static find(service: ServiceLookup): DataVariablesPanel | null {
    const panel = (optionalService(service, 'dataSimulationPanel') as { panel?: Partial<VariablesPanel> } | null)?.panel
    if (!(panel?.element instanceof HTMLElement) || typeof panel.toggle !== 'function') return null
    if (!(panel.element.getRootNode() instanceof ShadowRoot)) return null
    return new DataVariablesPanel(panel as VariablesPanel, service('canvas') as Canvas, service('dataSimulation') as { isEnabled(): boolean })
  }

  // The data pill switches the data simulation off ("No data"); off, the store keeps no instance.
  isEnabled(): boolean {
    return this.dataSimulation.isEnabled()
  }

  showIn(container: HTMLElement): void {
    const host = this.host()
    this.addStyles(host.shadowRoot!)
    container.append(host)
    this.shownIn = container
    this.panel.toggle(true)
  }

  // The package hides its panel whenever the simulation switches on or off; a box that still shows it shows it again.
  keepShown(): void {
    if (this.shownIn) this.panel.toggle(true)
  }

  hide(): void {
    if (!this.shownIn) return
    this.shownIn = null
    this.panel.toggle(false)
    this.canvas.getContainer().append(this.host())
  }

  private host(): HTMLElement {
    return (this.panel.element.getRootNode() as ShadowRoot).host as HTMLElement
  }

  // After the package's sheet, so the same specificity wins; the same feature check as the package's.
  private addStyles(root: ShadowRoot): void {
    if (this.styled) return
    this.styled = true
    if ('adoptedStyleSheets' in root && 'replaceSync' in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(panelStyles)
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
    } else {
      const style = document.createElement('style')
      style.textContent = panelStyles
      root.append(style)
    }
  }
}
