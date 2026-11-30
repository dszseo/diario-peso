import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { chartPoints, chartPointsAuto, trend7, dayNum, fmtDate, fmtDateShort, fmtDiff, fmtKg, fmtMonthYear, fromDayNum, todayKey, type ChartGrain, type ChartPoint, type Entry } from '../lib/calc'

export type Range = '1M' | '3M' | '6M' | '1A' | 'Todo'
export const RANGES: Range[] = ['1M', '3M', '6M', '1A', 'Todo']
const RANGE_DAYS: Record<Range, number | null> = { '1M': 30, '3M': 91, '6M': 182, '1A': 365, Todo: null }
// En tramos largos, una media por semana: con pesos diarios, un punto por peso se amontona.
const LONG: Range[] = ['6M', '1A', 'Todo']

const H = 280
const PAD = { top: 16, right: 14, bottom: 28, left: 44 }
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

/** Elige un paso «redondo» para el eje del peso (unas 5 líneas). */
function niceStep(span: number): number {
  const target = span / 5
  for (const s of [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50]) if (s >= target) return s
  return 100
}

interface Tick {
  x: number
  label: string
}

/** Marcas del eje de fechas: por semanas en tramos cortos y por meses en los largos. */
function dateTicks(d0: number, d1: number, width: number, xOf: (d: number) => number): Tick[] {
  const span = d1 - d0
  const maxTicks = Math.max(2, Math.floor(width / 64))
  const out: Tick[] = []
  if (span <= 45) {
    const step = Math.ceil(span / maxTicks / 7) * 7 || 7
    // Empieza en el primer lunes del tramo.
    const dow = (((d0 + 3) % 7) + 7) % 7 // 0 = lunes
    for (let d = d0 + ((7 - dow) % 7); d <= d1; d += step) {
      const k = fromDayNum(d)
      out.push({ x: xOf(d), label: `${Number(k.slice(8))} ${MESES[Number(k.slice(5, 7)) - 1]}` })
    }
    return out
  }
  const months: number[] = []
  const start = fromDayNum(d0)
  let y = Number(start.slice(0, 4))
  let m = Number(start.slice(5, 7))
  for (;;) {
    m++
    if (m > 12) {
      m = 1
      y++
    }
    const d = dayNum(`${y}-${String(m).padStart(2, '0')}-01`)
    if (d > d1) break
    months.push(d)
  }
  const every = Math.max(1, Math.ceil(months.length / maxTicks))
  const showYear = span > 300
  months.forEach((d, i) => {
    if (i % every) return
    const k = fromDayNum(d)
    const mes = MESES[Number(k.slice(5, 7)) - 1]
    out.push({ x: xOf(d), label: showYear ? `${mes} ${k.slice(2, 4)}` : mes })
  })
  return out
}

export function WeightChart({ all, goalKg, ceilingKg = null, range }: { all: Entry[]; goalKg: number | null; ceilingKg?: number | null; range: Range }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  const [sel, setSel] = useState<number | null>(null)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const days = RANGE_DAYS[range]
  const today = dayNum(todayKey())
  const visible = useMemo(() => {
    if (days == null) return all
    const from = today - days
    return all.filter((e) => dayNum(e.date) >= from)
  }, [all, days, today])

  const { grain, points: pts } = useMemo((): { grain: ChartGrain; points: ChartPoint[] } => {
    if (!LONG.includes(range)) return { grain: 'dia', points: chartPoints(visible, 'dia') }
    return chartPointsAuto(visible)
  }, [visible, range])

  // Media de 7 días de cada peso (calculada con todos, para que el principio del tramo también la tenga).
  const trendByDate = useMemo(() => {
    const t = trend7(all)
    return new Map(all.map((e, i) => [e.date, t[i]]))
  }, [all])

  // Al cambiar de tramo o añadir un peso, se marca el último.
  useEffect(() => setSel(null), [range, all])

  if (!visible.length) {
    return (
      <div class="chart-empty" ref={wrap}>
        {all.length ? 'No hay pesos en este periodo.' : 'Apunta tu primer peso con el botón +.'}
      </div>
    )
  }

  let d0 = days == null ? pts[0].d : today - days
  let d1 = days == null ? pts[pts.length - 1].d : today
  if (d1 - d0 < 6) {
    d0 = d1 - 6
  }
  if (days == null) d1 = Math.max(d1, d0 + 6)

  let lo = Math.min(...pts.map((p) => p.kg))
  let hi = Math.max(...pts.map((p) => p.kg))
  // El objetivo entra en la escala solo si está cerca; si no, aplastaría la línea.
  const goalNear = goalKg != null && goalKg >= lo - (hi - lo) * 0.6 - 1 && goalKg <= hi + (hi - lo) * 0.6 + 1
  if (goalNear && goalKg != null) {
    lo = Math.min(lo, goalKg)
    hi = Math.max(hi, goalKg)
  }
  // El techo se enseña si cae cerca de los datos (como el objetivo).
  const ceilNear = ceilingKg != null && ceilingKg >= lo - 5 && ceilingKg <= hi + 5
  if (ceilNear && ceilingKg != null) {
    lo = Math.min(lo, ceilingKg)
    hi = Math.max(hi, ceilingKg)
  }
  if (hi - lo < 2) {
    const mid = (hi + lo) / 2
    lo = mid - 1
    hi = mid + 1
  }
  const step = niceStep(hi - lo)
  const yMin = Math.floor((lo - step * 0.25) / step) * step
  const yMax = Math.ceil((hi + step * 0.25) / step) * step

  const iw = width - PAD.left - PAD.right
  const ih = H - PAD.top - PAD.bottom
  const xOf = (d: number) => PAD.left + ((d - d0) / (d1 - d0 || 1)) * iw
  const yOf = (kg: number) => PAD.top + (1 - (kg - yMin) / (yMax - yMin)) * ih

  const yTicks: number[] = []
  for (let v = yMin; v <= yMax + 1e-9; v += step) yTicks.push(Math.round(v * 100) / 100)
  const xTicks = dateTicks(d0, d1, iw, xOf)

  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${xOf(p.d).toFixed(1)} ${yOf(p.kg).toFixed(1)}`).join(' ')
  const area = `${path} L${xOf(pts[pts.length - 1].d).toFixed(1)} ${PAD.top + ih} L${xOf(pts[0].d).toFixed(1)} ${PAD.top + ih} Z`
  const showTrend = grain === 'dia' && pts.length >= 3
  const trendPath = showTrend
    ? pts.map((p, i) => `${i ? 'L' : 'M'}${xOf(p.d).toFixed(1)} ${yOf(trendByDate.get(p.key) ?? p.kg).toFixed(1)}`).join(' ')
    : ''
  const r = pts.length > 120 ? 2 : pts.length > 60 ? 3 : 4

  const selIdx = sel ?? pts.length - 1
  const sp = pts[selIdx]
  const sx = xOf(sp.d)

  function pick(clientX: number) {
    const el = wrap.current
    if (!el) return
    const x = clientX - el.getBoundingClientRect().left
    let best = 0
    let bestDist = Infinity
    pts.forEach((p, i) => {
      const dist = Math.abs(xOf(p.d) - x)
      if (dist < bestDist) {
        bestDist = dist
        best = i
      }
    })
    setSel(best)
  }

  return (
    <div class="chart" ref={wrap}>
      <p class="readout" aria-live="polite">
        <strong>{fmtKg(sp.kg)}</strong>
        {grain === 'dia' && <span>{fmtDate(sp.key)}</span>}
        {selIdx > 0 && <span class={`rd ${sp.kg < pts[selIdx - 1].kg ? 'down' : sp.kg > pts[selIdx - 1].kg ? 'up' : ''}`}>{fmtDiff(sp.kg - pts[selIdx - 1].kg)}</span>}
        {showTrend && trendByDate.has(sp.key) && (
          <span class="full">Media de 7 días: {fmtKg(trendByDate.get(sp.key)!)}</span>
        )}
        {grain !== 'dia' && (
          <span class="full">
            Media {grain === 'semana' ? `de la semana del ${fmtDateShort(sp.key)}` : `de ${fmtMonthYear(sp.key)}`} ·{' '}
            {sp.count === 1 ? '1 peso' : `${sp.count} pesos`}
          </span>
        )}
      </p>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`Gráfica de peso: ${visible.length} registros, último ${fmtKg(visible[visible.length - 1].kg)}`}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => e.buttons && pick(e.clientX)}
      >
        <defs>
          <linearGradient id="relleno" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="var(--line)" stop-opacity=".28" />
            <stop offset="1" stop-color="var(--line)" stop-opacity="0" />
          </linearGradient>
        </defs>
        {yTicks.map((v) => (
          <g key={v}>
            <line class="grid" x1={PAD.left} x2={width - PAD.right} y1={yOf(v)} y2={yOf(v)} />
            <text class="axis" x={PAD.left - 8} y={yOf(v) + 4} text-anchor="end">
              {Number.isInteger(v) ? v : v.toLocaleString('es-ES')}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text
            key={t.x}
            class="axis"
            x={t.x}
            y={H - 8}
            text-anchor={t.x > width - PAD.right - 24 ? 'end' : t.x < PAD.left + 14 ? 'start' : 'middle'}
          >
            {t.label}
          </text>
        ))}
        {goalKg != null && goalNear && (
          <g>
            <line class="goal" x1={PAD.left} x2={width - PAD.right} y1={yOf(goalKg)} y2={yOf(goalKg)} />
            <text class="goal-label" x={PAD.left + 4} y={yOf(goalKg) - 6}>
              Objetivo
            </text>
          </g>
        )}
        {ceilingKg != null && ceilNear && (
          <g>
            <line class="ceil" x1={PAD.left} x2={width - PAD.right} y1={yOf(ceilingKg)} y2={yOf(ceilingKg)} />
            <text class="ceil-label" x={width - PAD.right - 4} y={yOf(ceilingKg) - 6} text-anchor="end">
              Techo
            </text>
          </g>
        )}
        <path d={area} fill="url(#relleno)" />
        {showTrend && <path d={trendPath} class="trend" />}
        <path d={path} class="line" />
        {pts.map((p, i) => (
          <circle
            key={p.key}
            cx={xOf(p.d)}
            cy={yOf(p.kg)}
            r={i === selIdx ? r + 2.5 : r}
            class={i === selIdx ? 'pt sel' : 'pt'}
          />
        ))}
        <line class="cursor" x1={sx} x2={sx} y1={PAD.top} y2={PAD.top + ih} />
      </svg>
      {goalKg != null && !goalNear && (
        <p class="chart-note">
          Objetivo: {fmtKg(goalKg)} (fuera de la escala de este periodo)
        </p>
      )}
      {showTrend && (
        <p class="legend">
          <span class="key"><i class="k-line" /> Peso</span>
          <span class="key"><i class="k-trend" /> Media de 7 días (tendencia)</span>
        </p>
      )}
      <p class="chart-note">
        {visible.length === 1 ? '1 peso' : `${visible.length} pesos`} ·{' '}
        {grain === 'dia' ? 'un punto por peso' : grain === 'semana' ? 'un punto por semana (media)' : 'un punto por mes (media)'} · toca o desliza
      </p>
    </div>
  )
}
