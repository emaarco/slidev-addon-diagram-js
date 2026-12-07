import { type InjectionKey, type Ref, readonly, ref } from 'vue'

/**
 * The height the bottom-left row of a tile takes at the bottom of the tile (the data pill, a Simulate button), the
 * inset below it included, in layout px; 0 while the row is empty. The tile provides it, each island of the row measures
 * itself into it, and the preview fits the diagram above the tallest.
 */
export class PillRoom {
  static readonly key: InjectionKey<PillRoom> = Symbol('PillRoom')

  private readonly takenHeight = ref(0)
  private readonly takenByIsland = new Map<HTMLElement, number>()
  readonly height: Readonly<Ref<number>> = readonly(this.takenHeight)

  // The island sits in the tile's bottom-left row, a layer over the whole tile: it takes everything from its top down.
  measure(island: HTMLElement): void {
    const tile = island.parentElement
    if (!tile) return
    this.takenByIsland.set(island, Math.max(0, Math.round(tile.clientHeight - island.offsetTop)))
    this.update()
  }

  release(island: HTMLElement): void {
    this.takenByIsland.delete(island)
    this.update()
  }

  private update(): void {
    this.takenHeight.value = Math.max(0, ...this.takenByIsland.values())
  }
}
