import { useState } from 'preact/hooks'
import { entries, settings } from '../db'
import { RANGES, WeightChart, type Range } from '../components/Chart'
import { fmtDate, fmtDiff, fmtKg, summarize } from '../lib/calc'
import { navigate } from '../router'
import { entryDialog } from '../ui'

function tone(n: number | null): string {
  if (n == null || Math.round(n * 10) === 0) return ''
  return n < 0 ? 'down' : 'up'
}

export function Resumen() {
  const all = entries.value
  const s = settings.value
  const sum = summarize(all, s)
  const [range, setRangeState] = useState<Range>(() => {
    const saved = localStorage.getItem('periodo') as Range | null
    return saved && RANGES.includes(saved) ? saved : '3M'
  })
  const setRange = (r: Range) => {
    setRangeState(r)
    localStorage.setItem('periodo', r)
  }

  return (
    <div class="page">
      {sum ? (
        <section class="trio">
          <div>
            <span class="lbl">Inicio</span>
            <strong>{fmtKg(sum.start.kg)}</strong>
            <span class="sub">{fmtDate(sum.start.date)}</span>
          </div>
          <div class="main">
            <span class="lbl">Actual</span>
            <strong>{fmtKg(sum.current.kg)}</strong>
            <span class="sub">{fmtDate(sum.current.date)}</span>
          </div>
          <div>
            <span class="lbl">Objetivo</span>
            {s.goalKg != null ? (
              <>
                <strong>{fmtKg(s.goalKg)}</strong>
                <span class="sub">&nbsp;</span>
              </>
            ) : (
              <button class="link" onClick={() => navigate('/ajustes')}>
                Ponerlo
              </button>
            )}
          </div>
        </section>
      ) : (
        <section class="card empty">
          <p>Aún no hay pesos. Pulsa <strong>Apuntar peso</strong> para poner el de hoy.</p>
          <p class="sub">¿Tienes una copia? Cárgala en Ajustes.</p>
        </section>
      )}

      <button class="btn primary big" onClick={() => (entryDialog.value = { mode: 'add' })}>
        <span aria-hidden="true">＋</span> Apuntar peso
      </button>

      <section class="card chart-card">
        <div class="seg" role="group" aria-label="Periodo de la gráfica">
          {RANGES.map((r) => (
            <button key={r} aria-pressed={r === range} onClick={() => setRange(r)}>
              {r}
            </button>
          ))}
        </div>
        <WeightChart all={all} goalKg={s.goalKg} range={range} />
      </section>

      {sum && (
        <section class="stats">
          <div class="stat">
            <span class="lbl">Desde el inicio</span>
            <strong class={tone(sum.change)}>{fmtDiff(sum.change)}</strong>
          </div>
          <div class="stat">
            <span class="lbl">Últimos 7 días</span>
            <strong class={tone(sum.week)}>{sum.week == null ? '—' : fmtDiff(sum.week)}</strong>
          </div>
          <div class="stat">
            <span class="lbl">Últimos 30 días</span>
            <strong class={tone(sum.month)}>{sum.month == null ? '—' : fmtDiff(sum.month)}</strong>
          </div>
          <div class="stat">
            <span class="lbl">Te queda</span>
            <strong>
              {sum.remaining == null ? '—' : sum.remaining <= 0 ? '¡Conseguido!' : fmtKg(sum.remaining)}
            </strong>
          </div>
          {sum.progress != null && (
            <div class="progress" aria-label={`Progreso hacia el objetivo: ${Math.round(sum.progress * 100)} %`}>
              <div class="bar">
                <span style={{ width: `${sum.progress * 100}%` }} />
              </div>
              <span class="pct">{Math.round(sum.progress * 100)} %</span>
              {sum.change > 0 && (
                <p class="sub full">
                  Ahora estás {fmtKg(sum.change)} por encima del peso de inicio. Puedes cambiar el día de inicio en
                  Ajustes.
                </p>
              )}
            </div>
          )}
          <div class="stat">
            <span class="lbl">Más bajo</span>
            <strong>{fmtKg(sum.min.kg)}</strong>
            <span class="sub">{fmtDate(sum.min.date)}</span>
          </div>
          <div class="stat">
            <span class="lbl">Más alto</span>
            <strong>{fmtKg(sum.max.kg)}</strong>
            <span class="sub">{fmtDate(sum.max.date)}</span>
          </div>
        </section>
      )}
    </div>
  )
}
