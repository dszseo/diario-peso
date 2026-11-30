import { describe, expect, it } from 'vitest'
import { buildBackup, parseBackup, planMerge } from '../src/lib/backup'
import type { Entry } from '../src/lib/calc'

const e = (date: string, kg: number): Entry => ({ date, kg, updatedAt: 0 })

describe('copia de seguridad', () => {
  it('ida y vuelta', () => {
    const b = buildBackup([e('2026-11-30', 119.8), e('2025-06-23', 117)], { goalKg: 100, heightCm: 180, startDate: null, alarmKg: 1.5, ceilingKg: null, remindDays: 7 })
    const p = parseBackup(JSON.stringify(b))
    expect(p.entries.map((x) => x.date)).toEqual(['2025-06-23', '2026-11-30'])
    expect(p.settings).toEqual({ goalKg: 100, heightCm: 180, startDate: null, alarmKg: 1.5, ceilingKg: null, remindDays: 7 })
  })
  it('rechaza archivos que no son suyos o con datos malos', () => {
    expect(() => parseBackup('hola')).toThrow(/no es una copia/)
    expect(() => parseBackup('{"app":"otra","version":1,"entries":[]}')).toThrow(/Diario de peso/)
    expect(() => parseBackup('{"app":"diario-peso","version":1,"entries":[{"date":"2026-13-01","kg":100}]}')).toThrow(/fecha/)
    expect(() => parseBackup('{"app":"diario-peso","version":1,"entries":[{"date":"2026-11-01","kg":5}]}')).toThrow(/peso/)
    expect(() => parseBackup('{"app":"diario-peso","version":9,"entries":[]}')).toThrow(/más nueva/)
  })
  it('junta: añade los nuevos y gana la copia en los días repetidos', () => {
    const plan = planMerge([e('2026-11-29', 119.2), e('2026-11-30', 119.8)], [e('2026-11-30', 119.9), e('2026-11-28', 120), e('2026-11-29', 119.2)])
    expect(plan.added).toBe(1)
    expect(plan.changed).toBe(1)
    expect(plan.same).toBe(1)
    expect(plan.merged.map((x) => x.kg)).toEqual([120, 119.2, 119.9])
  })
})
