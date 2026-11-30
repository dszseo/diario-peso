import { entries, settings } from '../db'
import { BMI_BANDS, bmi, bmiBand, fmtKg, fmtNum, kgForBmi } from '../lib/calc'
import { navigate } from '../router'

// Escala de la barra: de IMC 15 a 45.
const LO = 15
const HI = 45
const t0 = (v: number) => fmtNum(v).replace(/,0$/, '')
const pos = (v: number) => `${((Math.min(Math.max(v, LO), HI) - LO) / (HI - LO)) * 100}%`

export function Imc() {
  const h = settings.value.heightCm
  const all = entries.value
  const last = all[all.length - 1]

  if (!h) {
    return (
      <div class="page">
        <section class="card empty">
          <p>Para calcular el IMC hace falta tu altura.</p>
          <button class="btn primary" onClick={() => navigate('/ajustes')}>
            Poner la altura
          </button>
        </section>
      </div>
    )
  }
  if (!last) {
    return (
      <div class="page">
        <p class="card empty">Apunta un peso para ver tu IMC.</p>
      </div>
    )
  }

  const value = bmi(last.kg, h)
  const band = bmiBand(value)
  const normalMin = kgForBmi(18.5, h)
  const normalMax = kgForBmi(24.9, h)
  const nextDown = BMI_BANDS.find((b) => b.to === band.from)

  return (
    <div class="page">
      <section class="card imc">
        <span class="lbl">Tu IMC con {fmtKg(last.kg)} y {t0(h)} cm</span>
        <strong class={`imc-n t-${band.tone}`}>{fmtNum(value)}</strong>
        <span class={`imc-band t-${band.tone}`}>{band.label}</span>

        <div class="imc-scale" aria-hidden="true">
          {BMI_BANDS.map((b) => (
            <span
              key={b.label}
              class={`t-${b.tone}`}
              style={{ left: pos(Math.max(b.from, LO)), width: `calc(${pos(Math.min(b.to, HI))} - ${pos(Math.max(b.from, LO))})` }}
            />
          ))}
          <i style={{ left: pos(value) }} />
        </div>
        <div class="imc-ticks" aria-hidden="true">
          {[18.5, 25, 30, 35, 40].map((t) => (
            <span key={t} style={{ left: pos(t) }}>
              {t0(t)}
            </span>
          ))}
        </div>
      </section>

      <section class="card">
        <ul class="facts">
          <li>
            Peso normal para tu altura: <strong>{fmtKg(normalMin)} a {fmtKg(normalMax)}</strong>
          </li>
          {nextDown && band.tone !== 'ok' && band.tone !== 'low' && (
            <li>
              Para bajar a «{nextDown.label}» te falta llegar a <strong>{fmtKg(kgForBmi(band.from, h) - 0.1)}</strong>
              {' '}({fmtKg(last.kg - (kgForBmi(band.from, h) - 0.1))} menos)
            </li>
          )}
        </ul>
      </section>

      <section class="card">
        <table class="bands">
          <tbody>
            {BMI_BANDS.map((b) => (
              <tr key={b.label} class={b === band ? 'now' : ''}>
                <td>
                  <span class={`dot t-${b.tone}`} /> {b.label}
                </td>
                <td>
                  {b.from === 0 ? `menos de ${t0(b.to)}` : b.to === Infinity ? `${t0(b.from)} o más` : `${t0(b.from)} a ${t0(b.to - 0.1)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="sub small">
          IMC = peso (kg) ÷ altura (m)². Franjas de la Organización Mundial de la Salud para adultos. Es una guía
          general: no distingue músculo de grasa.
        </p>
      </section>
    </div>
  )
}
