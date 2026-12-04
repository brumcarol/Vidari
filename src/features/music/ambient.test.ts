import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AMBIENT_SOUNDS, planFor } from './ambient'

describe('sons de ambiente', () => {
  it('todo arquivo de gravação existe em public/sons', () => {
    for (const s of AMBIENT_SOUNDS) for (const f of s.files) expect(existsSync(`public/sons/${f}.mp3`), `${s.id}: ${f}.mp3`).toBe(true)
  })
  it('cada som tem 3 intensidades com nome', () => {
    for (const s of AMBIENT_SOUNDS) expect(s.levels).toHaveLength(3)
  })
  it('com 3 gravações, cada intensidade usa a sua', () => {
    expect([0, 1, 2].map((l) => planFor('chuva', l as 0 | 1 | 2).file)).toEqual([96729, 200273, 200272])
  })
  it('com 1 gravação, a intensidade muda o volume e a mais fraca fica mais distante', () => {
    const [a, b, c] = ([0, 1, 2] as const).map((l) => planFor('lareira', l))
    expect(a!.file).toBe(b!.file)
    expect(a!.gain).toBeLessThan(b!.gain)
    expect(b!.gain).toBeLessThan(c!.gain)
    expect(a!.lowpass).toBeTruthy()
  })
  it('ruídos são gerados pelo app (sem arquivo)', () => {
    expect(planFor('rosa', 1).file).toBeNull()
  })
})
