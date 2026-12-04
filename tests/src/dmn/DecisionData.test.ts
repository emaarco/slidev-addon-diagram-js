import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DecisionData } from '../../../src/dmn/DecisionData'

const exampleXml = readFileSync(resolve(process.cwd(), 'public/example.dmn'), 'utf-8')

describe('DecisionData', () => {
  it('shares its values between the tile\'s and the workspace\'s decision', () => {
    const data = new DecisionData()
    data.tile.open(exampleXml)
    data.workspace.open(exampleXml.replace('"Spareribs"', '"Goulash"'))

    data.update('Season', 'Fall')
    data.update('Number of Guests', 4)

    expect(data.tile.result.value).toMatchObject({ outputs: [{ Dish: 'Spareribs' }] })
    expect(data.workspace.result.value).toMatchObject({ outputs: [{ Dish: 'Goulash' }] })
  })

  it('gives each input its control: a choice among the tested values, true and false, or a field', () => {
    const data = new DecisionData()
    data.tile.open(exampleXml)
    const [season, guests] = data.tile.simulation.value!.inputs
    data.update('Season', 'Fall')

    expect(data.fieldOf(season)).toMatchObject({ name: 'Season', kind: 'choice', text: 'Fall', options: ['Fall', 'Winter', 'Spring'], changed: true })
    expect(data.fieldOf(guests)).toMatchObject({ name: 'Number of Guests', kind: 'number', text: '', changed: false })
    expect(data.fieldOf({ ...guests, typeRef: 'boolean', options: [] })).toMatchObject({ kind: 'choice', options: ['true', 'false'] })
    expect(data.fieldOf({ ...guests, typeRef: 'string', options: [] })).toMatchObject({ kind: 'text' })
    expect(data.fieldOf({ ...season, options: ['Fall', 'Fall","Winter', 'Summer'] }).options).toEqual(['Fall', 'Winter', 'Summer'])

    data.update('Number of Guests', 'many')
    expect(data.fieldOf(guests).invalid).toBe(true)
    data.update('Number of Guests', '12')
    expect(data.fieldOf(guests).invalid).toBe(false)
  })

  it('resets every value', () => {
    const data = new DecisionData()
    data.update('Season', 'Fall')

    data.reset()

    expect(data.values.value).toEqual({})
  })
})
