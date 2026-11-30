import Dexie, { type Table } from 'dexie'
import { signal } from '@preact/signals'
import { DEFAULT_SETTINGS, sortAsc, type Entry, type Settings } from './lib/calc'

interface MetaRow {
  key: string
  value: unknown
}

class PesoDB extends Dexie {
  entries!: Table<Entry, string>
  meta!: Table<MetaRow, string>

  constructor() {
    super('diario-peso')
    this.version(1).stores({
      entries: 'date',
      meta: 'key',
    })
  }
}

export const db = new PesoDB()

/** Todos los registros, de más viejo a más nuevo. La app entera lee de aquí. */
export const entries = signal<Entry[]>([])
export const settings = signal<Settings>(DEFAULT_SETTINGS)
export const lastBackupAt = signal<string | null>(null)
/** Avisos cerrados con la X: id del aviso → primer día (AAAA-MM-DD) en que vuelve a salir. */
export const dismissed = signal<Record<string, string>>({})
export const loaded = signal(false)
export const loadError = signal<string | null>(null)

async function refresh(): Promise<void> {
  entries.value = sortAsc(await db.entries.toArray())
}

export async function load(): Promise<void> {
  try {
    const [rows, s, lb, dis] = await Promise.all([
      db.entries.toArray(),
      db.meta.get('settings'),
      db.meta.get('lastBackupAt'),
      db.meta.get('dismissed'),
    ])
    entries.value = sortAsc(rows)
    settings.value = { ...DEFAULT_SETTINGS, ...((s?.value as Partial<Settings>) ?? {}) }
    lastBackupAt.value = (lb?.value as string | undefined) ?? null
    dismissed.value = (dis?.value as Record<string, string> | undefined) ?? {}
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e)
  } finally {
    loaded.value = true
  }
}

/** Guarda un peso. Si se cambia la fecha al editar, se quita el del día antiguo. */
export async function saveEntry(date: string, kg: number, oldDate?: string): Promise<void> {
  await db.transaction('rw', db.entries, async () => {
    if (oldDate && oldDate !== date) await db.entries.delete(oldDate)
    await db.entries.put({ date, kg, updatedAt: Date.now() })
  })
  await refresh()
}

export async function deleteEntry(date: string): Promise<void> {
  await db.entries.delete(date)
  await refresh()
}

export async function saveSettings(s: Settings): Promise<void> {
  await db.meta.put({ key: 'settings', value: s })
  settings.value = s
}

/** Cierra un aviso hasta el día `until` (no incluido: ese día vuelve a salir). */
export async function dismissUntil(id: string, until: string): Promise<void> {
  const next = { ...dismissed.value, [id]: until }
  await db.meta.put({ key: 'dismissed', value: next })
  dismissed.value = next
}

export async function markBackup(iso: string): Promise<void> {
  await db.meta.put({ key: 'lastBackupAt', value: iso })
  lastBackupAt.value = iso
}

/** Sustituye todos los registros (y los ajustes si vienen) en una sola operación. */
export async function replaceAll(list: Entry[], s: Settings | null): Promise<void> {
  await db.transaction('rw', db.entries, db.meta, async () => {
    await db.entries.clear()
    await db.entries.bulkPut(list)
    if (s) await db.meta.put({ key: 'settings', value: s })
  })
  if (s) settings.value = s
  await refresh()
}
