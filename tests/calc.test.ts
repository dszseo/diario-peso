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
    const s = summarize(asc, { goalKg: 100, heightCm: null, startDate: null })!
    expect(s.start.kg).toBe(117)
    expect(s.change).toBe(2.8)
    expect(s.remaining).toBe(19.8)
    expect(s.progress).toBe(0)
    expect(s.max.kg).toBe(128)
  })
  it('con día de inicio cuenta desde ahí', () => {
    const s = summarize(asc, { goalKg: 100, heightCm: null, startDate: '2026-10-01' })!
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
