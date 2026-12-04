import { describe, expect, it } from 'vitest'
import { AMBIENT_SOUNDS, isAmbientId, planFor } from './ambient'
import { allFrequencies, FREQ_CATEGORIES, FREQUENCIES, validFrequency } from './frequencies'
import { mixSounds, READY_MIXES } from './mixes'
import { moveItem } from './MusicDialogs'

describe('frequências', () => {
  it('cada uma tem id único, grupo válido e o “para quê”', () => {
    const ids = FREQUENCIES.map((f) => f.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const f of FREQUENCIES) {
      expect(FREQ_CATEGORIES.some((c) => c.key === f.category), f.id).toBe(true)
      expect(f.purpose.length, f.id).toBeGreaterThan(5)
      expect(validFrequency(f.hz, f.beat ?? null), f.id).toBeNull()
    }
  })
  it('o texto trocado por ela vale no lugar do original, e as dela vêm depois', () => {
    const all = allFrequencies({ purposes: { f528: 'para a autoestima' }, own: [{ id: 'minha-1', name: 'Cólica', hz: 174, category: 'corpo', purpose: '' }] })
    expect(all.find((f) => f.id === 'f528')!.purpose).toBe('para a autoestima')
    expect(all.at(-1)).toMatchObject({ id: 'minha-1', own: true })
  })
  it('confere a frequência criada por ela', () => {
    expect(validFrequency(10, null)).toMatch(/20 e 2000/)
    expect(validFrequency(3000, null)).toMatch(/20 e 2000/)
    expect(validFrequency(200, 50)).toMatch(/40 Hz/)
    expect(validFrequency(200, 6)).toBeNull()
  })
})

describe('ambientes prontos', () => {
  it('só usam sons e frequências que existem', () => {
    const tones = new Set(FREQUENCIES.map((f) => f.id))
    for (const m of READY_MIXES) {
      for (const k of Object.keys(m.sounds)) expect(isAmbientId(k), `${m.id}: ${k}`).toBe(true)
      for (const t of m.tones) expect(tones.has(t), `${m.id}: ${t}`).toBe(true)
    }
  })
  it('viram o mapa de intensidade e volume do tocador', () => {
    expect(mixSounds({ id: 'x', name: 'x', sounds: { chuva: [2, 0.5] }, tones: [] })).toEqual({ chuva: { level: 2, vol: 0.5 } })
  })
  it('todo som pronto tem um grupo', () => {
    for (const s of AMBIENT_SOUNDS) expect(s.group, s.id).toBeTruthy()
  })
})

describe('som dela', () => {
  it('toca o arquivo dela e a intensidade muda o volume', () => {
    const [a, c] = [planFor('u:abc', 0), planFor('u:abc', 2)]
    expect(a.file).toBe('u:abc')
    expect(a.gain).toBeLessThan(c.gain)
    expect(a.lowpass).toBeTruthy()
  })
})

describe('ordem da playlist', () => {
  it('muda a posição de uma música', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b'])
  })
})
