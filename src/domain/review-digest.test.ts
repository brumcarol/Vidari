import { describe, expect, it } from 'vitest'
import { reviewDigest, stepsFor } from './review-questions'

describe('reviewDigest', () => {
  it('resumo pela frase, dois trechos na ordem de preferência e os sentimentos', () => {
    const d = reviewDigest({ rating: 4.5, feelings: ['emocionada', 'leve'], answers: { frase: 'Lindo e triste.', depois: 'Pensando nele por dias.', cena: 'A carta no fim.', tema: 'Luto.' } })
    expect(d.summary).toBe('Lindo e triste.')
    expect(d.bits).toEqual([
      { label: 'Trecho favorito', text: 'A carta no fim.' },
      { label: 'Como fiquei depois', text: 'Pensando nele por dias.' },
    ])
    expect(d.feelings).toEqual(['emocionada', 'leve'])
    expect(d.rating).toBe(4.5)
  })

  it('sem a frase usa as três palavras; completa com as perguntas dela; corta textos longos', () => {
    const d = reviewDigest({ feelings: [], answers: { tres_palavras: 'tenso, lindo, raro', 'q:Qual a cor?': 'Verde', personagens: 'a'.repeat(400) } })
    expect(d.summary).toBe('tenso, lindo, raro')
    expect(d.bits[0]!.text.length).toBe(170)
    expect(d.bits[1]).toEqual({ label: 'Qual a cor?', text: 'Verde' })
    expect(d.rating).toBeNull()
  })

  it('a saga usa as perguntas de livro, falando da saga', () => {
    expect(stepsFor('saga')[0]!.questions[0]!.label).toBe('Por que você escolheu a saga?')
  })
})
