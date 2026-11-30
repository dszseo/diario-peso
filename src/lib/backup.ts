import {
  DEFAULT_SETTINGS,
  isDateKey,
  MAX_ALARM,
  MAX_CM,
  MAX_KG,
  MIN_ALARM,
  MIN_CM,
  MIN_KG,
  REMIND_OPTIONS,
  sortAsc,
  type Entry,
  type Settings,
} from './calc'

export const BACKUP_APP = 'diario-peso'
export const BACKUP_VERSION = 1

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  entries: { date: string; kg: number }[]
  settings: Settings
}

export function buildBackup(entries: Entry[], settings: Settings, now = new Date()): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    entries: sortAsc(entries).map((e) => ({ date: e.date, kg: e.kg })),
    settings,
  }
}

export interface ParsedBackup {
  entries: Entry[]
  settings: Settings | null
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** Valida una copia. Lanza Error con un mensaje claro si algo no cuadra (no se carga nada a medias). */
export function parseBackup(text: string, now = Date.now()): ParsedBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('El archivo no es una copia válida (no se puede leer).')
  }
  if (!raw || typeof raw !== 'object') throw new Error('El archivo no es una copia válida.')
  const o = raw as Record<string, unknown>
  if (o.app !== BACKUP_APP) throw new Error('Este archivo no es una copia del Diario de peso.')
  if (!isNum(o.version) || o.version > BACKUP_VERSION) {
    throw new Error('La copia es de una versión más nueva de la app. Actualiza la app y prueba otra vez.')
  }
  if (!Array.isArray(o.entries)) throw new Error('La copia no trae la lista de pesos.')

  const byDate = new Map<string, Entry>()
  o.entries.forEach((item, i) => {
    const r = (item ?? {}) as Record<string, unknown>
    if (!isDateKey(r.date)) throw new Error(`El registro ${i + 1} tiene una fecha que no vale.`)
    if (!isNum(r.kg) || r.kg < MIN_KG || r.kg > MAX_KG) {
      throw new Error(`El registro del ${r.date} tiene un peso que no vale.`)
    }
    byDate.set(r.date, { date: r.date, kg: Math.round(r.kg * 100) / 100, updatedAt: now })
  })

  let settings: Settings | null = null
  if (o.settings && typeof o.settings === 'object') {
    const s = o.settings as Record<string, unknown>
    settings = {
      goalKg: isNum(s.goalKg) && s.goalKg >= MIN_KG && s.goalKg <= MAX_KG ? s.goalKg : DEFAULT_SETTINGS.goalKg,
      heightCm: isNum(s.heightCm) && s.heightCm >= MIN_CM && s.heightCm <= MAX_CM ? s.heightCm : DEFAULT_SETTINGS.heightCm,
      startDate: isDateKey(s.startDate) ? s.startDate : DEFAULT_SETTINGS.startDate,
      alarmKg:
        s.alarmKg === null ? null : isNum(s.alarmKg) && s.alarmKg >= MIN_ALARM && s.alarmKg <= MAX_ALARM ? s.alarmKg : DEFAULT_SETTINGS.alarmKg,
      ceilingKg: isNum(s.ceilingKg) && s.ceilingKg >= MIN_KG && s.ceilingKg <= MAX_KG ? s.ceilingKg : DEFAULT_SETTINGS.ceilingKg,
      remindDays: isNum(s.remindDays) && (REMIND_OPTIONS as readonly number[]).includes(s.remindDays) ? s.remindDays : DEFAULT_SETTINGS.remindDays,
    }
  }
  return { entries: sortAsc([...byDate.values()]), settings }
}

export interface MergePlan {
  added: number
  changed: number
  same: number
  merged: Entry[]
}

/** Junta lo que hay con lo de la copia: si un día está en los dos, gana la copia. */
export function planMerge(existing: Entry[], incoming: Entry[]): MergePlan {
  const map = new Map(existing.map((e) => [e.date, e]))
  let added = 0
  let changed = 0
  let same = 0
  for (const e of incoming) {
    const old = map.get(e.date)
    if (!old) added++
    else if (old.kg !== e.kg) changed++
    else same++
    map.set(e.date, old && old.kg === e.kg ? old : e)
  }
  return { added, changed, same, merged: sortAsc([...map.values()]) }
}
