import { describe, expect, it } from 'vitest'
import { favCategorySchema, favQuestionSchema, type FavEdition, type FavItem, type FavQuestion } from './entities'
import { linkedRoute } from './calendar'
import { answerRows, editionId, editionsDueOn, exclusive, FAV_PREFS, favNumbers, favSeed, monthLong, namesakes, questionsFor, sameItem, setAnswer, shiftMonth, taskDateOf } from './favorites'

const item = (id: string, month: string, p: Partial<FavItem> = {}): FavItem => ({ id, month, createdAt: '2027-01-01', updatedAt: '', snapshot: {}, tags: [], answers: [], main: false, top: false, position: 0, ...p })
const ref = (id: string) => ({ refType: 'livro', refId: id })
const edition = (month: string, p: Partial<FavEdition> = {}): FavEdition => ({ id: month, month, createdAt: '', updatedAt: '', coverMode: 'favoritos', photos: [], answers: [], layout: [], done: false, ...p })

describe('meses e tarefa', () => {
  it('anda pelos meses e escreve o nome', () => {
    expect([shiftMonth('2027-01', -1), shiftMonth('2026-12', 1), shiftMonth('2027-05', -12), monthLong('2027-05')]).toEqual(['2026-12', '2027-01', '2026-05', 'maio de 2027'])
  })
  it('a tarefa cai no último dia, uma só, e pode mudar no geral ou num mês', () => {
    const p = { ...FAV_PREFS, since: '2026-12' }
    expect(taskDateOf('2027-02', undefined, p)).toBe('2027-02-28')
    expect(taskDateOf('2028-02', undefined, p)).toBe('2028-02-29')
    expect(taskDateOf('2027-05', undefined, { day: 20 })).toBe('2027-05-20')
    const days = Array.from({ length: 31 }, (_, i) => `2027-05-${String(i + 1).padStart(2, '0')}`)
    expect(days.flatMap((d) => editionsDueOn(d, [edition('2027-05')], p)).map((x) => x.month)).toEqual(['2027-05'])
    // levada para o mês seguinte: sai do dia 31 e continua sendo a edição de maio
    const moved = [edition('2027-05', { taskDate: '2027-06-02' })]
    expect(editionsDueOn('2027-05-31', moved, p)).toEqual([])
    expect(editionsDueOn('2027-06-02', moved, p).map((x) => x.month)).toEqual(['2027-05'])
    expect(editionsDueOn('2026-11-30', [], p)).toEqual([])
    expect(editionsDueOn('2027-05-31', [], { ...p, on: false })).toEqual([])
    expect(linkedRoute('fav', '2027-05')).toEqual({ to: '/palavras/favoritos-do-mes', search: { m: '2027-05' } })
  })
  it('o mesmo mês tem sempre a mesma edição', () => {
    expect(editionId('a', '2027-05')).toBe(editionId('a', '2027-05'))
    expect(editionId('a', '2027-05')).not.toBe(editionId('a', '2027-06'))
  })
})

describe('estrutura inicial e perguntas', () => {
  it('traz as 8 categorias e todas as perguntas, válidas e sem repetir id', () => {
    const { categories, questions } = favSeed('local')
    expect(categories.map((c) => c.subs.length)).toEqual([17, 11, 14, 19, 16, 16, 11, 24])
    expect(questions).toHaveLength(11 + 8 + 6 + 5 + 5 + 5 + 7 + 5)
    const t = { createdAt: '', updatedAt: '' }
    for (const c of categories) {
      expect(favCategorySchema.safeParse({ ...c, ...t }).success).toBe(true)
      expect(new Set(c.subs.map((s) => s.id)).size).toBe(c.subs.length)
    }
    for (const q of questions) expect(favQuestionSchema.safeParse({ ...q, ...t }).success).toBe(true)
    expect(new Set([...categories, ...questions].map((x) => x.id)).size).toBe(categories.length + questions.length)
  })
  const q = (id: string, p: Partial<FavQuestion> = {}): FavQuestion => ({ id, text: id, scope: 'favorito', active: true, archived: false, position: 0, createdAt: id, updatedAt: '', ...p })
  it('as da categoria vêm primeiro; desligada, arquivada e de outra subcategoria não aparecem', () => {
    const list = [q('geral'), q('a', { categoryId: 'c' }), q('b', { categoryId: 'c', subId: 's' }), q('x', { active: false }), q('y', { archived: true }), q('z', { scope: 'edicao' })]
    expect(questionsFor(list, { categoryId: 'c', subId: 's' }).map((x) => x.id)).toEqual(['a', 'b', 'geral'])
    expect(questionsFor(list, { categoryId: 'c' }).map((x) => x.id)).toEqual(['a', 'geral'])
  })
  it('mudar ou apagar a pergunta não mexe na resposta antiga', () => {
    let a = setAnswer([], { id: 'q1', text: 'Texto antigo?' }, 'Sim')
    a = setAnswer(a, { id: 'q1', text: 'Texto novo?' }, 'Sim, muito')
    expect(a).toEqual([{ id: 'q1', q: 'Texto antigo?', a: 'Sim, muito' }])
    expect(answerRows([], a)).toEqual([{ id: 'q1', text: 'Texto antigo?', a: 'Sim, muito' }])
    expect(setAnswer(a, { id: 'q1', text: '' }, '  ')).toEqual([])
  })
})

describe('o mesmo favorito e os números', () => {
  const items = [item('1', '2027-04', ref('L')), item('2', '2027-05', ref('L')), item('3', '2026-05', ref('L')), item('4', '2027-05', { title: 'Praia' }), item('5', '2027-04', { title: 'praia' }), item('6', '2027-05', { ...ref('K'), categoryId: 'c', subId: 's' })]
  it('reconhece pelo registro; manual de mesmo nome só com confirmação', () => {
    expect(sameItem(items, items[1]!).map((x) => x.month)).toEqual(['2026-05', '2027-04', '2027-05'])
    expect(sameItem(items, items[3]!)).toHaveLength(1)
    expect(namesakes(items, items[3]!).map((x) => x.id)).toEqual(['5'])
    const ok = items.map((x) => (x.title ? { ...x, refType: 'manual', refId: '4' } : x))
    expect(sameItem(ok, ok[3]!)).toHaveLength(2)
    expect(namesakes(ok, ok[3]!)).toEqual([])
    expect(favNumbers(ok, '2027-05', '2027-05', () => null).manual).toBe(1)
  })
  it('conta, tira a média só do que tem nota e acha os meses seguidos', () => {
    const n = favNumbers(items, '2027-01', '2027-12', (i) => (i.id === '1' ? 4 : i.id === '2' ? 5 : null))
    expect([n.total, n.linked, n.manual, n.average, n.rated]).toEqual([5, 3, 2, 4.5, 2])
    expect(n.months.filter((m) => m.n).map((m) => [m.month, m.n])).toEqual([['2027-04', 2], ['2027-05', 3]])
    expect(n.consecutive.map((x) => [x.key, x.streak])).toEqual([['livro:L', 2]])
    // o livro L já tinha sido escolhido em 2026: a descoberta de 2027 é só o K
    expect(n.discoveries.map((x) => x.id)).toEqual(['6'])
    expect(favNumbers([], '2027-01', '2027-01', () => null).average).toBeNull()
  })
  it('principal e favorito do mês: um só de cada', () => {
    const list = [item('a', '2027-05', { categoryId: 'c', main: true, top: true }), item('b', '2027-05', { categoryId: 'c' }), item('d', '2027-05', { categoryId: 'e', main: true })]
    expect(exclusive(list, list[1]!, 'main')).toEqual([{ id: 'a', patch: { main: false } }, { id: 'b', patch: { main: true } }])
    expect(exclusive(list, list[2]!, 'top').map((x) => x.id)).toEqual(['a', 'd'])
    expect(exclusive(list, list[0]!, 'main')).toEqual([{ id: 'a', patch: { main: false } }])
  })
})
