import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { OutlineEntry } from '../../../../../src/shared/lib/notation'
import WorkspaceOutline from '../../../../../src/shared/ui/workspace/WorkspaceOutline.vue'

const ENTRIES: OutlineEntry[] = [
  { id: 'Start', label: 'Order received', group: 'Events' },
  { id: 'Check', label: 'Check credit', group: 'Tasks' },
  { id: 'Ship', label: 'Ship order', group: 'Tasks' },
]

// A diagram with more entries than the outline opens at once.
const MANY: OutlineEntry[] = [
  ...ENTRIES,
  ...Array.from({ length: 30 }, (_, index) => ({ id: `Task_${index}`, label: `Task ${index}`, group: 'Tasks' })),
]

function mountOutline(props: Partial<{ entries: OutlineEntry[]; currentId: string | null; focusFilter: boolean }> = {}) {
  return mount(WorkspaceOutline, {
    attachTo: document.body,
    props: { entries: ENTRIES, currentId: null, shortcut: '⌘K', ...props },
  })
}

const rows = (wrapper: ReturnType<typeof mountOutline>) => wrapper.findAll('.workspace-outline-row').map(row => row.text())

describe('WorkspaceOutline.vue', () => {
  it('groups the entries and opens every group of a small diagram', () => {
    const wrapper = mountOutline()

    expect(wrapper.findAll('.workspace-outline-head').map(head => head.text())).toEqual(['Events 1', 'Tasks 2'])
    expect(rows(wrapper)).toEqual(['Order received', 'Check credit', 'Ship order'])
    wrapper.unmount()
  })

  it('opens only the group of the selection on a large diagram, and a group on a click', async () => {
    const wrapper = mountOutline({ entries: MANY, currentId: 'Start' })
    expect(rows(wrapper)).toEqual(['Order received'])

    await wrapper.findAll('.workspace-outline-head')[1].trigger('click')

    expect(rows(wrapper)).toHaveLength(33)
    wrapper.unmount()
  })

  it('marks the current element, hints on hover and reveals on a click', async () => {
    const wrapper = mountOutline({ currentId: 'Check' })
    const check = wrapper.findAll('.workspace-outline-row')[1]

    expect(check.classes()).toContain('is-current')
    await check.trigger('mouseenter')
    await check.trigger('click')
    await wrapper.find('.workspace-outline').trigger('mouseleave')

    expect(wrapper.emitted('hint')).toEqual([['Check'], [null]])
    expect(wrapper.emitted('reveal')).toEqual([['Check']])
    wrapper.unmount()
  })

  it('filters by name or id and reveals the first match on Enter', async () => {
    const wrapper = mountOutline({ focusFilter: true })
    const filter = wrapper.find('input')
    expect(document.activeElement).toBe(filter.element)

    await filter.setValue('ship')
    expect(rows(wrapper)).toEqual(['Ship orderTasks'])
    await filter.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('reveal')).toEqual([['Ship']])

    await filter.setValue('teapot')
    expect(wrapper.find('.workspace-outline-none').text()).toBe('Nothing matches "teapot"')
    wrapper.unmount()
  })
})
