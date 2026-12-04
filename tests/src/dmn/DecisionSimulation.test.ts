import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DecisionSimulation } from '../../../src/dmn/DecisionSimulation'

const readPublicFile = (path: string) => readFileSync(resolve(process.cwd(), 'public', path), 'utf-8')
const exampleXml = readPublicFile('example.dmn')
const firstHitPolicyXml = readPublicFile('hit-policies/first.dmn')

describe('DecisionSimulation', () => {
  it('exposes the decision-table inputs of the parsed model', () => {
    const simulation = new DecisionSimulation(exampleXml)

    expect(simulation.inputs.map(input => input.label)).toEqual(['Season', 'Number of Guests'])
    expect(simulation.inputs[0].options).toEqual(['Fall', 'Winter', 'Spring'])
    expect(simulation.inputs[1].typeRef).toBe('integer')
  })

  it('selects the decision by id', () => {
    const simulation = new DecisionSimulation(exampleXml, 'Decision_Dish')
    expect(simulation.inputs).toHaveLength(2)
  })

  it('throws for an unknown decision id', () => {
    expect(() => new DecisionSimulation(exampleXml, 'Unknown_Decision')).toThrow('Unknown_Decision')
  })

  it('keys an input by its variable, else by its label', () => {
    const [season] = new DecisionSimulation(exampleXml).inputs

    expect(DecisionSimulation.keyOf(season)).toBe('Season')
    expect(DecisionSimulation.keyOf({ ...season, expression: '', label: 'Time of year' })).toBe('Time of year')
  })

  it('evaluates an empty input as no value: a catch-all entry matches it, a concrete test does not', () => {
    const catchAllSeasonXml = exampleXml.replace('<text>"Spring"</text>', '<text></text>')

    expect(new DecisionSimulation(catchAllSeasonXml).evaluate({ 'Number of Guests': 6 }).outputs).toEqual([{ Dish: 'Stew' }])
    expect(new DecisionSimulation(exampleXml).evaluate({ Season: '', 'Number of Guests': 6 }).matchedRuleIndices).toEqual([])
  })

  it('evaluates the matching rule and its output', () => {
    const result = new DecisionSimulation(exampleXml).evaluate({ Season: 'Fall', 'Number of Guests': '8' })

    expect(result.matchedRuleIndices).toEqual([0])
    expect(result.reportedRuleIndices).toEqual([0])
    expect(result.outputs).toEqual([{ Dish: 'Spareribs' }])
  })

  it('reports no rule when nothing matches', () => {
    const result = new DecisionSimulation(exampleXml).evaluate({ Season: 'Summer', 'Number of Guests': 3 })

    expect(result.matchedRuleIndices).toEqual([])
    expect(result.reportedRuleIndices).toEqual([])
    expect(result.outputs).toEqual([])
  })

  it('separates the reported rule from the other matches under the FIRST hit policy', () => {
    const result = new DecisionSimulation(firstHitPolicyXml).evaluate({ OrderTotal: 600 })

    expect(result.matchedRuleIndices).toEqual([0, 1, 2])
    expect(result.reportedRuleIndices).toEqual([0])
  })
})
