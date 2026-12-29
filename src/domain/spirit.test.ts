import { spiritFixes } from './spirit'
import { describe, expect, it } from 'vitest'
import type { RoutineBlock, SpiritNode } from './entities'
import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { phaseNameOn } from '@/lib/moon'
import { calendarItemsOn } from './calendar'
import { routineDueOn } from './routine'
import { applyTemplate, canMoveInto, celebrationDate, celebrationsOn, fullMoonPatch, fullMoons, kidsMap, positionAt, seasonDays, spiritRoutineSeed, spiritSeed, subtree } from './spirit'
import { makeFields } from './spirit-catalog'

const nodes = spiritSeed('x').map((n) => ({ ...n, createdAt: '', updatedAt: '' })) as SpiritNode[]
const named = (t: string, book?: string) => nodes.find((n) => n.title === t && (!book || n.book === book))!
const blocks = spiritRoutineSeed('x').map((b) => ({ ...b, createdAt: '', updatedAt: '' })) as RoutineBlock[]

describe('Espiritualidade: estrutura inicial', () => {
  it('tem os 4 livros e os 2 dos baralhos, 78 cartas do Tarô, 36 do Baralho Cigano, 8 Sabás, 12 Esbás, 16 propriedades e 10 tipos', () => {
    const count = (f: (n: SpiritNode) => boolean) => nodes.filter(f).length
    expect(count((n) => n.kind === 'livro')).toBe(6)
    expect(count((n) => n.book === 'taro' && n.kind === 'carta')).toBe(78)
    expect(count((n) => n.book === 'cigano' && n.kind === 'carta')).toBe(36)
    expect(count((n) => n.meta.group === 'saba')).toBe(8)
    expect(count((n) => n.meta.group === 'esba')).toBe(12)
    expect(count((n) => n.kind === 'propriedade')).toBe(16)
    expect(count((n) => n.kind === 'tipo')).toBe(10)
  })
  it('ids nunca se repetem e o pai vem sempre antes, no mesmo livro', () => {
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length)
    const seen = new Map<string, SpiritNode>()
    for (const n of nodes) {
      if (n.parentId) expect(seen.get(n.parentId)?.book).toBe(n.book)
      seen.set(n.id, n)
    }
    expect(spiritSeed('y')[0]!.id).not.toBe(nodes[0]!.id)
  })
  it('não traz texto pronto em nenhuma ficha', () => {
    expect(nodes.every((n) => !n.plain && !n.summary && n.fields.every((f) => !f.value))).toBe(true)
  })
})

describe('Espiritualidade: datas', () => {
  it('Sabás do Hemisfério Sul', () => {
    const d = (t: string) => celebrationDate(named(t), 2027)
    expect(d('Lughnasadh')).toBe('2027-02-01')
    expect(d('Samhain')).toBe('2027-04-30')
    expect(d('Yule')).toBe('2027-06-21')
    expect(d('Imbolc')).toBe('2027-08-01')
    expect(d('Beltane')).toBe('2027-10-31')
    expect(d('Litha')).toBe('2027-12-21')
    expect(seasonDays(2027)[0]).toBe('2027-03-20')
    expect(seasonDays(2027)[2]).toBe('2027-09-23')
  })
  it('cada Esbá é a Lua cheia do seu mês, e a data que ela escolher vale mais', () => {
    expect(celebrationDate(named('Lua do Feno'), 2027)).toBe('2027-01-22')
    expect(phaseNameOn('2027-01-22')).toBe('Lua cheia')
    expect(fullMoons(2027)).toHaveLength(12)
    const own = { ...named('Lua do Feno'), meta: { ...named('Lua do Feno').meta, dates: { 2027: '2027-01-23' } } }
    expect(celebrationDate(own, 2027)).toBe('2027-01-23')
    expect(celebrationDate(own, 2028)).not.toBe('2028-01-23')
    expect(celebrationsOn(nodes, '2027-02-01').map((n) => n.title)).toEqual(['Lughnasadh'])
  })
})

describe('Espiritualidade: rotina por dia e fase da Lua', () => {
  const days = Array.from({ length: 365 }, (_, i) => addDaysISO('2027-01-01', i))
  it('a segunda só em Lua cheia ou nova; a sexta e o sábado sempre', () => {
    const mon = days.filter((d) => routineDueOn(blocks[0]!, d))
    expect(mon.length).toBeGreaterThan(0)
    expect(mon.every((d) => weekdayOfISO(d) === 1 && ['Lua cheia', 'Lua nova'].includes(phaseNameOn(d)))).toBe(true)
    expect(days.filter((d) => routineDueOn(blocks[4]!, d))).toHaveLength(days.filter((d) => weekdayOfISO(d) === 5).length)
  })
  it('o ritual mensal de Pombagira cai em cada Lua cheia e o devocional, todo dia', () => {
    const full = blocks.find((b) => b.title === 'Ritual da Lua Cheia')!
    expect(days.filter((d) => routineDueOn(full, d))).toEqual(fullMoons(2027))
    expect(days.every((d) => routineDueOn(blocks.find((b) => b.title === 'Devocional da noite')!, d))).toBe(true)
  })
  it('as duas rotinas são independentes', () => {
    expect(blocks.filter((b) => b.spiritArea === 'bruxaria')).toHaveLength(7)
    expect(blocks.filter((b) => b.spiritArea === 'pombagira')).toHaveLength(4)
  })
  it('o ritual da Lua Cheia: junto, em sequência ou separado', () => {
    expect(fullMoonPatch({ mode: 'junto', with: 'Outra' }, []).title).toContain('junto com Outra')
    const seq = fullMoonPatch({ mode: 'sequencia', with: 'Outra' }, [{ id: 'a', title: 'Meu passo' }] as never)
    expect(seq.steps!.map((s) => s.title)).toEqual(['Pombagira', 'Meu passo', 'Outra'])
    expect(fullMoonPatch({ mode: 'separado', with: 'Outra' }, seq.steps).steps!.map((s) => s.title)).toEqual(['Meu passo'])
    expect(fullMoonPatch({}, []).title).toBe('Ritual da Lua Cheia')
  })
})

describe('Espiritualidade: calendário', () => {
  it('mostra a celebração, a prática marcada, a tiragem e o sonho do dia, com o mesmo id', () => {
    const base = { data: {}, nodeIds: [], cards: [], materials: [], photos: [], links: [], favorite: false, createdAt: '', updatedAt: '' }
    const recs = [
      { ...base, id: 'r1', kind: 'realizacao', title: 'Prática', date: '2027-02-01', done: false },
      { ...base, id: 'r2', kind: 'sonho', title: 'Sonho', date: '2027-02-01', done: true },
    ]
    const data = { events: [], eventLogs: [], tasks: [], taskLogs: [], routine: [], routineLogs: [], habits: [], habitLogs: [], houseTasks: [], houseRooms: [], spiritNodes: nodes, spiritRecords: recs }
    const items = calendarItemsOn(data as never, '2027-02-01', null)
    expect(items.map((i) => [i.kind, i.id, i.checkable])).toEqual([['spirit', named('Lughnasadh').id, false], ['spirit', 'r1', true], ['spirit', 'r2', false]])
  })
})

describe('Espiritualidade: árvore e modelos', () => {
  it('não deixa pôr um capítulo dentro dele mesmo', () => {
    const kids = kidsMap(nodes)
    const enc = named('Enciclopédia dos Elementos')
    const el = named('Elementos')
    expect(canMoveInto(enc.id, el.id, kids)).toBe(false)
    expect(canMoveInto(el.id, null, kids)).toBe(true)
    expect(subtree(enc.id, kids).map((n) => n.title)).toContain('Água')
  })
  it('quem perdeu o capítulo aparece na raiz do livro', () => {
    const kids = kidsMap(nodes.filter((n) => n.title !== 'Enciclopédia dos Elementos'))
    expect(kids.get('raiz:bruxaria-grimorio')!.map((n) => n.title)).toContain('Ervas')
  })
  it('a posição fica entre os vizinhos', () => {
    const l = [{ position: 1 }, { position: 2 }] as SpiritNode[]
    expect(positionAt(l, 1)).toBe(1.5)
    expect(positionAt(l, 2)).toBe(3)
    expect(positionAt(l, 0)).toBe(0)
  })
  it('trocar de modelo guarda o que já estava escrito', () => {
    const cur = makeFields([['Origem'], ['Meu campo']]).map((f) => ({ ...f, value: `v ${f.label}` }))
    const out = applyTemplate(cur, makeFields([['Origem'], ['História']]))
    expect(out.map((f) => [f.label, f.value])).toEqual([['Origem', 'v Origem'], ['História', ''], ['Meu campo', 'v Meu campo']])
  })
})

describe('acertos da semente (28/12)', () => {
  it('troca só o que ela não mudou e não repete', () => {
    const n = (id: string, title: string, builtinKey: string, meta = {}) => ({ id, title, builtinKey, meta, deletedAt: null })
    const nodes = [n('a', 'Lua de Feno', 'esba:Lua de Feno'), n('b', 'Meu nome (exemplo)', 'esba:Lua de Milho'), n('c', 'Lughnasadh', 'saba:Lughnasadh', { md: '02-02' }), n('d', 'Lughnasadh', 'saba:Lughnasadh', { md: '02-05' })]
    expect(spiritFixes(nodes as never)).toEqual([{ id: 'a', patch: { title: 'Lua do Feno' } }, { id: 'c', patch: { meta: { md: '02-01' } } }])
  })
})
