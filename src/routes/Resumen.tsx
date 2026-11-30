import { useState } from 'preact/hooks'
import { entries, lastBackupAt, settings } from '../db'
import { BACKUP_EVERY_DAYS, daysSinceBackup, shareBackup } from '../copia'
import { RANGES, WeightChart, type Range } from '../components/Chart'
import { fmtDate, fmtDiff, fmtKg, milestones, projectGoal, SAFE_KG_WEEK, startEntry, summarize, weeklyRate } from '../lib/calc'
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

      {all.length > 0 && <BackupWarn />}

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

      {sum && <Ritmo />}
      {sum && <Hitos />}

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

function BackupWarn() {
  const d = daysSinceBackup(lastBackupAt.value)
  if (d != null && d < BACKUP_EVERY_DAYS) return null
  return (
    <section class="card backup-warn hint warn">
      <span>{d == null ? 'Aún no has guardado ninguna copia.' : `Hace ${d} días de tu última copia.`}</span>
      <button class="btn primary" onClick={shareBackup}>
        Guardar en Drive
      </button>
    </section>
  )
}

function Ritmo() {
  const all = entries.value
  const goal = settings.value.goalKg
  const rate = weeklyRate(all)
  if (!rate) {
    return (
      <section class="card rate">
        <span class="lbl">Ritmo</span>
        <p class="sub">Cuando tengas al menos 3 pesos en 10 días, aquí verás a qué ritmo vas y cuándo llegarías al objetivo.</p>
      </section>
    )
  }
  const p = goal != null ? projectGoal(rate, goal) : null
  const fmtRate = `${fmtDiff(rate.perWeek)} a la semana`
  return (
    <section class="card rate">
      <span class="lbl">Ritmo de las últimas 4 semanas</span>
      <strong class={`big ${rate.perWeek < 0 ? 'down' : rate.perWeek > 0 ? 'up' : ''}`}>{fmtRate}</strong>
      {p?.kind === 'date' && (
        <p>
          A este ritmo llegarías a <strong>{fmtKg(goal!)}</strong> hacia el <strong>{fmtDate(p.date)}</strong> (unas{' '}
          {Math.round(p.weeks)} semanas).
        </p>
      )}
      {p?.kind === 'away' && <p>A este ritmo no te acercas al objetivo.</p>}
      {p?.kind === 'far' && <p>A este ritmo tardarías más de 3 años en llegar al objetivo.</p>}
      {p?.kind === 'reached' && <p>Estás en tu objetivo.</p>}
      {rate.perWeek < -SAFE_KG_WEEK && (
        <p class="hint warn">
          Vas más rápido de 1 kg por semana. El sistema de salud británico (NHS) aconseja bajar entre 0,5 y 1 kg a la
          semana. Al empezar es normal bajar más deprisa, porque buena parte es agua.
        </p>
      )}
      <p class="sub small">
        Sale de la línea que mejor pasa por tus {rate.count} pesos de estas 4 semanas; cambia con cada peso nuevo.
      </p>
    </section>
  )
}

function Hitos() {
  const [open, setOpen] = useState(false)
  const all = entries.value
  const s = settings.value
  const list = milestones(all, s)
  if (!list.length) return null
  const current = all[all.length - 1].kg
  const next = list.find((m) => !m.reached)
  const done = list.filter((m) => m.reached)
  const prevKg = done.length ? done[done.length - 1].kg : startEntry(all, s.startDate)!.kg
  const frac = next ? Math.min(1, Math.max(0, (prevKg - current) / (prevKg - next.kg))) : 1
  return (
    <section class="card miles">
      <span class="lbl">Hitos · {done.length} de {list.length}</span>
      {next ? (
        <div class="next">
          <p>
            Próximo: <strong>{next.label === 'Objetivo' ? `el objetivo (${fmtKg(next.kg)})` : next.label}</strong>
            {next.label.startsWith('IMC') && ` (${fmtKg(next.kg)})`}
          </p>
          <div class="bar">
            <span style={{ width: `${frac * 100}%` }} />
          </div>
          <p class="sub">Te faltan {fmtKg(Math.max(0, current - next.kg + (next.label.startsWith('Bajar de') ? 0.1 : 0)))}</p>
        </div>
      ) : (
        <p>¡Todos conseguidos!</p>
      )}
      <button class="link" onClick={() => setOpen(!open)}>
        {open ? 'Ocultar la lista' : 'Ver todos los hitos'}
      </button>
      {open && (
        <ul>
          {list.map((m) => (
            <li key={m.kg} class={m.reached ? 'ok' : 'todo'}>
              <span>
                {m.reached ? '✅' : '⬜'} {m.label === 'Objetivo' ? 'Objetivo' : m.label}
                {!m.label.startsWith('Bajar de') && ` (${fmtKg(m.kg)})`}
              </span>
              <span class="when">{m.reached ? fmtDate(m.reached) : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
