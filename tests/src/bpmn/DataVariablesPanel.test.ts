import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DataVariablesPanel } from '../../../src/bpmn/DataVariablesPanel'
import { mountDataSimulationPanel } from './fakeDataSimulationPanel'

afterEach(() => document.body.replaceChildren())

const hostIn = (container: HTMLElement) => container.querySelector<HTMLElement>(':scope > .bds-host')
const panelOf = (host: HTMLElement) => host.shadowRoot!.querySelector<HTMLElement>('.bds-panel')!

describe('DataVariablesPanel', () => {
  it('is none where the data simulation is not mounted', () => {
    const service = (name: string) => { throw new Error(`No provider for "${name}"!`) }

    expect(DataVariablesPanel.find(service)).toBeNull()
    expect(DataVariablesPanel.find(() => ({ panel: {} }))).toBeNull()
  })

  it('finds the package\'s panel, hidden in the canvas', () => {
    const { service, canvasContainer } = mountDataSimulationPanel()

    expect(DataVariablesPanel.find(service)).not.toBeNull()
    expect(panelOf(hostIn(canvasContainer)!).hidden).toBe(true)
  })

  it('follows whether the data simulation runs with data', () => {
    const { service, setEnabled } = mountDataSimulationPanel()
    const variables = DataVariablesPanel.find(service)!

    expect(variables.isEnabled()).toBe(true)
    setEnabled(false)
    expect(variables.isEnabled()).toBe(false)
  })

  it('shows the panel in a box, with the addon\'s sheet after the package\'s, and puts it back on hide', () => {
    const { service, canvasContainer } = mountDataSimulationPanel()
    const variables = DataVariablesPanel.find(service)!
    const box = document.createElement('div')
    const host = hostIn(canvasContainer)!
    const packageSheets = host.shadowRoot!.adoptedStyleSheets.length

    variables.showIn(box)
    expect(hostIn(box)).toBe(host)
    expect(panelOf(host).hidden).toBe(false)
    const sheets = host.shadowRoot!.adoptedStyleSheets
    expect(sheets).toHaveLength(packageSheets + 1)

    variables.hide()
    expect(hostIn(canvasContainer)).toBe(host)
    expect(panelOf(host).hidden).toBe(true)

    variables.showIn(box)
    expect(host.shadowRoot!.adoptedStyleSheets).toHaveLength(packageSheets + 1)
  })

  it('shows the panel again after the package hid it on a switch, while it is in a box', () => {
    const { service, canvasContainer, fire } = mountDataSimulationPanel()
    const variables = DataVariablesPanel.find(service)!
    const host = hostIn(canvasContainer)!

    variables.keepShown()
    expect(panelOf(host).hidden).toBe(true)

    variables.showIn(document.createElement('div'))
    fire('tokenSimulation.toggleMode', { active: true })
    expect(panelOf(host).hidden).toBe(true)
    variables.keepShown()
    expect(panelOf(host).hidden).toBe(false)
  })

  it('drops the package\'s head and position, and gives its tokens the addon\'s roles', () => {
    const sheet = readFileSync(join(__dirname, '../../../src/bpmn/dataVariablesPanel.css'), 'utf8')

    expect(sheet).toMatch(/\.bds-panel-header \{\s*display: none;/)
    expect(sheet).toMatch(/\.bds-panel \{\s*position: absolute;\s*inset: 0;/)
    expect(sheet).toMatch(/:host \{[^}]*--bds-ink: var\(--dj-text\);[^}]*--bds-accent: var\(--dj-accent\);/)
  })
})
