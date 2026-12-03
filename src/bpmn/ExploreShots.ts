import type { ExploreStep } from './ExploreStep'

/** The shots of a walk through a process, one per slide click; before the first click it shows the whole process. */
export class ExploreShots {
  constructor(private readonly steps: readonly ExploreStep[]) {}

  get clicks(): number {
    return this.steps.length
  }

  // The step of slide click `click`; a slide may have more clicks than steps, then the last step stays.
  at(click: number): ExploreStep {
    const shown = Math.min(click, this.steps.length)
    return shown > 0 ? this.steps[shown - 1] : 'all'
  }
}
