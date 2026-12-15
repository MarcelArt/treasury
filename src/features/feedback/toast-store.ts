import { useSyncExternalStore } from 'react'

export interface ToastAction {
  label: string
  onAction: () => void | Promise<void>
}

export interface Toast {
  id: number
  message: string
  action?: ToastAction
  /** How long it stays; `Infinity` keeps it until replaced or dismissed. */
  durationMs: number
}

export const DEFAULT_TOAST_MS = 4000

let current: Toast | null = null
let nextId = 1
const listeners = new Set<() => void>()

function set(next: Toast | null) {
  current = next
  for (const listener of listeners) listener()
}

/**
 * The app's one toast (DESIGN.md "Toast"), as an external store so any code
 * can show one. Showing a toast replaces the current one. `Toaster` renders
 * it and runs the timer.
 */
export const toast = {
  show({ message, action, durationMs = DEFAULT_TOAST_MS }: Omit<Toast, 'id' | 'durationMs'> & { durationMs?: number }): number {
    const id = nextId++
    set({ id, message, action, durationMs })
    return id
  },

  /** Dismisses toast `id`, or whichever is shown when `id` is left out. */
  dismiss(id?: number): void {
    if (current && (id === undefined || current.id === id)) set(null)
  },

  get(): Toast | null {
    return current
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export function useToast(): Toast | null {
  return useSyncExternalStore(toast.subscribe, toast.get, () => null)
}
