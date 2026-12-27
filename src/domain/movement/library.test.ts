import { describe, expect, it } from 'vitest'
import { draw } from './figure'
import { guessMovement, howToDo, movementOf, MOVEMENTS } from './library'

describe('exercícios em movimento', () => {
  it('reconhece pelo nome, com acento, plural e nome comprido', () => {
    const id = (n: string) => guessMovement(n)?.id
    expect(id('Agachamento livre com barra')).toBe('agachamento')
    expect(id('AGACHAMENTO BÚLGARO')).toBe('avanco')
    expect(id('Flexões')).toBe('flexao')
    expect(id('Flexão de joelho deitada')).toBe('mesa-flexora')
    expect(id('Abdominal bicicleta')).toBe('bicicleta-abdominal')
    expect(id('Abdominais')).toBe('abdominal')
    expect(id('Tríceps no banco')).toBe('triceps-banco')
    expect(id('Saudação ao sol A')).toBe('saudacao-sol')
    expect(id('Natação')).toBeUndefined()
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
        expect(draw(p, m.muscles, m.prop, { cable: m.cable })).not.toMatch(/NaN|undefined/)
      }
    }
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
