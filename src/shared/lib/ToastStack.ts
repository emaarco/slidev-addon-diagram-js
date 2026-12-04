import { shallowRef } from 'vue'

export type ToastKind = 'success' | 'info' | 'danger'

export interface ToastAction {
  readonly label: string
  run(): void
}

export interface Toast {
  readonly id: number
  readonly kind: ToastKind
  readonly text: string
  // A part of the text set in bold, e.g. the file name.
  readonly emphasis?: string
  readonly action?: ToastAction
}

const MAX_TOASTS = 3
const SHOWN_MS: Record<ToastKind, number> = { success: 2800, info: 2800, danger: 5000 }

/** The workspace's toasts: up to three, newest last; a toast with an action stays until it is closed. */
export class ToastStack {
  readonly toasts = shallowRef<readonly Toast[]>([])
  private nextId = 1
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>()

  show(kind: ToastKind, text: string, options: { emphasis?: string; action?: ToastAction } = {}): void {
    const toast: Toast = { id: this.nextId++, kind, text, ...options }
    const shown = [...this.toasts.value, toast]
    shown.slice(0, -MAX_TOASTS).forEach(dropped => this.forget(dropped.id))
    this.toasts.value = shown.slice(-MAX_TOASTS)
    if (!toast.action) this.timers.set(toast.id, setTimeout(() => this.dismiss(toast.id), SHOWN_MS[kind]))
  }

  dismiss(id: number): void {
    this.forget(id)
    this.toasts.value = this.toasts.value.filter(toast => toast.id !== id)
  }

  // Runs the action and closes its toast.
  act(toast: Toast): void {
    this.dismiss(toast.id)
    toast.action?.run()
  }

  clear(): void {
    this.timers.forEach(timer => clearTimeout(timer))
    this.timers.clear()
    this.toasts.value = []
  }

  private forget(id: number): void {
    clearTimeout(this.timers.get(id))
    this.timers.delete(id)
  }
}
