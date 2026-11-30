import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { registerSW } from 'virtual:pwa-register'
import { useLocation } from './router'
import { toastMessage } from './lib/toast'
import { EntryDialog } from './components/EntryDialog'
import { celebrate, entryDialog } from './ui'
import { fmtKg } from './lib/calc'
import { loadError } from './db'

const TABS = [
  { path: '/', label: 'Resumen', icon: 'M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z' },
  { path: '/historial', label: 'Historial', icon: 'M5 6h14M5 12h14M5 18h14' },
  { path: '/imc', label: 'IMC', icon: 'M4.5 16a7.5 7.5 0 1 1 15 0M12 16l3.5-4.5' },
  { path: '/ajustes', label: 'Ajustes', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2M17 7l1.4-1.4M5.6 18.4 7 17M17 17l1.4 1.4M5.6 5.6 7 7' },
]
const TITLES: Record<string, string> = { '/': 'Resumen', '/historial': 'Historial', '/imc': 'IMC', '/ajustes': 'Ajustes' }

function useUpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false)
  const [updateSW, setUpdateSW] = useState<(() => Promise<void>) | null>(null)
  useEffect(() => {
    const fn = registerSW({ onNeedRefresh: () => setNeedRefresh(true) })
    setUpdateSW(() => fn)
  }, [])
  return { needRefresh, apply: () => updateSW?.() }
}

export function Shell({ children }: { children: ComponentChildren }) {
  const loc = useLocation()
  const { needRefresh, apply } = useUpdatePrompt()

  return (
    <div class="app-shell">
      <header class="topbar">
        <h1>{TITLES[loc.path] ?? 'Diario de peso'}</h1>
        {loc.path === '/historial' && (
          <button class="icon-btn" aria-label="Apuntar peso" onClick={() => (entryDialog.value = { mode: 'add' })}>
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
              <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
            </svg>
          </button>
        )}
      </header>

      {loadError.value && (
        <p class="hint error banner">No se han podido leer los datos guardados: {loadError.value}</p>
      )}
      <main class="content">{children}</main>


      <nav class="tabbar">
        {TABS.map((t) => {
          const on = loc.path === t.path
          return (
            <button key={t.path} class={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => loc.route(t.path, true)}>
              <span class="ic">
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path d={t.icon} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </span>
              {t.label}
            </button>
          )
        })}
      </nav>

      <EntryDialog />
      {celebrate.value && (
        <div class="dialog-backdrop" onClick={() => (celebrate.value = null)}>
          <div class="dialog celebra" onClick={(e) => e.stopPropagation()}>
            <span class="em" aria-hidden="true">🎉</span>
            <h2>{celebrate.value.label === 'Objetivo' ? '¡Objetivo conseguido!' : '¡Hito conseguido!'}</h2>
            <p>
              {celebrate.value.label === 'Objetivo'
                ? `Has llegado a ${fmtKg(celebrate.value.kg)}.`
                : celebrate.value.label.startsWith('Bajar de')
                  ? `Has bajado de ${celebrate.value.kg} kg.`
                  : `${celebrate.value.label} (${fmtKg(celebrate.value.kg)} o menos).`}
            </p>
            <button class="btn primary" onClick={() => (celebrate.value = null)}>
              ¡Vamos!
            </button>
          </div>
        </div>
      )}
      {toastMessage.value && <div class="toast">{toastMessage.value}</div>}
      {needRefresh && (
        <div class="update-bar">
          <span>Hay una versión nueva de la app.</span>
          <button onClick={apply}>Actualizar</button>
        </div>
      )}
    </div>
  )
}
