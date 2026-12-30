import { describe, expect, it } from 'vitest'
import { draw, jointOf, LEN, mix, type Pt } from './figure'
import { guessMovement, howToDo, movementOf, MOVEMENTS } from './library'

describe('exercícios em movimento', () => {
  it('reconhece pelo nome, com acento, plural e nome comprido', () => {
    const id = (n: string) => guessMovement(n)?.id
    expect(id('Agachamento livre com barra')).toBe('agachamento')
    expect(id('AGACHAMENTO BÚLGARO')).toBe('bulgaro')
    expect(id('Flexões')).toBe('flexao')
    expect(id('Flexão de joelho deitada')).toBe('mesa-flexora')
    expect(id('Abdominal bicicleta')).toBe('bicicleta-abdominal')
    expect(id('Abdominais')).toBe('abdominal')
    expect(id('Tríceps no banco')).toBe('triceps-banco')
    expect(id('Saudação ao sol A')).toBe('saudacao-sol')
    expect(id('Natação')).toBeUndefined()
  })
  it('os exercícios de musculação que ela pediu (30/12): cada nome no seu, sem repetir, com o músculo certo', () => {
    const asked: Record<string, string[]> = {
      Abdômen: ['Abdominal bicicleta', 'Abdominal com os braços estendidos', 'Abdominal infra', 'Abdominal inverso', 'Abdominal lateral', 'Abdominal russo', 'Prancha', 'Curva lateral em pé', 'Elevação das pernas deitado', 'Elevação de joelhos deitado', 'Toque de calcanhar', 'Abdominal cruzado', 'Chutes alternados', 'Abdominal bicicleta em pé', 'Abdominal sentado com palmas'],
      Quadríceps: ['Agachamento', 'Afundo', 'Búlgaro', 'Subida na cadeira', 'Afundo alternado', 'Agachamento sumô', 'Sentar na parede', 'Estocada lateral', 'Joelhos elevados'],
      'Posteriores de coxa': ['Stiff'],
      Glúteos: ['Ponte de glúteos', 'Elevação pélvica unilateral', 'Coice de glúteo', 'Afundo reverência', 'Pontapé de burro para a direita', 'Pontapé de burro para a esquerda', 'Boca de incêndio para a direita', 'Boca de incêndio para a esquerda', 'Glúteos em pé lado direito', 'Glúteos em pé lado esquerdo', 'Glúteos no chão', 'Elevação lateral das pernas deitada', 'Ponte com elevação de perna direita', 'Ponte com elevação de perna esquerda'],
      Panturrilhas: ['Levantamento de panturrilha', 'Panturrilha unilateral'],
      Ombros: ['Elevação lateral', 'Elevação frontal', 'Desenvolvimento de ombros', 'Remada alta', 'Crucifixo inverso', 'Círculo com os braços'],
      Tríceps: ['Tríceps francês', 'Tríceps coice', 'Tríceps testa', 'Flexão fechada adaptada', 'Tríceps na cadeira'],
      Bíceps: ['Rosca direta', 'Rosca martelo', 'Rosca concentrada', 'Rosca alternada'],
      Costas: ['Remada curvada', 'Remada unilateral', 'Superman', 'Anjo invertido', 'Pullover'],
      Peito: ['Supino vertical', 'Flexão inclinada', 'Flexão com os joelhos'],
    }
    const names = Object.values(asked).flat()
    expect(new Set(names.map((n) => guessMovement(n)?.id)).size).toBe(names.length)
    for (const [region, list] of Object.entries(asked)) for (const n of list) expect([n, guessMovement(n)?.region, guessMovement(n)?.modality]).toEqual([n, region, 'Musculação'])
    expect(guessMovement('Levantamento lateral dos braços')?.id).toBe('elevacao-lateral')
    expect(guessMovement('Afundar tríceps com a cadeira')?.id).toBe('triceps-banco')
  })
  it('todo nome pronto leva a ele mesmo', () => {
    for (const m of MOVEMENTS) expect([m.name, guessMovement(m.name)?.id]).toEqual([m.name, m.id])
  })
  it('a escolha dela vale mais que o nome', () => {
    expect(movementOf({ name: 'Prancha', movement: 'nenhum' })).toBeUndefined()
    expect(movementOf({ name: 'Do meu jeito', movement: 'ponte' })?.id).toBe('ponte')
    expect(howToDo({ name: 'Prancha', steps: ['O meu passo'] }).steps).toEqual(['O meu passo'])
    expect(howToDo({ name: 'Natação', steps: [] })).toEqual({ steps: [], care: null })
  })
  it('todo movimento desenha sem erro e tem etapas por escrito', () => {
    expect(new Set(MOVEMENTS.map((m) => m.id)).size).toBe(MOVEMENTS.length)
    for (const m of MOVEMENTS) {
      expect(m.frames.length).toBeGreaterThan(1)
      for (const [p, ms, text] of m.frames) {
        expect(ms).toBeGreaterThan(0)
        expect(text).not.toBe('')
        expect(draw(p, m.muscles, m.prop, { cable: m.cable, ...m.look })).not.toMatch(/NaN|undefined/)
      }
    }
  })
  it('o corpo é possível: mão e pé dentro do alcance, cotovelo que não vira do avesso e braço que não passa pelo ombro (31/12)', () => {
    const wrong: string[] = []
    const far = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
    for (const m of MOVEMENTS)
      m.frames.forEach(([to], i) => {
        const from = m.frames[i ? i - 1 : m.frames.length - 1]![0]
        for (const [d, side] of [['R', -1], ['L', 1]] as const) {
          const reach = (k: number) => {
            const p = mix(from, to, k, m.look), l = p[d] ?? p.R, j = jointOf(p, side, m.look), w = m.look?.view ? 8.6 * side : 0
            return { hand: far(l.m, j.s), arm: (LEN.u + LEN.a) * (l.w ?? 1), foot: far(l.p, [p.h[0] - j.u[1] * w, p.h[1] + j.u[0] * w]), leg: (LEN.q * (l.q ?? 1) + LEN.s) * (l.z ?? 1) }
          }
          const steps = [0, 0.25, 0.5, 0.75, 1].map(reach)
          if (steps.some((x) => x.hand > x.arm + 3)) wrong.push(`${m.id} ${i} ${d}: mão no ar`)
          if (steps.some((x) => x.foot > x.leg + 3)) wrong.push(`${m.id} ${i} ${d}: pé no ar`)
          if (steps[0]!.hand > 40 && steps[4]!.hand > 40 && steps.some((x) => x.hand < 34)) wrong.push(`${m.id} ${i} ${d}: braço passa pelo ombro`)
          const e = [from, to].map((p) => (p[d] ?? p.R).e ?? -1)
          // de perfil o cotovelo dobra sempre para trás; de frente pode apontar para cima (mão atrás da cabeça), mas não troca no meio
          if (e[0] !== e[1] || (!m.look?.view && e[0] !== -1)) wrong.push(`${m.id} ${i} ${d}: cotovelo do avesso`)
        }
      })
    expect(wrong).toEqual([])
  })
  it('exercício que não está na biblioteca: monta a animação pelo gesto, pelo peso e pelo músculo', () => {
    const m = movementOf({ name: 'Swing com kettlebell', region: 'Glúteos', modality: 'Musculação' })!
    expect(m.id).toBe('novo:terra')
    expect([m.name, m.prop, m.muscles]).toEqual(['Swing com kettlebell', 'halter', ['gluteo']])
    expect(movementOf({ name: 'Inventado por mim', region: 'Ombros', modality: 'Musculação' })?.region).toBe('Ombros')
    expect(movementOf({ name: 'Natação' })).toBeUndefined()
    // o texto é do gesto parecido: não entra sozinho no passo a passo
    expect(howToDo({ name: 'Swing com kettlebell', steps: [] })).toEqual({ steps: [], care: null })
  })
})
