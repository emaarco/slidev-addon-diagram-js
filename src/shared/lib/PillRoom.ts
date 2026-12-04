import { type InjectionKey, type Ref, readonly, ref } from 'vue'

/**
 * The height a tile's data pill takes at the bottom of the tile, the inset below it included, in layout px; 0 while the
 * tile shows no pill. The tile provides it, its pill measures itself into it, and the preview fits the diagram above.
 */
export class PillRoom {
  static readonly key: InjectionKey<PillRoom> = Symbol('PillRoom')

  private readonly takenHeight = ref(0)
  readonly height: Readonly<Ref<number>> = readonly(this.takenHeight)

  // The pill's anchor sits at the bottom of its parent, the tile's preview: it takes everything from its top down.
  measure(anchor: HTMLElement): void {
    const tile = anchor.parentElement
    if (!tile) return
    this.takenHeight.value = Math.max(0, Math.round(tile.clientHeight - anchor.offsetTop))
  }

  release(): void {
    this.takenHeight.value = 0
  }
}
