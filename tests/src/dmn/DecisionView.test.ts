import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DecisionData } from '../../../src/dmn/DecisionData'

const exampleXml = readFileSync(resolve(process.cwd(), 'public/example.dmn'), 'utf-8')

describe('DecisionView', () => {
  it('has no run without a decision', () => {
    expect(new DecisionData().workspace.run.value).toBeNull()
  })

  it('has a result only once every input has a value', () => {
    const data = new DecisionData()
    data.tile.open(exampleXml)

    data.update('Season', 'Winter')
    expect(data.tile.run.value).toMatchObject({ result: null })
    expect(data.tile.result.value).toBeNull()

    data.update('Number of Guests', '4')
    expect(data.tile.result.value).toMatchObject({ outputs: [{ Dish: 'Roastbeef' }] })
  })

  it('says why a decision cannot be simulated', () => {
    const view = new DecisionData().tile

    view.open(exampleXml, 'Unknown_Decision')

    expect(view.simulation.value).toBeNull()
    expect(view.error.value).toContain('Unknown_Decision')
  })

  it('reports an evaluation that throws as an error of the run', () => {
    const data = new DecisionData()
    data.tile.open(exampleXml)
    vi.spyOn(data.tile.simulation.value!, 'evaluate').mockImplementation(() => { throw new Error('bad FEEL') })

    data.update('Season', 'Fall')

    expect(data.tile.run.value).toEqual({ error: 'bad FEEL' })
  })

  it('asks to pick a decision and hands the pick on', () => {
    const view = new DecisionData().workspace
    const onPick = vi.fn()
    view.open(exampleXml)

    view.askToPick([{ id: 'Dish', name: 'Dish' }], onPick)
    view.pick('Dish')

    expect(view.simulation.value).toBeNull()
    expect(view.choices.value).toEqual([{ id: 'Dish', name: 'Dish' }])
    expect(onPick).toHaveBeenCalledWith('Dish')
  })

  it('clears the decision, the error and the choices', () => {
    const view = new DecisionData().workspace
    view.open(exampleXml, 'Unknown_Decision')

    view.clear()

    expect([view.simulation.value, view.error.value, view.choices.value]).toEqual([null, null, []])
  })
})
