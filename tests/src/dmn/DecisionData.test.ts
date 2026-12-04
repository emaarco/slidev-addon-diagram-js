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

    expect(data.tile.run.value).toMatchObject({ result: { outputs: [{ Dish: 'Spareribs' }] } })
    expect(data.workspace.run.value).toMatchObject({ result: { outputs: [{ Dish: 'Goulash' }] } })
  })

  it('resets every value', () => {
    const data = new DecisionData()
    data.update('Season', 'Fall')

    data.reset()

    expect(data.values.value).toEqual({})
  })
})
