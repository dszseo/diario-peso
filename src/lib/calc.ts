/** Cálculos puros: fechas, formato, resumen, agrupación e IMC. Sin dependencias del navegador. */

export interface Entry {
  /** Día local en formato AAAA-MM-DD. Un peso por día. */
  date: string
  kg: number
  updatedAt: number
}

export interface Settings {
  goalKg: number | null
  heightCm: number | null
  /** Si está puesto, el «peso de inicio» es el primer registro desde ese día. */
  startDate: string | null
  /** Alarma si la media de 7 días sube estos kg sobre su mínimo. null = apagada. */
  alarmKg: number | null
  /** Peso que no quieres pasar (mantenimiento). null = sin techo. */
  ceilingKg: number | null
  /** Días que tarda en volver a salir un aviso cerrado con la X. */
  remindDays: number
}

export const REMIND_OPTIONS = [3, 4, 7] as const
export const DEFAULT_SETTINGS: Settings = { goalKg: null, heightCm: null, startDate: null, alarmKg: 1.5, ceilingKg: null, remindDays: 7 }
export const MIN_ALARM = 0.5
export const MAX_ALARM = 10

export const MIN_KG = 20
export const MAX_KG = 400
export const MIN_CM = 100
export const MAX_CM = 250

const DAY_MS = 86_400_000

// ---------- Fechas ----------

export function isDateKey(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

/** Número de día (días desde 1970) de una fecha AAAA-MM-DD, sin líos de horario de verano. */
export function dayNum(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS)
}

export function fromDayNum(n: number): string {
  const t = new Date(n * DAY_MS)
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

export function todayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function asUTCDate(date: string): Date {
  return new Date(dayNum(date) * DAY_MS)
}

const fmtDay = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const fmtDayShort = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fmtMonth = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fmtWeekday = new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'UTC' })

/** «30 nov 2026» (sin el punto que algunos navegadores ponen en «nov.»). */
export function fmtDate(date: string): string {
  return fmtDay.format(asUTCDate(date)).replace(/\./g, '')
}
export function fmtDateShort(date: string): string {
  return fmtDayShort.format(asUTCDate(date)).replace(/\./g, '')
}
export function fmtWeekdayShort(date: string): string {
  return fmtWeekday.format(asUTCDate(date)).replace(/\./g, '')
}
export function fmtMonthYear(date: string): string {
  return fmtMonth.format(asUTCDate(date))
}

// ---------- Números ----------

const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function fmtNum(n: number): string {
  return nf1.format(n)
}
export function fmtKg(n: number): string {
  return `${nf1.format(n)} kg`
}
/** «+0,6 kg», «−1,0 kg» o «0,0 kg». */
export function fmtDiff(n: number): string {
  const r = Math.round(n * 10) / 10
  if (r === 0) return '0,0 kg'
  return `${r > 0 ? '+' : '−'}${nf1.format(Math.abs(r))} kg`
}

/** Lee un peso escrito a mano («119,8», «119.8», « 120 »). Devuelve null si no es válido. */
export function parseKg(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n) || n < MIN_KG || n > MAX_KG) return null
  return Math.round(n * 100) / 100
}

export function parseCm(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (!/^\d{2,3}(\.\d)?$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n) || n < MIN_CM || n > MAX_CM) return null
  return n
}

// ---------- Registros ----------

export function sortAsc(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export interface EntryRow {
  entry: Entry
  /** Diferencia con el registro anterior; null en el primero. */
  diff: number | null
}

/** Filas con su diferencia, de más nuevo a más viejo (como se ven en el historial). */
export function rowsWithDiff(asc: Entry[]): EntryRow[] {
  const rows: EntryRow[] = asc.map((entry, i) => ({
    entry,
    diff: i === 0 ? null : round2(entry.kg - asc[i - 1].kg),
  }))
  return rows.reverse()
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export interface Summary {
  start: Entry
  current: Entry
  change: number
  /** Lo que falta hasta el objetivo (positivo = falta bajar). null sin objetivo. */
  remaining: number | null
  /** 0-1: parte del camino hecha desde el inicio hasta el objetivo. null sin objetivo. */
  progress: number | null
  min: Entry
  max: Entry
  week: number | null
  month: number | null
}

/** Primer registro que cuenta como inicio (el primero de todos o el primero desde startDate). */
export function startEntry(asc: Entry[], startDate: string | null): Entry | null {
  if (!asc.length) return null
  if (startDate) {
    const e = asc.find((x) => x.date >= startDate)
    if (e) return e
  }
  return asc[0]
}

/**
 * Cambio en los últimos `days` días: peso actual menos el último peso apuntado
 * en o antes de ese día. Null si no hay registro tan antiguo.
 */
export function changeOver(asc: Entry[], days: number): number | null {
  if (asc.length < 2) return null
  const last = asc[asc.length - 1]
  const limit = dayNum(last.date) - days
  let ref: Entry | null = null
  for (const e of asc) {
    if (dayNum(e.date) <= limit) ref = e
    else break
  }
  return ref ? round2(last.kg - ref.kg) : null
}

export function summarize(asc: Entry[], s: Settings): Summary | null {
  const start = startEntry(asc, s.startDate)
  if (!start) return null
  const current = asc[asc.length - 1]
  const since = asc.filter((e) => e.date >= start.date)
  let min = since[0]
  let max = since[0]
  for (const e of since) {
    if (e.kg < min.kg) min = e
    if (e.kg > max.kg) max = e
  }
  const goal = s.goalKg
  const remaining = goal == null ? null : round2(current.kg - goal)
  let progress: number | null = null
  if (goal != null && start.kg !== goal) {
    progress = Math.min(1, Math.max(0, (start.kg - current.kg) / (start.kg - goal)))
  }
  return {
    start,
    current,
    change: round2(current.kg - start.kg),
    remaining,
    progress,
    min,
    max,
    week: changeOver(asc, 7),
    month: changeOver(asc, 30),
  }
}

// ---------- Agrupar por semana, mes y año ----------

export type GroupMode = 'S' | 'M' | 'A'

export interface Group {
  key: string
  label: string
  avg: number
  min: number
  max: number
  count: number
  /** Diferencia de la media con la del grupo anterior que tenga datos. */
  diff: number | null
}

/** Lunes de la semana de una fecha. */
export function mondayOf(date: string): string {
  const n = dayNum(date)
  // 1970-01-01 fue jueves: (n + 3) % 7 da 0 para el lunes.
  const dow = (((n + 3) % 7) + 7) % 7
  return fromDayNum(n - dow)
}

function groupKey(date: string, mode: GroupMode): string {
  if (mode === 'S') return mondayOf(date)
  if (mode === 'M') return date.slice(0, 7)
  return date.slice(0, 4)
}

function groupLabel(key: string, mode: GroupMode): string {
  if (mode === 'S') {
    const end = fromDayNum(dayNum(key) + 6)
    return `${fmtDateShort(key)} – ${fmtDate(end)}`
  }
  if (mode === 'M') {
    const l = fmtMonthYear(`${key}-01`)
    return l.charAt(0).toUpperCase() + l.slice(1)
  }
  return key
}

/** Grupos de más nuevo a más viejo. */
export function groupEntries(asc: Entry[], mode: GroupMode): Group[] {
  const map = new Map<string, number[]>()
  for (const e of asc) {
    const k = groupKey(e.date, mode)
    const arr = map.get(k)
    if (arr) arr.push(e.kg)
    else map.set(k, [e.kg])
  }
  const out: Group[] = []
  let prevAvg: number | null = null
  for (const [key, kgs] of map) {
    const avg = round2(kgs.reduce((a, b) => a + b, 0) / kgs.length)
    out.push({
      key,
      label: groupLabel(key, mode),
      avg,
      min: Math.min(...kgs),
      max: Math.max(...kgs),
      count: kgs.length,
      diff: prevAvg == null ? null : round2(avg - prevAvg),
    })
    prevAvg = avg
  }
  return out.reverse()
}

// ---------- IMC (clasificación de la OMS para adultos) ----------

export function bmi(kg: number, heightCm: number): number {
  const m = heightCm / 100
  return Math.round((kg / (m * m)) * 10) / 10
}

export interface BmiBand {
  from: number
  to: number
  label: string
  tone: 'low' | 'ok' | 'warn' | 'high' | 'higher' | 'highest'
}

export const BMI_BANDS: BmiBand[] = [
  { from: 0, to: 18.5, label: 'Bajo peso', tone: 'low' },
  { from: 18.5, to: 25, label: 'Peso normal', tone: 'ok' },
  { from: 25, to: 30, label: 'Sobrepeso', tone: 'warn' },
  { from: 30, to: 35, label: 'Obesidad de grado I', tone: 'high' },
  { from: 35, to: 40, label: 'Obesidad de grado II', tone: 'higher' },
  { from: 40, to: Infinity, label: 'Obesidad de grado III', tone: 'highest' },
]

export function bmiBand(value: number): BmiBand {
  return BMI_BANDS.find((b) => value >= b.from && value < b.to) ?? BMI_BANDS[BMI_BANDS.length - 1]
}

/** Peso que corresponde a un IMC dado con esa altura, redondeado a 0,1 kg. */
export function kgForBmi(value: number, heightCm: number): number {
  const m = heightCm / 100
  return Math.round(value * m * m * 10) / 10
}

// ---------- Puntos de la gráfica ----------

export type ChartGrain = 'dia' | 'semana' | 'mes'

export interface ChartPoint {
  /** Día (número) donde se dibuja: el día del peso o la fecha media de los pesos del grupo. */
  d: number
  kg: number
  count: number
  /** Primer día del grupo (o el día del peso). */
  key: string
}

/** Un punto por peso, o la media por semana/mes para tramos largos. */
export function chartPoints(asc: Entry[], grain: ChartGrain): ChartPoint[] {
  if (grain === 'dia') return asc.map((e) => ({ d: dayNum(e.date), kg: e.kg, count: 1, key: e.date }))
  const map = new Map<string, Entry[]>()
  for (const e of asc) {
    const k = grain === 'semana' ? mondayOf(e.date) : `${e.date.slice(0, 7)}-01`
    const arr = map.get(k)
    if (arr) arr.push(e)
    else map.set(k, [e])
  }
  return [...map].map(([key, es]) => ({
    key,
    d: es.reduce((a, e) => a + dayNum(e.date), 0) / es.length,
    kg: round2(es.reduce((a, e) => a + e.kg, 0) / es.length),
    count: es.length,
  }))
}

/** Semanas si caben (hasta 80 puntos); si no, meses. */
export function chartPointsAuto(asc: Entry[]): { grain: ChartGrain; points: ChartPoint[] } {
  const w = chartPoints(asc, 'semana')
  if (w.length <= 80) return { grain: 'semana', points: w }
  return { grain: 'mes', points: chartPoints(asc, 'mes') }
}

// ---------- Tendencia, ritmo y previsión ----------

/** Media de los pesos de los últimos 7 días (ese día y los 6 anteriores), para cada registro. */
export function trend7(asc: Entry[]): number[] {
  const out: number[] = []
  let from = 0
  let sum = 0
  for (let i = 0; i < asc.length; i++) {
    sum += asc[i].kg
    const d = dayNum(asc[i].date)
    while (dayNum(asc[from].date) < d - 6) {
      sum -= asc[from].kg
      from++
    }
    out.push(round2(sum / (i - from + 1)))
  }
  return out
}

export const RATE_DAYS = 28
/** Ritmo que el sistema de salud británico (NHS) da como seguro: entre 0,5 y 1 kg a la semana. */
export const SAFE_KG_WEEK = 1

export interface Rate {
  /** kg por semana (negativo = bajando). */
  perWeek: number
  /** Peso de la recta en el último día (menos ruido que el último peso suelto). */
  fitted: number
  lastDay: number
  count: number
}

/**
 * Ritmo de las últimas 4 semanas: recta de mínimos cuadrados sobre los pesos de ese tramo.
 * Hace falta al menos 3 pesos que abarquen 10 días o más; si no, null.
 */
export function weeklyRate(asc: Entry[], days = RATE_DAYS): Rate | null {
  if (!asc.length) return null
  const lastDay = dayNum(asc[asc.length - 1].date)
  const win = asc.filter((e) => dayNum(e.date) > lastDay - days)
  if (win.length < 3) return null
  const xs = win.map((e) => dayNum(e.date) - lastDay)
  if (xs[xs.length - 1] - xs[0] < 10) return null
  const ys = win.map((e) => e.kg)
  const n = xs.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    den += (xs[i] - mx) ** 2
  }
  const slope = num / den
  return { perWeek: round2(slope * 7), fitted: round2(my - slope * mx), lastDay, count: n }
}

export type Projection =
  | { kind: 'date'; date: string; weeks: number }
  | { kind: 'reached' }
  | { kind: 'away' }
  | { kind: 'far' }

/** Cuándo se llegaría al objetivo siguiendo el ritmo actual. */
export function projectGoal(rate: Rate, goalKg: number): Projection {
  const gap = goalKg - rate.fitted
  if (Math.abs(gap) < 0.05) return { kind: 'reached' }
  const perDay = rate.perWeek / 7
  if (perDay === 0 || Math.sign(perDay) !== Math.sign(gap)) return { kind: 'away' }
  const daysNeeded = Math.ceil(gap / perDay)
  if (daysNeeded > 3 * 365) return { kind: 'far' }
  return { kind: 'date', date: fromDayNum(rate.lastDay + daysNeeded), weeks: Math.round((daysNeeded / 7) * 10) / 10 }
}

// ---------- Hitos ----------

export interface Milestone {
  kg: number
  label: string
  /** Primer día en que se llegó (desde el inicio). null si aún no. */
  reached: string | null
}

/**
 * Hitos al bajar: cada 5 kg redondos por debajo del peso de inicio hasta el objetivo,
 * y los cambios de franja de IMC si hay altura. Solo para objetivos por debajo del inicio.
 */
export function milestones(asc: Entry[], s: Settings): Milestone[] {
  const start = startEntry(asc, s.startDate)
  if (!start || s.goalKg == null || s.goalKg >= start.kg) return []
  const goal = s.goalKg
  const marks = new Map<number, string>()
  for (let kg = Math.floor((start.kg - 0.01) / 5) * 5; kg > goal; kg -= 5) marks.set(kg, `Bajar de ${kg} kg`)
  if (s.heightCm) {
    for (const b of BMI_BANDS) {
      if (b.from === 0) continue
      // Peso más alto que ya cae en la franja de abajo.
      const kg = Math.round((kgForBmi(b.from, s.heightCm) - 0.1) * 10) / 10
      if (kg < start.kg && kg > goal) {
        const below = BMI_BANDS.find((x) => x.to === b.from)!
        marks.set(kg, `IMC: pasar a «${below.label}»`)
      }
    }
  }
  marks.set(goal, 'Objetivo')
  const since = asc.filter((e) => e.date >= start.date)
  return [...marks]
    .sort((a, b) => b[0] - a[0])
    .map(([kg, label]) => {
      const hit = label.startsWith('Bajar de') ? since.find((e) => e.kg < kg) : since.find((e) => e.kg <= kg)
      return { kg, label, reached: hit ? hit.date : null }
    })
}

// ---------- Avisos: subida, techo, estancamiento y días sin pesarse ----------

export interface Rise {
  /** Cuánto ha subido la media de 7 días desde su mínimo. */
  rise: number
  minKg: number
  minDate: string
  nowKg: number
}

/** Subida de la media de 7 días desde su punto más bajo (desde el inicio). null si no ha subido nada. */
export function riseFromLow(asc: Entry[], startDate: string | null): Rise | null {
  const start = startEntry(asc, startDate)
  if (!start || asc.length < 2) return null
  const t = trend7(asc)
  let minI = -1
  for (let i = 0; i < asc.length; i++) {
    if (asc[i].date < start.date) continue
    if (minI < 0 || t[i] < t[minI]) minI = i
  }
  const last = asc.length - 1
  if (minI < 0 || minI === last) return null
  const rise = round2(t[last] - t[minI])
  if (rise <= 0) return null
  return { rise, minKg: t[minI], minDate: asc[minI].date, nowKg: t[last] }
}

export const STALL_DAYS = 21
/** Bajar menos de esto a la semana durante 3 semanas cuenta como estancado. */
export const STALL_KG_WEEK = 0.15

/** Ritmo de las últimas 3 semanas si estás estancado lejos del objetivo; si no, null. */
export function stall(asc: Entry[], goalKg: number | null): Rate | null {
  if (goalKg == null || !asc.length) return null
  const r = weeklyRate(asc, STALL_DAYS)
  if (!r || r.fitted <= goalKg + 0.5) return null
  return Math.abs(r.perWeek) < STALL_KG_WEEK ? r : null
}

export function daysSinceLast(asc: Entry[], today: string = todayKey()): number | null {
  if (!asc.length) return null
  return dayNum(today) - dayNum(asc[asc.length - 1].date)
}
