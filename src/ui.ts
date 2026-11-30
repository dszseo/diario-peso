import { signal } from '@preact/signals'

/** Ventana para apuntar o corregir un peso. */
export type EntryDialogState = { mode: 'add' } | { mode: 'edit'; date: string } | null
export const entryDialog = signal<EntryDialogState>(null)

/** Hito recién conseguido (se enseña una ventana para celebrarlo). */
export const celebrate = signal<{ label: string; kg: number } | null>(null)
