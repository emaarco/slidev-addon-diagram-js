import type { ExploreDirection } from '@miragon/wardley-renderer'

/**
 * One click of a map walk: reveal what a shown component needs (`dependencies`) or what needs it
 * (`dependents`), one level or with `chain` the whole chain, or show the whole map with `'all'`.
 */
export type ExploreStep =
  | { readonly from: string, readonly reveal: ExploreDirection, readonly chain?: boolean }
  | 'all'
