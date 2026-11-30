import { useEffect, useRef, useState } from 'preact/hooks'
import { entries, lastBackupAt, markBackup, replaceAll, saveSettings, settings } from '../db'
import { buildBackup, parseBackup, planMerge, type MergePlan, type ParsedBackup } from '../lib/backup'
import { fmtDate, fmtKg, isDateKey, MAX_ALARM, MAX_CM, MAX_KG, MIN_ALARM, MIN_CM, MIN_KG, parseCm, parseKg, REMIND_OPTIONS, todayKey, type Settings } from '../lib/calc'
import { downloadText, readFileAsText } from '../lib/download'
import { shareBackup } from '../copia'
import { storageStatus } from '../lib/persist'
import { toast } from '../lib/toast'

const num = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))

export function Ajustes() {
  const s = settings.value
  const [goal, setGoal] = useState(num(s.goalKg))
  const [height, setHeight] = useState(num(s.heightCm))
  const [start, setStart] = useState(s.startDate ?? '')
  const [alarm, setAlarm] = useState(num(s.alarmKg))
  const [ceiling, setCeiling] = useState(num(s.ceilingKg))
  const [remind, setRemind] = useState(s.remindDays)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<{ parsed: ParsedBackup; plan: MergePlan; name: string } | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    storageStatus().then((st) => setPersisted(st.supported ? st.persisted : null))
  }, [])

  async function saveForm(ev: Event) {
    ev.preventDefault()
    let goalKg: number | null = null
    let heightCm: number | null = null
    if (goal.trim()) {
      goalKg = parseKg(goal)
      if (goalKg == null) return setError(`El objetivo tiene que estar entre ${MIN_KG} y ${MAX_KG} kg.`)
    }
    if (height.trim()) {
      heightCm = parseCm(height)
      if (heightCm == null) return setError(`La altura va en centímetros, entre ${MIN_CM} y ${MAX_CM} (por ejemplo 178).`)
    }
    if (start && !isDateKey(start)) return setError('La fecha de inicio no vale.')
    let alarmKg: number | null = null
    if (alarm.trim()) {
      const a = Number(alarm.trim().replace(',', '.'))
      if (!Number.isFinite(a) || a < MIN_ALARM || a > MAX_ALARM) {
        return setError(`La alarma de subida va de ${MIN_ALARM.toString().replace('.', ',')} a ${MAX_ALARM} kg (o vacía para apagarla).`)
      }
      alarmKg = Math.round(a * 10) / 10
    }
    let ceilingKg: number | null = null
    if (ceiling.trim()) {
      ceilingKg = parseKg(ceiling)
      if (ceilingKg == null) return setError(`El techo tiene que estar entre ${MIN_KG} y ${MAX_KG} kg.`)
    }
    const next: Settings = { goalKg, heightCm, startDate: start || null, alarmKg, ceilingKg, remindDays: remind }
    try {
      await saveSettings(next)
      setError(null)
      toast('Ajustes guardados')
    } catch (e) {
      setError(`No se han podido guardar: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  function download() {
    const b = buildBackup(entries.value, settings.value)
    downloadText(`diario-peso-${todayKey()}.json`, JSON.stringify(b, null, 1), 'application/json')
    markBackup(b.exportedAt).catch((e) => toast(`Copia descargada, pero no se ha podido anotar la fecha: ${e}`))
    toast(`Copia descargada (${b.entries.length} pesos)`)
  }

  async function pickFile(ev: Event) {
    const inputEl = ev.target as HTMLInputElement
    const file = inputEl.files?.[0]
    inputEl.value = ''
    if (!file) return
    try {
      const parsed = parseBackup(await readFileAsText(file))
      setPending({ parsed, plan: planMerge(entries.value, parsed.entries), name: file.name })
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e))
    }
  }

  async function applyImport(mode: 'merge' | 'replace') {
    if (!pending) return
    const { parsed, plan } = pending
    try {
      if (mode === 'replace') {
        await replaceAll(parsed.entries, parsed.settings)
      } else {
        // Al juntar, los ajustes de la copia solo rellenan lo que aquí esté vacío.
        const cur = settings.value
        const ps = parsed.settings
        const merged: Settings | null = ps
          ? {
              goalKg: cur.goalKg ?? ps.goalKg,
              heightCm: cur.heightCm ?? ps.heightCm,
              startDate: cur.startDate ?? ps.startDate,
              alarmKg: cur.alarmKg,
              ceilingKg: cur.ceilingKg ?? ps.ceilingKg,
              remindDays: cur.remindDays,
            }
          : null
        await replaceAll(plan.merged, merged)
      }
      const s2 = settings.value
      setGoal(num(s2.goalKg))
      setHeight(num(s2.heightCm))
      setStart(s2.startDate ?? '')
      setAlarm(num(s2.alarmKg))
      setCeiling(num(s2.ceilingKg))
      setRemind(s2.remindDays)
      toast(mode === 'replace' ? `Copia cargada: ${parsed.entries.length} pesos` : `Añadidos ${plan.added} pesos, cambiados ${plan.changed}`)
      setPending(null)
    } catch (e) {
      toast(`No se ha podido cargar: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const all = entries.value
  const lb = lastBackupAt.value

  return (
    <div class="page">
      <form class="card form" onSubmit={saveForm} noValidate>
        <h2>Tus datos</h2>
        <label class="field">
          <span>Peso objetivo (kg)</span>
          <input type="text" inputMode="decimal" value={goal} placeholder="Por ejemplo 100" onInput={(e) => setGoal((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span>Altura (cm), para el IMC</span>
          <input type="text" inputMode="numeric" value={height} placeholder="Por ejemplo 178" onInput={(e) => setHeight((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span>Contar desde el día</span>
          <input type="date" value={start} max={todayKey()} onInput={(e) => setStart((e.target as HTMLInputElement).value)} />
          <small class="sub">
            Vacío = desde tu primer peso{all[0] ? ` (${fmtDate(all[0].date)})` : ''}. Sirve para empezar de cero sin borrar nada.
          </small>
        </label>
        {start && (
          <button type="button" class="link" onClick={() => setStart('')}>
            Quitar el día de inicio
          </button>
        )}
        <h2>Para no recuperar</h2>
        <label class="field">
          <span>Alarma de subida (kg)</span>
          <input type="text" inputMode="decimal" value={alarm} placeholder="Vacío = apagada" onInput={(e) => setAlarm((e.target as HTMLInputElement).value)} />
          <small class="sub">
            Avisa en Resumen si tu media de 7 días sube estos kilos por encima de su punto más bajo. Por defecto 1,5.
          </small>
        </label>
        <label class="field">
          <span>Techo de mantenimiento (kg)</span>
          <input type="text" inputMode="decimal" value={ceiling} placeholder="Por ejemplo 102" onInput={(e) => setCeiling((e.target as HTMLInputElement).value)} />
          <small class="sub">
            El peso que no quieres volver a pasar. Sale en la gráfica y en Resumen verás el margen que te queda.
          </small>
        </label>
        <div class="field">
          <span>Si cierras un aviso con la ✕, vuelve a salir a los</span>
          <div class="seg" role="group" aria-label="Días para volver a avisar">
            {REMIND_OPTIONS.map((d) => (
              <button type="button" key={d} aria-pressed={d === remind} onClick={() => setRemind(d)}>
                {d} días
              </button>
            ))}
          </div>
        </div>
        {error && <p class="hint error">{error}</p>}
        <button type="submit" class="btn primary">
          Guardar
        </button>
      </form>

      <section class="card form">
        <h2>Copia de seguridad</h2>
        <p class="sub">
          Los pesos se guardan solo en este móvil. Descarga una copia de vez en cuando y guárdala (en Drive, en el
          correo…): si cambias de móvil o se borran los datos del navegador, la cargas aquí y vuelve todo. La de
          Drive se guarda como .txt (Android no deja compartir .json); para cargarla valen las dos.
        </p>
        <p>
          {all.length} pesos guardados.{' '}
          {lb ? `Última copia: ${fmtDate(lb.slice(0, 10))}.` : 'Aún no has descargado ninguna copia.'}
        </p>
        <button class="btn primary" onClick={shareBackup} disabled={!all.length}>
          Guardar copia en Drive (o correo…)
        </button>
        <button class="btn ghost" onClick={download} disabled={!all.length}>
          Descargar copia en el móvil
        </button>
        <button class="btn ghost" onClick={() => fileInput.current?.click()}>
          Cargar una copia
        </button>
        <input ref={fileInput} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={pickFile} />
        {persisted === false && (
          <p class="hint warn">
            El navegador no ha confirmado que vaya a guardar los datos para siempre. Instala la app en la pantalla de
            inicio y descarga copias a menudo.
          </p>
        )}
      </section>

      {pending && (
        <div class="dialog-backdrop" onClick={() => setPending(null)}>
          <div class="dialog" onClick={(e) => e.stopPropagation()}>
            <h2>Cargar «{pending.name}»</h2>
            <p>
              La copia trae <strong>{pending.parsed.entries.length} pesos</strong>
              {pending.parsed.entries.length > 0 &&
                ` (del ${fmtDate(pending.parsed.entries[0].date)} al ${fmtDate(pending.parsed.entries[pending.parsed.entries.length - 1].date)})`}
              .
            </p>
            <ul class="facts">
              <li>Nuevos: {pending.plan.added}</li>
              <li>Días que ya tienes con otro peso: {pending.plan.changed} (se queda el de la copia)</li>
              <li>Iguales: {pending.plan.same}</li>
            </ul>
            {all.length > 0 && <p class="sub">«Sustituir» borra los {all.length} pesos que hay ahora en el móvil.</p>}
            {pending.parsed.settings?.goalKg != null && <p class="sub">Objetivo en la copia: {fmtKg(pending.parsed.settings.goalKg)}</p>}
            <div class="actions col">
              <button class="btn primary" onClick={() => applyImport('merge')}>
                Juntar con lo que hay
              </button>
              <button class="btn danger" onClick={() => applyImport('replace')}>
                Sustituir todo por la copia
              </button>
              <button class="btn ghost" onClick={() => setPending(null)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
