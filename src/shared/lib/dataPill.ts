// One input of the data pill. Numbers and booleans travel as values, text and choices as the text the field shows.
export interface DataField {
  readonly name: string
  readonly label: string
  readonly kind: 'number' | 'boolean' | 'text' | 'choice'
  readonly value?: unknown
  readonly text?: string
  readonly range?: { readonly min: number; readonly max: number; readonly step: number }
  readonly options?: readonly string[]
  // The value differs from what the scenario (or the empty start) set.
  readonly changed: boolean
  readonly invalid?: boolean
  readonly hint?: string
}

export interface DataScenario {
  readonly id: string
  readonly label: string
}
