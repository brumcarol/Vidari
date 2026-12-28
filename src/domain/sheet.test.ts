import { describe, expect, it } from 'vitest'
import type { SpiritNode, SpiritRecord } from './entities'
import { colorOfWord, meaningOf, planOf, stepsOfRitual, toggleInRitual } from './sheet'
import { newNode } from './spirit'

const node = (p: Partial<SpiritNode>) => ({ ...newNode({ book: 'ano', kind: 'celebracao', title: 'Festa (exemplo)' }), id: 'a', createdAt: '', updatedAt: '', ...p }) as SpiritNode

describe('folhas da Espiritualidade', () => {
  it('o que já estava escrito na ficha antiga não se perde', () => {
    const n = node({ meta: { group: 'esba' }, fields: [{ id: 'origem', label: 'Origem', type: 'longo', value: 'texto (exemplo)' }] })
    expect(meaningOf(n).at(-1)).toMatchObject({ title: 'Origem', text: 'texto (exemplo)' })
    expect(planOf({ data: { intencao: 'antes' }, materials: [{ id: 'm', name: 'vela', qty: '2', have: true }] } as unknown as SpiritRecord)).toMatchObject([{ text: 'antes' }, { items: [{ t: 'vela · 2', ok: true }] }, {}, {}, {}])
  })
  it('um ritual traz as etapas; tirar leva embora só o que veio dele', () => {
    const r = node({ id: 'r', kind: 'pratica', title: 'Ritual', fields: [{ id: 'u', label: 'Utensílios', type: 'lista', value: 'taça' }, { id: 'e', label: 'Execução', type: 'lista', value: 'abrir\nfechar' }] })
    const p = node({ id: 'p', kind: 'pratica', title: 'Banho' })
    expect(stepsOfRitual(r).map((s) => s.t)).toEqual(['abrir', 'fechar'])
    const all = toggleInRitual(toggleInRitual([], r, true), p, false)
    expect(all.map((s) => [s.t, s.k])).toEqual([['abrir', 'etapa'], ['fechar', 'etapa'], ['Banho', 'pratica']])
    expect(toggleInRitual(all, r, true).map((s) => s.t)).toEqual(['Banho'])
  })
  it('só cor vira bolinha', () => {
    expect(colorOfWord('Vermelho')).toBe('#c23b36')
    expect(colorOfWord('verde escuro')).toBe('#355937')
    expect(colorOfWord('alecrim')).toBeNull()
  })
})
