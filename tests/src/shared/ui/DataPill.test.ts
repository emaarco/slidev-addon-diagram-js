import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import type { DataField } from '../../../../src/shared/lib/dataPill'
import { PillRoom } from '../../../../src/shared/lib/PillRoom'
import DataPill from '../../../../src/shared/ui/DataPill.vue'

enableAutoUnmount(afterEach)

const FIELDS: DataField[] = [
  { name: 'orderTotal', label: 'orderTotal', kind: 'number', value: 1290, range: { min: 0, max: 10000, step: 100 }, changed: false },
  { name: 'creditworthy', label: 'creditworthy', kind: 'boolean', value: true, changed: false },
  { name: 'season', label: 'Season', kind: 'choice', text: 'Fall', options: ['Fall', 'Winter'], changed: true },
  { name: 'customer', label: 'customer', kind: 'text', text: 'Ada', changed: false },
]

function mountPill(props: Record<string, unknown> = {}) {
  return mount(DataPill, { attachTo: document.body, props: { fields: FIELDS, inline: ['creditworthy', 'orderTotal'], ...props } })
}

function inlineNames(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll('.data-pill-var').filter(row => !(row.element as HTMLElement).hidden).map(row => row.attributes('data-name')!)
}

describe('DataPill.vue', () => {
  it('sits in the tile with up to two inputs inline and the rest behind +N', () => {
    const wrapper = mountPill()

    expect(wrapper.classes()).toContain('data-pill--tile')
    expect(inlineNames(wrapper)).toEqual(['creditworthy', 'orderTotal'])
    expect(wrapper.find('.data-pill-more').text()).toBe('+2')
    expect(wrapper.find('.data-pill-more .data-pill-dot').exists()).toBe(true)
  })

  it('shows only the count on a tile when more than two inputs could sit inline', () => {
    const wrapper = mountPill({ inline: ['orderTotal', 'creditworthy', 'season'] })

    expect(inlineNames(wrapper)).toEqual([])
    expect(wrapper.find('.data-pill-more').text()).toContain('4 inputs')
  })

  it('takes up to three inputs inline in the workspace', () => {
    const wrapper = mountPill({ inline: ['orderTotal', 'creditworthy', 'season', 'customer'], placement: 'workspace' })

    expect(wrapper.classes()).toContain('data-pill--workspace')
    expect(inlineNames(wrapper)).toEqual(['orderTotal', 'creditworthy', 'season'])
    expect(wrapper.find('.data-pill-more').text()).toBe('+1')
  })

  it('shows only the count with inline="none"', () => {
    const wrapper = mountPill({ inline: 'none' })

    expect(wrapper.find('.data-pill-var').exists()).toBe(false)
    expect(wrapper.find('.data-pill-more').text()).toContain('4 inputs')
  })

  it('expands into a drawer of label-left rows with every input; Reset only once a value changed', async () => {
    const wrapper = mountPill()

    await wrapper.find('.data-pill-more').trigger('click')

    expect(wrapper.find('.data-pill').exists()).toBe(false)
    const rows = wrapper.findAll('.data-pill-drawer .data-pill-row')
    expect(rows.map(row => row.attributes('data-name'))).toEqual(['orderTotal', 'creditworthy', 'season', 'customer'])
    expect(rows.filter(row => row.find('.data-pill-dot').exists()).map(row => row.attributes('data-name'))).toEqual(['season'])
    expect(wrapper.find('.data-pill-reset').text()).toBe('Reset')

    await wrapper.setProps({ fields: FIELDS.map(field => ({ ...field, changed: false })) })
    expect(wrapper.find('.data-pill-reset').exists()).toBe(false)
  })

  it('emits each edit, the reset and the chosen scenario', async () => {
    const wrapper = mountPill({ scenarios: [{ id: '', label: 'No data' }, { id: 'small', label: 'Small order' }], scenarioId: 'small' })

    await wrapper.find('input[name="creditworthy"]').setValue(false)
    await wrapper.find('input[name="orderTotal"]').setValue('2000')
    await wrapper.find('select[aria-label="Scenario"]').setValue('')
    await wrapper.find('.data-pill-more').trigger('click')
    await wrapper.find('.data-pill-drawer input[name="season"]').setValue('Winter')
    await wrapper.find('.data-pill-drawer input[name="customer"]').setValue('Grace')
    await wrapper.find('.data-pill-reset').trigger('click')

    expect(wrapper.emitted('update')).toEqual([['creditworthy', false], ['orderTotal', 2000], ['season', 'Winter'], ['customer', 'Grace']])
    expect(wrapper.emitted('scenario')).toEqual([['']])
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })

  it('closes the drawer on Esc before anything else sees the key, and on the chevron', async () => {
    const wrapper = mountPill()
    await wrapper.find('.data-pill-more').trigger('click')
    let reachedDocument = false
    const listener = () => { reachedDocument = true }
    document.addEventListener('keydown', listener)

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.data-pill-drawer').exists()).toBe(false)
    expect(reachedDocument).toBe(false)
    document.removeEventListener('keydown', listener)

    await wrapper.find('.data-pill-more').trigger('click')
    await wrapper.find('.data-pill-collapse').trigger('click')
    expect(wrapper.find('.data-pill-drawer').exists()).toBe(false)
  })

  it('closes the drawer on Esc from one of its inputs, but leaves Esc in a dialog opened over it to that dialog', async () => {
    const wrapper = mountPill()
    await wrapper.find('.data-pill-more').trigger('click')
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    dialog.append(document.createElement('button'))
    document.body.append(dialog)

    dialog.firstElementChild!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.data-pill-drawer').exists()).toBe(true)
    dialog.remove()

    wrapper.find('.data-pill-drawer input[name="customer"]').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.data-pill-drawer').exists()).toBe(false)
  })

  it('closes the drawer when the focus moves on to something outside it', async () => {
    const wrapper = mountPill()
    await wrapper.find('.data-pill-more').trigger('click')
    const outside = document.createElement('button')
    document.body.append(outside)

    await wrapper.find('.data-pill-drawer input[name="customer"]').trigger('focusout', { relatedTarget: wrapper.find('.data-pill-reset').element })
    expect(wrapper.find('.data-pill-drawer').exists()).toBe(true)
    await wrapper.find('.data-pill-drawer input[name="customer"]').trigger('focusout', { relatedTarget: outside })
    expect(wrapper.find('.data-pill-drawer').exists()).toBe(false)
    outside.remove()
  })

  it('lets Esc pass while the drawer is closed', () => {
    mountPill()
    let reachedDocument = false
    const listener = () => { reachedDocument = true }
    document.addEventListener('keydown', listener)

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

    expect(reachedDocument).toBe(true)
    document.removeEventListener('keydown', listener)
  })

  it('shows nothing without inputs, scenarios or a note', () => {
    expect(mountPill({ fields: [] }).find('.data-pill').exists()).toBe(false)
  })

  it('reports a problem with the data in the pill', () => {
    expect(mountPill({ notice: 'Failed to load the scenarios' }).find('.data-pill-notice').text()).toBe('Failed to load the scenarios')
  })

  describe('measuring the room', () => {
    const CONTROL_WIDTH = 120
    let remeasure: () => void = () => {}

    // jsdom lays nothing out: each inline control is 120px wide, the collapsed pill is as wide as its parts.
    function layOut(): void {
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
        if (this.classList.contains('data-pill-var')) return CONTROL_WIDTH
        if (this.classList.contains('data-pill')) return 60 + this.querySelectorAll('.data-pill-var').length * CONTROL_WIDTH
        return 40
      })
      vi.stubGlobal('ResizeObserver', class {
        constructor(callback: () => void) { remeasure = callback }
        observe() {}
        disconnect() {}
      })
    }

    // `room` is the width the row leaves the pill's anchor.
    async function mountInTile(room: { width: number }, props: Record<string, unknown> = {}) {
      const wrapper = mount(DataPill, { attachTo: document.body, props: { fields: FIELDS, inline: ['orderTotal', 'creditworthy'], ...props } })
      Object.defineProperty(wrapper.element, 'clientWidth', { get: () => room.width })
      Object.defineProperty(wrapper.element.parentElement!, 'clientHeight', { get: () => 300 })
      remeasure()
      await flushPromises()
      return wrapper
    }

    afterEach(() => {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    })

    it('shows the inline controls on a tile only when all of them fit, else only the count', async () => {
      layOut()
      const tile = { width: 300 }
      const wrapper = await mountInTile(tile)
      expect(inlineNames(wrapper)).toEqual([])
      expect(wrapper.find('.data-pill-more').text()).toBe('4 inputs')

      tile.width = 600
      remeasure()
      await flushPromises()

      expect(inlineNames(wrapper)).toEqual(['orderTotal', 'creditworthy'])
    })

    it('keeps the inline controls that fit in the workspace and counts the others', async () => {
      layOut()
      const wrapper = await mountInTile({ width: 300 }, { placement: 'workspace' })

      expect(inlineNames(wrapper)).toEqual(['orderTotal'])
      expect(wrapper.find('.data-pill-more').text()).toBe('+3')
    })

    it('is never wider than the room the row leaves it, and its drawer never reaches the Open button', async () => {
      layOut()
      // The anchor's bottom is 212px down the tile (a 220px tile, its 8px inset).
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
        return this.classList.contains('data-pill-anchor') ? 190 : 0
      })
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
        return this.classList.contains('data-pill-anchor') ? 22 : 0
      })
      const wrapper = await mountInTile({ width: 384 })

      const style = (wrapper.element as HTMLElement).style
      expect(style.getPropertyValue('--data-pill-room')).toBe('384px')
      expect(style.getPropertyValue('--data-pill-room-height')).toBe('174px')
    })

    describe('telling the tile the room it takes', () => {
      // The collapsed pill, 22px high, 8px above the bottom edge of the 300px tile.
      let anchorTop = 270

      async function mountWithRoom(room: PillRoom, props: Record<string, unknown> = {}) {
        const wrapper = mount(DataPill, {
          attachTo: document.body,
          props: { fields: FIELDS, inline: ['orderTotal', 'creditworthy'], ...props },
          global: { provide: { [PillRoom.key as symbol]: room } },
        })
        Object.defineProperty(wrapper.element, 'clientWidth', { get: () => 600 })
        Object.defineProperty(wrapper.element.parentElement!, 'clientHeight', { get: () => 300 })
        remeasure()
        await flushPromises()
        return wrapper
      }

      beforeEach(() => {
        anchorTop = 270
        vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
          return this.classList.contains('data-pill-anchor') ? anchorTop : 0
        })
      })

      it('takes its height and the inset below it from the bottom of the tile', async () => {
        layOut()
        const room = new PillRoom()
        await mountWithRoom(room)

        expect(room.height.value).toBe(30)
      })

      it('keeps the room of the collapsed pill while its drawer is open over the diagram', async () => {
        layOut()
        const room = new PillRoom()
        const wrapper = await mountWithRoom(room, { inline: 'none' })

        await wrapper.find('.data-pill-more').trigger('click')
        anchorTop = 120
        remeasure()
        await flushPromises()

        expect(wrapper.find('.data-pill-drawer').exists()).toBe(true)
        expect(room.height.value).toBe(30)
      })

      it('gives the room back when it is gone', async () => {
        layOut()
        const room = new PillRoom()
        const wrapper = await mountWithRoom(room)
        await wrapper.setProps({ fields: [] })
        expect(room.height.value).toBe(0)

        await wrapper.setProps({ fields: FIELDS })
        Object.defineProperty(wrapper.element, 'clientWidth', { get: () => 600 })
        remeasure()
        await flushPromises()
        expect(room.height.value).toBe(30)

        wrapper.unmount()
        expect(room.height.value).toBe(0)
      })

      it('takes no room in the workspace', async () => {
        layOut()
        const room = new PillRoom()
        await mountWithRoom(room, { placement: 'workspace' })

        expect(room.height.value).toBe(0)
      })
    })

    it('waits for a width instead of hiding every control while the slide is not laid out', async () => {
      layOut()
      const tile = { width: 0 }
      const wrapper = await mountInTile(tile)
      expect(inlineNames(wrapper)).toEqual(['orderTotal', 'creditworthy'])

      tile.width = 880
      remeasure()
      await flushPromises()

      expect(inlineNames(wrapper)).toEqual(['orderTotal', 'creditworthy'])
    })

    it('shows unset controls inline as empty controls', async () => {
      layOut()
      const unset = FIELDS.map(field => ({ ...field, value: undefined, text: undefined }))
      const wrapper = await mountInTile({ width: 880 }, { fields: unset })

      expect((wrapper.find('input[name="orderTotal"]').element as HTMLInputElement).value).toBe('')
      expect((wrapper.find('input[name="creditworthy"]').element as HTMLInputElement).indeterminate).toBe(true)
    })
  })
})
