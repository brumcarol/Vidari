import { describe, expect, it } from 'vitest'
import { validateWritingsSearch } from './search'
import { writingsOf, type WritingsInput } from './writings'

const at = (d: string) => `${d}T15:00:00.000Z`
const row = (id: string, d: string, x: object) => ({ id, createdAt: at(d), updatedAt: at(d), ...x }) as never
const none: WritingsInput = { days: [], pages: [], entries: [], sessions: [], readings: [], books: [], reviews: [], reviewName: () => 'Livro (exemplo)', items: [], records: [], free: [], nodes: [], poems: [], fragments: [], hobbies: [], notes: [], topics: [] }

describe('Tudo que escrevi', () => {
  it('junta os diários, a leitura e as avaliações no dia de cada um', () => {
    const list = writingsOf({
      ...none,
      days: [row('d1', '2026-12-30', { day: '2026-12-30', answers: { a: { q: 'Como foi meu dia?', a: 'Bom.' }, b: { q: 'Vazia', a: ' ' } }, freeText: 'Livre.' })],
      books: [row('b1', '2026-12-01', { title: 'Livro (exemplo)', readingLog: [{ id: 'l1', date: '2026-12-29', page: 40, note: 'Gostei daqui.' }] })],
      readings: [row('r1', '2026-12-30', { bookId: 'b1', date: '2026-12-30', page: 90, body: 'Que capítulo.', quotes: [{ id: 'q', text: 'Uma frase', page: 88 }] })],
      reviews: [row('v1', '2026-12-30', { targetType: 'livro', targetId: 'b1', status: 'feita', answers: { 'q:O que ficou?': 'A saudade.' }, links: [], feelings: [], aspects: {} })],
    })
    expect(list.map((w) => [w.day, w.src])).toEqual([['2026-12-29', 'leitura'], ['2026-12-30', 'diario'], ['2026-12-30', 'leitura'], ['2026-12-30', 'avaliacao']])
    expect(list[1]!.parts).toEqual([{ q: 'Como foi meu dia?', a: 'Bom.' }, { q: 'Escrita livre', a: 'Livre.' }])
    expect(list[2]!.parts.map((p) => p.a)).toEqual(['Que capítulo.', '“Uma frase”'])
    expect(list[3]!.parts).toEqual([{ q: 'O que ficou?', a: 'A saudade.' }])
    expect(list[3]!.go.params).toEqual({ tipo: 'avaliacao', id: 'v1' })
  })
  it('sessão respondida em dois dias fica um pedaço em cada dia; apagado e vazio não aparecem', () => {
    const list = writingsOf({
      ...none,
      sessions: [row('s1', '2026-12-10', { journey: 'quem-sou-eu', chapter: 1, round: 1, status: 'andamento', step: 0, lastAt: at('2026-12-12'), answers: { a: { q: 'Um?', a: 'Primeiro.', at: at('2026-12-10') }, b: { q: 'Dois?', a: 'Segundo.', at: at('2026-12-12') } } })],
      poems: [row('p1', '2026-12-11', { title: 'Poema (exemplo)', body: 'Verso' }), row('p2', '2026-12-11', { body: 'Some', deletedAt: at('2026-12-12') }), row('p3', '2026-12-11', { title: 'Só título', body: '' })],
    })
    const poems = list.filter((w) => w.src === 'poema')
    expect(poems.map((w) => w.title)).toEqual(['Poema (exemplo)'])
    const ses = list.filter((w) => w.src === 'terapeutico')
    expect(ses.map((w) => [w.day, w.parts[0]!.a])).toEqual([['2026-12-10', 'Primeiro.'], ['2026-12-12', 'Segundo.']])
  })
  it('as folhas dela entram; as que vêm com o app, não', () => {
    const node = (id: string, x: object) => row(id, '2026-12-18', { book: 'bruxaria-sombras', kind: 'pagina', title: 'Folha (exemplo)', plain: 'Texto dela.', fields: [], materials: [], resources: [], meta: {}, ...x })
    const list = writingsOf({ ...none, nodes: [node('n1', {}), node('n2', { builtinKey: 'pronta' }), node('n3', { plain: '' })] })
    expect(list.map((w) => w.key)).toEqual(['n-n1'])
  })
  it('o endereço só aceita dia, visão e origem válidos', () => {
    expect(validateWritingsSearch({ d: '2026-12-30', v: 'mes', de: 'leitura' })).toEqual({ d: '2026-12-30', v: 'mes', de: 'leitura' })
    expect(validateWritingsSearch({ d: 'x', v: 'y', de: '<b>' })).toEqual({})
  })
})
