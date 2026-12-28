import { describe, expect, it } from 'vitest'
import { packMoment, tally, unpackMoment } from './connection'
import { cardAsks, MEANING_GROUPS, spreadHow, SUIT_LOOK } from './cards'
import { hasIcon } from '@/design-system/icons/Icon'
import { DRAW, dreamAsks, dreamSays, drawFrom, filterDreams, NO_FILTER, saveAsks, wordsOf } from './dreams'
import type { SpiritNode, SpiritRecord } from './entities'
import { aboutOf, linkedMatches, lookOf, matchesOf } from './property'

const rec = (data: Record<string, unknown>, date = '2026-12-01') => ({ id: 'a', kind: 'sonho', title: '', date, data, nodeIds: [] }) as unknown as SpiritRecord
describe('sonhos', () => {
  it('o que ela já tinha escrito aparece nas perguntas, e o texto principal continua onde a busca lê', () => {
    const r = rec({ descricao: 'Texto (exemplo)', lugares: ['praia'] })
    expect(dreamAsks(r).map((b) => b.text)).toEqual(['Texto (exemplo)', '', 'praia', ''])
    const b = dreamAsks(r).map((x) => (x.id === 'sonhei' ? { ...x, text: 'Outro' } : x))
    expect(saveAsks(b).descricao).toBe('Outro')
  })
  it('desenha com as palavras do sonho e filtra por mês, sentimento e busca', () => {
    expect(drawFrom(rec({ descricao: 'Eu voava sobre o mar com uma chave' }))).toEqual(['estrelas', 'pássaro', 'água', 'chave'])
    const all = [rec({ emocoes: ['medo'], descricao: 'porta' }), rec({ emocoes: ['calma'] }, '2025-10-02')]
    const run = (f: Partial<typeof NO_FILTER>) => filterDreams(all, { ...NO_FILTER, ...f }, (r) => wordsOf(r, 'simbolos')).length
    expect([run({}), run({ ano: '2025' }), run({ mes: '12' }), run({ sentimento: 'medo' }), run({ q: 'porta' }), run({ ano: '2025', sentimento: 'medo' })]).toEqual([2, 1, 1, 1, 1, 0])
  })
})
describe('propriedades', () => {
  const node = (p: Partial<SpiritNode>) => ({ id: 'n', title: 'Proteção', meta: {}, fields: [], ...p }) as unknown as SpiritNode
  it('o Sobre traz o texto da ficha antiga', () => {
    expect(aboutOf(node({ fields: [{ id: 'x', label: 'O que é para mim', type: 'longo', value: 'Antigo' }] as never }))[0]!.text).toBe('Antigo')
  })
  it('a ficha ligada entra no grupo do modelo dela', () => {
    expect(linkedMatches(matchesOf(node({})), [{ n: node({ id: 'e' }), names: ['Erva', 'Ervas'] }, { n: node({ id: 'z' }), names: ['Outra coisa'] }]).map((x) => x.group)).toEqual(['ervas', null])
  })
})
describe('ícones', () => {
  it('todos os ícones usados existem', () => {
    const p = ['Proteção', 'Banimento', 'Limpeza energética', 'Vitalidade', 'Coragem', 'Sabedoria', 'Intuição', 'Amor', 'Glamour', 'Harmonia', 'Alegria', 'Equilíbrio', 'Manifestação', 'Prosperidade', 'Cura', 'Comunicação', 'Banho', 'Óleo', 'Spray', 'Poção', 'Jars', 'Talismã', 'Amuleto', 'Feitiço', 'Encantamento', 'Ritual', 'Outra'].map((title) => lookOf({ title } as SpiritNode).icon)
    const all = [...p, ...DRAW.map((d) => d.icon), ...dreamAsks(rec({})).map((b) => b.icon!), ...dreamSays(rec({})).map((b) => b.icon!), ...[...MEANING_GROUPS.taro, ...MEANING_GROUPS.cigano].map((g) => g.icon), ...Object.values(SUIT_LOOK).map((s) => s.icon), ...cardAsks({ meta: {} } as SpiritNode).map((b) => b.icon!), ...spreadHow({ meta: {} } as SpiritNode).map((b) => b.icon!), ...matchesOf({ meta: {} } as SpiritNode).map((g) => g.icon)]
    expect(all.filter((i) => !hasIcon(i))).toEqual([])
  })
})
describe('conexão', () => {
  it('guarda como chegou, como saiu e o que usou, sem perder a observação', () => {
    const m = { antes: 'Agitada', depois: 'Leve', usei: ['Vela', 'Ervas'], intencao: 'Paz' }
    expect(unpackMoment(packMoment(m, 'nota\nduas linhas'))).toEqual({ ...m, notes: 'nota\nduas linhas' })
    expect(unpackMoment('texto antigo').notes).toBe('texto antigo')
    expect(tally(['a', 'b', 'b'])).toEqual([['b', 2], ['a', 1]])
  })
})
