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

  it('has no result while an input is empty, and evaluates once every input has a value', () => {
    const simulation = new DecisionSimulation(exampleXml)

    expect(simulation.evaluate({}).result).toBeNull()
    expect(simulation.evaluate({ Season: 'Fall', 'Number of Guests': '' }).result).toBeNull()
    expect(simulation.evaluate({ Season: 'Fall', 'Number of Guests': '0' }).result).not.toBeNull()
  })

  it('evaluates the matching rule and its output, the text coerced to the column\'s type', () => {
    const { result } = new DecisionSimulation(exampleXml).evaluate({ Season: 'Fall', 'Number of Guests': '8' })

    expect(result?.matchedRuleIndices).toEqual([0])
    expect(result?.reportedRuleIndices).toEqual([0])
    expect(result?.outputs).toEqual([{ Dish: 'Spareribs' }])
  })

  it('reports no rule when nothing matches', () => {
    const { result } = new DecisionSimulation(exampleXml).evaluate({ Season: 'Summer', 'Number of Guests': 3 })

    expect(result?.matchedRuleIndices).toEqual([])
    expect(result?.reportedRuleIndices).toEqual([])
    expect(result?.outputs).toEqual([])
  })

  it('separates the reported rule from the other matches under the FIRST hit policy', () => {
    const { result } = new DecisionSimulation(firstHitPolicyXml).evaluate({ OrderTotal: 600 })

    expect(result?.matchedRuleIndices).toEqual([0, 1, 2])
    expect(result?.reportedRuleIndices).toEqual([0])
  })

  it('evaluates a table without inputs at once', () => {
    const noInputsXml = exampleXml.replace(/<input id="Input_Season"[\s\S]*?<\/input>\s*<input id="Input_GuestCount"[\s\S]*?<\/input>/, '')
      .replace(/<inputEntry[^>]*>[\s\S]*?<\/inputEntry>/g, '')

    expect(new DecisionSimulation(noInputsXml).evaluate({}).result?.outputs).toEqual([{ Dish: 'Spareribs' }])
  })

  it('names its outputs', () => {
    expect(new DecisionSimulation(exampleXml).outputs.map(output => output.name)).toEqual(['Dish'])
  })

  describe('with a required decision', () => {
    const dinnerXml = readPublicFile('dinner.dmn')

    it('asks for the required decision\'s inputs instead of the column it answers', () => {
      const simulation = new DecisionSimulation(dinnerXml, 'Decision_Beverages')

      expect(simulation.inputs.map(input => input.label)).toEqual(['Season', 'Number of Guests', 'Guests with children'])
    })

    it('lists the table\'s columns, each with the required decision that answers it', () => {
      const columns = new DecisionSimulation(dinnerXml, 'Decision_Beverages').columns

      expect(columns.map(column => [column.input.id, column.answeredBy])).toEqual([['Input_Dish', 'Decision_Dish'], ['Input_Children', null]])
    })

    it('evaluates the required decision first and hands its value on', () => {
      const run = new DecisionSimulation(dinnerXml, 'Decision_Beverages')
        .evaluate({ season: 'Winter', guestCount: '6', guestsWithChildren: 'false' })

      expect(run.required).toEqual([{ decisionId: 'Decision_Dish', decisionName: 'Dish', value: 'Roastbeef' }])
      expect(run.result?.outputs).toContainEqual({ beverages: 'Bordeaux' })
    })

    // A needs B and C, both need D; B also has a second output that A's column does not name.
    const table = (id: string, inputs: [string, string][], outputs: string[], requires: string[], rows: string[][]) => `
      <decision id="${id}" name="${id}">
        ${requires.map(required => `<informationRequirement><requiredDecision href="#${required}" /></informationRequirement>`).join('')}
        <decisionTable id="T_${id}" hitPolicy="FIRST">
          ${inputs.map(([inputId, expression]) => `<input id="${inputId}"><inputExpression typeRef="string"><text>${expression}</text></inputExpression></input>`).join('')}
          ${outputs.map(name => `<output id="O_${id}_${name}" name="${name}" typeRef="string" />`).join('')}
          ${rows.map(cells => `<rule>${cells.slice(0, inputs.length).map(cell => `<inputEntry><text>${cell}</text></inputEntry>`).join('')}${cells.slice(inputs.length).map(cell => `<outputEntry><text>${cell}</text></outputEntry>`).join('')}</rule>`).join('')}
        </decisionTable>
      </decision>`
    const diamondXml = `<definitions xmlns="https://www.omg.org/spec/DMN/20191111/MODEL/" id="Diamond" name="Diamond" namespace="test">
      ${table('D', [['D_in', 'x']], ['d'], [], [['"1"', '"one"']])}
      ${table('B', [['B_in', 'd']], ['b', 'note'], ['D'], [['"one"', '"b-one"', '"ignored"']])}
      ${table('C', [['C_in', 'd']], ['c'], ['D'], [['"one"', '"c-one"']])}
      ${table('A', [['A_b', 'b'], ['A_c', 'c']], ['a'], ['B', 'C'], [['"b-one"', '"c-one"', '"yes"']])}
    </definitions>`

    it('evaluates a decision two required decisions both need in each of them', () => {
      const simulation = new DecisionSimulation(diamondXml, 'A')

      expect(simulation.columns.map(column => column.answeredBy)).toEqual(['B', 'C'])
      expect(simulation.inputs.map(input => input.expression)).toEqual(['x'])
      const run = simulation.evaluate({ x: '1' })
      expect(run.required.filter(answer => answer.decisionId !== 'D')).toEqual([
        { decisionId: 'B', decisionName: 'B', value: 'b-one' },
        { decisionId: 'C', decisionName: 'C', value: 'c-one' },
      ])
      expect(run.result?.outputs).toEqual([{ a: 'yes' }])
    })

    it('has no result while the required decision matches no rule', () => {
      const run = new DecisionSimulation(dinnerXml, 'Decision_Beverages')
        .evaluate({ season: 'Autumn', guestCount: '6', guestsWithChildren: 'false' })

      expect(run.required).toEqual([{ decisionId: 'Decision_Dish', decisionName: 'Dish', value: null }])
      expect(run.result).toBeNull()
    })
  })
})
