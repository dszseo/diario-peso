import { describe, expect, it } from 'vitest'
import { bmi, bmiBand, changeOver, fmtDate, fmtDiff, fmtKg, groupEntries, isDateKey, kgForBmi, mondayOf, parseKg, rowsWithDiff, summarize, type Entry } from '../src/lib/calc'

const e = (date: string, kg: number): Entry => ({ date, kg, updatedAt: 0 })

describe('pesos', () => {
  it('lee pesos con coma o punto y rechaza los raros', () => {
    expect(parseKg('119,8')).toBe(119.8)
    expect(parseKg(' 120 ')).toBe(120)
    expect(parseKg('120.25')).toBe(120.25)
    expect(parseKg('')).toBeNull()
    expect(parseKg('12')).toBeNull()
    expect(parseKg('1198')).toBeNull()
    expect(parseKg('abc')).toBeNull()
  })
  it('formatea en español', () => {
    expect(fmtKg(119.8)).toBe('119,8 kg')
    expect(fmtDiff(0.6)).toBe('+0,6 kg')
    expect(fmtDiff(-1)).toBe('−1,0 kg')
    expect(fmtDiff(0.04)).toBe('0,0 kg')
    expect(fmtDate('2026-11-30')).toBe('30 nov 2026')
  })
  it('valida fechas', () => {
    expect(isDateKey('2026-02-29')).toBe(false)
    expect(isDateKey('2028-02-29')).toBe(true)
  })
})

describe('resumen', () => {
  const asc = [e('2025-06-23', 117), e('2026-10-30', 128), e('2026-11-12', 124.4), e('2026-11-29', 119.2), e('2026-11-30', 119.8)]
  it('inicio, cambio, lo que queda y progreso', () => {
    const s = summarize(asc, { goalKg: 100, heightCm: null, startDate: null, alarmKg: 1.5, ceilingKg: null, remindDays: 7 })!
    expect(s.start.kg).toBe(117)
    expect(s.change).toBe(2.8)
    expect(s.remaining).toBe(19.8)
    expect(s.progress).toBe(0)
    expect(s.max.kg).toBe(128)
  })
  it('con día de inicio cuenta desde ahí', () => {
    const s = summarize(asc, { goalKg: 100, heightCm: null, startDate: '2026-10-01', alarmKg: 1.5, ceilingKg: null, remindDays: 7 })!
    expect(s.start.kg).toBe(128)
    expect(s.change).toBe(-8.2)
    expect(s.progress).toBeCloseTo(8.2 / 28)
  })
  it('cambio en 7 y 30 días', () => {
    expect(changeOver(asc, 7)).toBeCloseTo(119.8 - 124.4)
    expect(changeOver(asc, 31)).toBeCloseTo(119.8 - 128)
    expect(changeOver([e('2026-11-30', 100)], 7)).toBeNull()
  })
  it('historial con diferencias, del más nuevo al más viejo', () => {
    const rows = rowsWithDiff(asc)
    expect(rows[0].entry.date).toBe('2026-11-30')
    expect(rows[0].diff).toBe(0.6)
    expect(rows[rows.length - 1].diff).toBeNull()
  })
})

describe('grupos', () => {
  it('semana empieza en lunes', () => {
    expect(mondayOf('2026-11-30')).toBe('2026-11-30')
    expect(mondayOf('2026-11-29')).toBe('2026-11-23')
  })
  it('medias por mes', () => {
    const g = groupEntries([e('2026-10-30', 128), e('2026-11-12', 124), e('2026-11-30', 120)], 'M')
    expect(g[0].key).toBe('2026-11')
    expect(g[0].avg).toBe(122)
    expect(g[0].diff).toBe(-6)
    expect(g[0].label).toBe('Noviembre de 2026')
  })
})

describe('IMC', () => {
  it('calcula y clasifica (OMS)', () => {
    expect(bmi(119.8, 180)).toBe(37)
    expect(bmiBand(37).label).toBe('Obesidad de grado II')
    expect(bmiBand(24.9).label).toBe('Peso normal')
    expect(bmiBand(25).label).toBe('Sobrepeso')
    expect(kgForBmi(24.9, 180)).toBe(80.7)
  })
})

import { chartPoints, chartPointsAuto, dayNum, fromDayNum } from '../src/lib/calc'
describe('puntos de la gráfica', () => {
  const asc = [e('2026-11-16', 123.8), e('2026-11-17', 122.5), e('2026-11-18', 122), e('2026-11-19', 121.5), e('2026-11-24', 120.9), e('2026-11-30', 119.8)]
  it('media por semana, colocada en la fecha media', () => {
    const p = chartPoints(asc, 'semana')
    expect(p.map((x) => x.key)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30'])
    expect(p[0].kg).toBe(122.45)
    expect(p[0].count).toBe(4)
    expect(p[2].kg).toBe(119.8)
  })
  it('cambia a meses si hay demasiadas semanas', () => {
    expect(chartPointsAuto(asc).grain).toBe('semana')
    const many = Array.from({ length: 700 }, (_, i) => e(fromDayNum(dayNum('2025-01-01') + i), 100))
    const r = chartPointsAuto(many)
    expect(r.grain).toBe('mes')
    expect(r.points.length).toBe(24) // ene 2025 a dic 2026
  })
})

import { milestones, projectGoal, trend7, weeklyRate } from '../src/lib/calc'
describe('tendencia y ritmo', () => {
  it('media de 7 días por calendario', () => {
    const t = trend7([e('2026-11-01', 100), e('2026-11-03', 102), e('2026-11-07', 104), e('2026-11-08', 106)])
    expect(t).toEqual([100, 101, 102, 104])
  })
  it('ritmo en una bajada recta de 1 kg por semana', () => {
    const asc = [0, 7, 14, 21].map((d, i) => e(fromDayNum(dayNum('2026-11-02') + d), 120 - i))
    const r = weeklyRate(asc)!
    expect(r.perWeek).toBeCloseTo(-1)
    expect(r.fitted).toBeCloseTo(117)
    const p = projectGoal(r, 107)
    expect(p).toEqual({ kind: 'date', date: '2027-02-01', weeks: 10 })
    expect(projectGoal({ ...r, perWeek: 0.5 }, 107).kind).toBe('away')
  })
  it('sin datos suficientes no da ritmo', () => {
    expect(weeklyRate([e('2026-11-29', 120), e('2026-11-30', 119)])).toBeNull()
  })
})

describe('hitos', () => {
  const asc = [e('2026-10-30', 128), e('2026-11-12', 124.4), e('2026-11-29', 119.2), e('2026-11-30', 119.8)]
  it('cada 5 kg y franjas de IMC hasta el objetivo', () => {
    const m = milestones(asc, { goalKg: 90, heightCm: 180, startDate: null, alarmKg: 1.5, ceilingKg: null, remindDays: 7 })
    expect(m.map((x) => x.kg)).toEqual([125, 120, 115, 113.3, 110, 105, 100, 97.1, 95, 90])
    expect(m[0].reached).toBe('2026-11-12')
    expect(m[1].reached).toBe('2026-11-29')
    expect(m[3]).toMatchObject({ label: 'IMC: pasar a «Obesidad de grado I»', reached: null })
  })
  it('sin objetivo por debajo, no hay hitos', () => {
    expect(milestones(asc, { goalKg: null, heightCm: null, startDate: null, alarmKg: 1.5, ceilingKg: null, remindDays: 7 })).toEqual([])
  })
})

import { daysSinceLast, riseFromLow, stall } from '../src/lib/calc'
describe('avisos', () => {
  const bajaYSube = [
    e('2027-03-01', 103), e('2027-03-05', 101), e('2027-03-10', 100), e('2027-03-12', 99.8),
    e('2027-03-20', 100.5), e('2027-03-27', 101.2), e('2027-04-02', 101.6),
  ]
  it('subida de la media de 7 días desde el mínimo', () => {
    const r = riseFromLow(bajaYSube, null)!
    expect(r.minDate).toBe('2027-03-12')
    expect(r.minKg).toBe(99.9)
    expect(r.rise).toBeCloseTo(1.5) // 101,4 (media 27 mar-2 abr) − 99,9
    expect(riseFromLow([e('2027-03-01', 103), e('2027-03-05', 101)], null)).toBeNull()
  })
  it('estancado: 3 semanas casi planas lejos del objetivo', () => {
    const plano = [e('2027-03-01', 100.2), e('2027-03-08', 99.9), e('2027-03-15', 100.1), e('2027-03-21', 100)]
    expect(stall(plano, 90)).not.toBeNull()
    expect(stall(plano, 100)).toBeNull()
    expect(stall(bajaYSube, 90)).toBeNull()
  })
  it('días sin pesarse', () => {
    expect(daysSinceLast(bajaYSube, '2027-04-09')).toBe(7)
  })
})
