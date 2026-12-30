import { describe, expect, it } from 'vitest'
import { renamedAuthor } from './artists'
import { mirrors, MIRROR, twinOfJournal, twinOfTherapy } from './diary-mirror'
import { DEFAULT_JOURNAL_CATS } from './journal'
import { buildNotices, NOTICE_PREFS } from './notices'
import { nextReview, reviewOf } from './study-review'
import type { CalendarItem } from './calendar'
import { REVIEW_TYPES } from '@/features/diary/content/tools'
import { REFLECTION_THEMES } from '@/features/diary/content/reflections'

describe('melhorias de 31/12', () => {
  const src = { now: new Date('2027-01-10T08:00:00-03:00'), today: '2027-01-10', itemsOn: () => [] as CalendarItem[], documents: [], people: [], habits: [], closed: true }
  const only = { ...NOTICE_PREFS, close: { on: false, time: '21:00' } }
  it('conta: avisa na véspera, no dia e quando atrasa; paga, não avisa mais', () => {
    const bill = { id: 'b', name: 'Internet', dueDate: '2027-01-12', status: 'pendente' as const, deletedAt: null }
    expect(buildNotices(only, { ...src, bills: [bill] }).map((n) => [n.at.slice(0, 10), n.title])).toEqual([['2027-01-11', 'Conta vence amanhã'], ['2027-01-12', 'Conta vence hoje'], ['2027-01-13', 'Conta venceu ontem'], ['2027-01-16', 'Conta atrasada']])
    expect(buildNotices(only, { ...src, bills: [{ ...bill, status: 'paga' }] })).toEqual([])
  })
  it('rotina e treino só avisam quando ela liga, na hora certa', () => {
    const itemsOn = (d: string) => (d === '2027-01-10' ? [{ key: 'r', kind: 'routine', id: 'r', title: 'Alongar', start: '10:00', done: false, pillar: null } as unknown as CalendarItem] : [])
    expect(buildNotices(only, { ...src, itemsOn, bills: [] })).toEqual([])
    expect(buildNotices({ ...only, routine: { on: true, before: 0 } }, { ...src, itemsOn, bills: [] })[0]!.at).toBe('2027-01-10T13:00:00.000Z')
  })
  it('trocar o nome do autor não solta os livros, nem mexe nos outros nomes', () => {
    expect(renamedAuthor('Ana Lima', 'ana lima', 'Ana M. Lima')).toBe('Ana M. Lima')
    expect(renamedAuthor('Zé feat. Ana Lima, Bia', 'Ana Lima', 'Ana M.')).toBe('Zé feat. Ana M., Bia')
    expect(renamedAuthor('Ana Limão', 'Ana Lima', 'X')).toBe('Ana Limão')
  })
  it('as perguntas gêmeas existem mesmo nos dois diários, e o que ela escreveu diferente fica', () => {
    const j = DEFAULT_JOURNAL_CATS.flatMap((c) => c.qs.map((q) => q.text))
    const t = [...REVIEW_TYPES[0].questions, ...REFLECTION_THEMES.flatMap((x) => x.questions)] as string[]
    for (const m of MIRROR) expect([j.includes(m.journal), t.includes(m.therapy)]).toEqual([true, true])
    expect(twinOfJournal('Pelo que sou grata?')).toBe(twinOfTherapy('Pelo que você é grata hoje que ontem passou despercebido?'))
    expect([mirrors('', 'a'), mirrors('a', 'a'), mirrors('outra coisa', 'a')]).toEqual([true, true, false])
  })
  it('revisão dos estudos: uma semana, um mês, três meses, e acaba', () => {
    const t = { info: {} as Record<string, string>, reviewed: false, studied: true, status: 'ja_iniciei' as const, completedOn: '2027-01-01', updatedAt: '2027-01-01T00:00:00Z' }
    expect(reviewOf(t, '2027-01-08')).toMatchObject({ due: '2027-01-08', round: 0 })
    expect(reviewOf({ ...t, reviewed: true }, '2027-01-08')).toBeNull()
    const one = { ...t, reviewed: true, info: nextReview(t, '2027-01-08') }
    expect(reviewOf(one, '2027-01-09')).toBeNull()
    expect(reviewOf(one, '2027-02-07')).toMatchObject({ due: '2027-02-07', round: 1 })
    const three = nextReview({ ...one, info: nextReview(one, '2027-02-07') }, '2027-05-08')
    expect(reviewOf({ ...one, info: three }, '2028-01-01')).toBeNull()
  })
})
