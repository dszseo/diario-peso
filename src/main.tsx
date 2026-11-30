import { render } from 'preact'
import './styles.css'
import { Router } from './router'
import { Shell } from './app'
import { Resumen } from './routes/Resumen'
import { Historial } from './routes/Historial'
import { Imc } from './routes/Imc'
import { Ajustes } from './routes/Ajustes'
import { load, loaded } from './db'
import { requestPersistentStorage } from './lib/persist'

requestPersistentStorage()
load()

const routes = [
  { pattern: '/', component: Resumen },
  { pattern: '/historial', component: Historial },
  { pattern: '/imc', component: Imc },
  { pattern: '/ajustes', component: Ajustes },
]

function App() {
  if (!loaded.value) return null
  return (
    <Shell>
      <Router routes={routes} fallback={Resumen} />
    </Shell>
  )
}

render(<App />, document.getElementById('app')!)
