import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import { DecisionData } from '../../../../src/dmn/DecisionData'
import { DecisionSimulation } from '../../../../src/dmn/DecisionSimulation'
import DecisionInputs from '../../../../src/dmn/ui/DecisionInputs.vue'

const exampleXml = readFileSync(resolve(process.cwd(), 'public/example.dmn'), 'utf-8')

describe('DecisionInputs.vue', () => {
  function mountInputs() {
    const data = new DecisionData()
    const wrapper = mount(DecisionInputs, { props: { data, simulation: new DecisionSimulation(exampleXml) } })
    return { data, wrapper }
  }

  it('stores a typed value under its variable, a number field\'s as a number', async () => {
    const { data, wrapper } = mountInputs()

    await wrapper.find('input[type="text"]').setValue('Fall')
    await wrapper.find('input[type="number"]').setValue('8')

    expect(data.values.value).toEqual({ 'Season': 'Fall', 'Number of Guests': 8 })
  })

  it('stores an emptied number field as no value', async () => {
    const { data, wrapper } = mountInputs()
    await wrapper.find('input[type="number"]').setValue('8')

    await wrapper.find('input[type="number"]').setValue('')

    expect(data.values.value['Number of Guests']).toBe('')
  })

  it('shows the shared values', async () => {
    const { data, wrapper } = mountInputs()

    data.update('Season', 'Winter')
    await wrapper.vm.$nextTick()

    expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('Winter')
  })
})
