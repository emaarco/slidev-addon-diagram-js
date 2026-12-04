import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'

enableAutoUnmount(afterEach)

const { shrinkWrapWidth } = vi.hoisted(() => ({ shrinkWrapWidth: vi.fn() }))
vi.mock('../../../../src/shared/lib/utils/shrinkWrapWidth', () => ({ shrinkWrapWidth }))

import DiagramTile from '../../../../src/shared/ui/DiagramTile.vue'

type Tile = { shrinkToDrawnDiagram(bottomInset?: number): Promise<void>, resetToFullWidth(): void }

function mountTile(props: Record<string, unknown> = {}) {
  return mount(DiagramTile, { props, slots: { default: '<div class="live-diagram"></div>' } })
}

describe('DiagramTile.vue', () => {
  beforeEach(() => {
    shrinkWrapWidth.mockReset().mockReturnValue(420)
  })

  it('draws the card at full width by default', async () => {
    const wrapper = mountTile()
    await (wrapper.vm as unknown as Tile).shrinkToDrawnDiagram()

    expect(wrapper.classes()).toContain('diagram-tile--card')
    expect(shrinkWrapWidth).not.toHaveBeenCalled()
    expect((wrapper.element as HTMLElement).style.maxWidth).toBe('')
  })

  it('with frame="none" draws no card and shrinks to the drawn diagram of its preview', async () => {
    const wrapper = mountTile({ frame: 'none' })
    await (wrapper.vm as unknown as Tile).shrinkToDrawnDiagram()

    expect(wrapper.classes()).not.toContain('diagram-tile--card')
    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(shrinkWrapWidth).toHaveBeenCalledWith(wrapper.find('.live-diagram').element, 0)
    expect((wrapper.element as HTMLElement).style.maxWidth).toBe('420px')
  })

  it('hands the room a data pill takes below the diagram to the measurement', async () => {
    const wrapper = mountTile({ frame: 'none' })
    await (wrapper.vm as unknown as Tile).shrinkToDrawnDiagram(30)

    expect(shrinkWrapWidth).toHaveBeenCalledWith(wrapper.find('.live-diagram').element, 30)
  })

  it('keeps its width when the shrunk diagram fills it', async () => {
    const wrapper = mountTile({ frame: 'none' })
    const tile = wrapper.vm as unknown as Tile
    await tile.shrinkToDrawnDiagram()
    shrinkWrapWidth.mockReturnValue(null)
    await tile.shrinkToDrawnDiagram()

    expect((wrapper.element as HTMLElement).style.maxWidth).toBe('420px')
  })

  it('grows to full width again for a new source', async () => {
    const wrapper = mountTile({ frame: 'none' })
    const tile = wrapper.vm as unknown as Tile
    await tile.shrinkToDrawnDiagram()
    tile.resetToFullWidth()
    await wrapper.vm.$nextTick()

    expect((wrapper.element as HTMLElement).style.maxWidth).toBe('')
  })

  it('takes the dark accent with theme="dark"', () => {
    expect(mountTile({ theme: 'dark' }).classes()).toContain('diagram-theme-dark')
    expect(mountTile({ theme: 'dark' }).classes()).toContain('dj-scope')
  })

  describe('styles (jsdom applies no CSS, so the source is checked)', () => {
    const tileStyles = readFileSync('src/shared/ui/DiagramTile.vue', 'utf8')

    it('lets a deck restyle the card or turn it off through public variables', () => {
      expect(tileStyles).toContain('background: var(--diagram-js-tile-background, color-mix(in srgb, currentColor 2.5%, transparent))')
      expect(tileStyles).toContain('border: var(--diagram-js-tile-border, 1px solid color-mix(in srgb, currentColor 13%, transparent))')
      expect(tileStyles).toContain('border-radius: var(--diagram-js-tile-radius, var(--diagram-js-radius, 12px))')
      expect(tileStyles).toContain('box-shadow: var(--diagram-js-tile-shadow, none)')
    })

    it('is a .dj-scope, so its controls take the roles, and knows no deck template', () => {
      expect(tileStyles).toContain('class="diagram-tile dj-scope"')
      expect(tileStyles).toContain("import './diagramRoles.css'")
      expect(tileStyles).not.toMatch(/--miragon-/)
    })
  })
})
