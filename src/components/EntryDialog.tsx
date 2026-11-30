import { useEffect, useRef, useState } from 'preact/hooks'
import { deleteEntry, entries, saveEntry, settings } from '../db'
import { celebrate, entryDialog } from '../ui'
import { fmtDate, fmtKg, isDateKey, MAX_KG, milestones, MIN_KG, parseKg, todayKey } from '../lib/calc'
import { toast } from '../lib/toast'
import { ConfirmDialog } from './ConfirmDialog'

export function EntryDialog() {
  const state = entryDialog.value
  if (!state) return null
  const editing = state.mode === 'edit' ? entries.value.find((e) => e.date === state.date) ?? null : null
  return <EntryForm key={state.mode === 'edit' ? state.date : 'nuevo'} editing={editing} />
}

function EntryForm({ editing }: { editing: { date: string; kg: number } | null }) {
  const today = todayKey()
  const [date, setDate] = useState(editing?.date ?? today)
  const [kgText, setKgText] = useState(editing ? String(editing.kg).replace('.', ',') : '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Pequeño retraso para que el teclado del móvil salga al abrir.
    const t = setTimeout(() => input.current?.focus(), 60)
    return () => clearTimeout(t)
  }, [])

  const all = entries.value
  const last = all[all.length - 1]
  const clash = all.find((e) => e.date === date && e.date !== editing?.date)

  const close = () => (entryDialog.value = null)

  async function submit(ev: Event) {
    ev.preventDefault()
    const kg = parseKg(kgText)
    if (kg == null) {
      setError(`Escribe el peso en kilos, entre ${MIN_KG} y ${MAX_KG} (por ejemplo 119,8).`)
      return
    }
    if (!isDateKey(date)) {
      setError('La fecha no vale.')
      return
    }
    if (date > today) {
      setError('La fecha no puede ser de un día que aún no ha llegado.')
      return
    }
    setBusy(true)
    try {
      const before = new Set(milestones(entries.value, settings.value).filter((m) => m.reached).map((m) => m.kg))
      await saveEntry(date, kg, editing?.date)
      toast(`Guardado: ${fmtKg(kg)}`)
      close()
      // Hitos que se consiguen con este peso (si hay varios, el más bajo).
      const nuevos = milestones(entries.value, settings.value).filter((m) => m.reached && !before.has(m.kg))
      if (nuevos.length) celebrate.value = nuevos[nuevos.length - 1]
    } catch (e) {
      setError(`No se ha podido guardar: ${e instanceof Error ? e.message : String(e)}`)
      setBusy(false)
    }
  }

  async function remove() {
    if (!editing) return
    try {
      await deleteEntry(editing.date)
      toast(`Borrado el peso del ${fmtDate(editing.date)}`)
      close()
    } catch (e) {
      setAskDelete(false)
      setError(`No se ha podido borrar: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <>
    <div class="dialog-backdrop sheet" onClick={close}>
      <form class="dialog" onClick={(e) => e.stopPropagation()} onSubmit={submit} noValidate>
        <h2>{editing ? 'Corregir peso' : 'Apuntar peso'}</h2>
        <label class="field">
          <span>Peso (kg)</span>
          <input
            ref={input}
            class="kg-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={last ? String(last.kg).replace('.', ',') : '0,0'}
            value={kgText}
            onInput={(e) => {
              setKgText((e.target as HTMLInputElement).value)
              setError(null)
            }}
          />
        </label>
        <label class="field">
          <span>Día</span>
          <input
            type="date"
            value={date}
            max={today}
            onInput={(e) => {
              setDate((e.target as HTMLInputElement).value)
              setError(null)
            }}
          />
        </label>
        {clash && (
          <p class="hint warn">
            Ese día ya tiene {fmtKg(clash.kg)}. Si guardas, se cambia por el nuevo.
          </p>
        )}
        {error && <p class="hint error">{error}</p>}
        <div class="actions">
          <button type="button" class="btn ghost" onClick={close}>
            Cancelar
          </button>
          <button type="submit" class="btn primary" disabled={busy}>
            Guardar
          </button>
        </div>
        {editing && (
          <button type="button" class="btn danger-text" onClick={() => setAskDelete(true)}>
            Borrar este peso
          </button>
        )}
      </form>
    </div>
      {askDelete && editing && (
        <ConfirmDialog
          title="¿Borrar este peso?"
          message={`Se borra ${fmtKg(editing.kg)} del ${fmtDate(editing.date)}. No se puede deshacer.`}
          onConfirm={remove}
          onCancel={() => setAskDelete(false)}
        />
      )}
    </>
  )
}
