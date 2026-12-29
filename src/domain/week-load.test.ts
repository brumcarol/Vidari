import { describe, expect, it } from 'vitest'
import { levelOf, loadLabel, loadOf, suggestDays } from './week-load'

describe('peso do dia e sugestão', () => {
  it('soma os minutos e conta 15 no que não tem tempo', () => {
    expect(loadOf([{ minutes: 40 }, { minutes: null }, {}])).toBe(70)
    expect([60, 61, 120, 121].map(levelOf)).toEqual(['leve', 'médio', 'médio', 'pesado'])
    expect([45, 60, 125].map(loadLabel)).toEqual(['45 min', '1h', '2h05'])
  })
  it('põe nos dias mais leves, sem repetir o dia nem mexer no que já tem lugar', () => {
    const r = suggestDays([{ key: 'a', minutes: 30, days: [1], times: 3 }, { key: 'ok', minutes: 10, days: [2], times: 1 }, { key: 'b', minutes: 60, days: [], times: 1 }], [0, 0, 100, 100, 100, 100, 0])
    expect(r.get('b')).toEqual([0])
    expect(r.get('a')).toEqual([0, 1, 6])
    expect(r.has('ok')).toBe(false)
  })
  it('nunca passa de 7 dias', () => expect(suggestDays([{ key: 'x', days: [], times: 9 }], [0, 0, 0, 0, 0, 0, 0]).get('x')).toEqual([0, 1, 2, 3, 4, 5, 6]))
})
