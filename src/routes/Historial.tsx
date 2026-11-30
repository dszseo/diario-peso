import { useState } from 'preact/hooks'
import { entries, settings } from '../db'
import { entryDialog } from '../ui'
import { fmtDate, fmtDiff, fmtKg, fmtWeekdayShort, groupEntries, rowsWithDiff, startEntry, type GroupMode } from '../lib/calc'

type Mode = 'D' | GroupMode
const MODES: { m: Mode; label: string }[] = [
  { m: 'D', label: 'Día' },
  { m: 'S', label: 'Semana' },
  { m: 'M', label: 'Mes' },
  { m: 'A', label: 'Año' },
]

function Pill({ diff }: { diff: number | null }) {
  if (diff == null) return null
  const r = Math.round(diff * 10)
  return <span class={`pill ${r < 0 ? 'down' : r > 0 ? 'up' : ''}`}>{fmtDiff(diff)}</span>
}

export function Historial() {
  const [mode, setMode] = useState<Mode>('D')
  const all = entries.value
  const start = startEntry(all, settings.value.startDate)

  return (
    <div class="page">
      <div class="seg" role="group" aria-label="Agrupar">
        {MODES.map(({ m, label }) => (
          <button key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
      </div>

      {!all.length && <p class="card empty">Aún no hay pesos apuntados.</p>}

      {mode === 'D' && all.length > 0 && (
        <ul class="list card">
          {rowsWithDiff(all).map(({ entry, diff }) => (
            <li key={entry.date}>
              <button class="row" onClick={() => (entryDialog.value = { mode: 'edit', date: entry.date })}>
                <span class="date">
                  <span class="wd">{fmtWeekdayShort(entry.date)}</span> {fmtDate(entry.date)}
                  {start?.date === entry.date && <span class="tag">Inicio</span>}
                </span>
                <span class="kg">{fmtKg(entry.kg)}</span>
                <Pill diff={diff} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {mode !== 'D' && all.length > 0 && (
        <>
          <p class="sub center">Media de cada {mode === 'S' ? 'semana' : mode === 'M' ? 'mes' : 'año'} y cambio con la anterior</p>
          <ul class="list card">
            {groupEntries(all, mode).map((g) => (
              <li key={g.key} class="row static">
                <span class="date">
                  {g.label}
                  <span class="sub small">
                    {g.count === 1 ? '1 peso' : `${g.count} pesos`}
                    {g.count > 1 && ` · de ${fmtKg(g.min)} a ${fmtKg(g.max)}`}
                  </span>
                </span>
                <span class="kg">{fmtKg(g.avg)}</span>
                <Pill diff={g.diff} />
              </li>
            ))}
          </ul>
        </>
      )}
      {mode === 'D' && all.length > 0 && <p class="sub center">Toca un peso para corregirlo o borrarlo.</p>}
    </div>
  )
}
