import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import type { CollectionName } from '@/data/collections'
import { CALENDAR_VIEWS, type Task } from '@/domain/entities'
import { suggestFor, type Suggestion } from '@/domain/inbox-suggest'
import { line } from '@/domain/central'
import { catsOf, methodsOf } from '@/domain/finance'
import { guessTripCat } from '@/domain/central'
import { guessExpenseCat } from '@/domain/quick-expense'
import { parseQuick } from '@/domain/quick-write'
import { nowISO } from '@/lib/id'
import { fold } from '@/lib/search'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { useFinSettings } from '../finance/useFinance'
import { useFood } from '../food/useFood'
import { useTripMoney } from '../trips/tripMoney'
import { ORIGIN_KEY } from './inbox'

const EMPTY: never[] = []
/** A sugestão de cada anotação e o “Levar para…”: cria no lugar certo e devolve como desfazer. */
export function useSuggest() {
  const today = todayISO()
  const books = useCollection('books').data ?? EMPTY
  const habits = useCollection('habits').data ?? EMPTY
  const people = useCollection('people').data ?? EMPTY
  const past = useCollection('fin_expenses').data ?? EMPTY
  const { settings } = useFinSettings()
  const money = useTripMoney()
  const food = useFood()
  const origins = usePreference<Record<string, string>>(ORIGIN_KEY, {})
  const task = useUpdate('tasks')
  const person = useUpdate('people')
  const event = useInsert('events')
  const expense = useInsert('fin_expenses')
  const shop = useInsert('shop_items')
  const title = useInsert('titles')
  const fragment = useInsert('poem_fragments')
  const methods = methodsOf(settings)
  const parse = useMemo(() => {
    const live = books.filter((b) => !b.deletedAt)
    const alive = habits.filter((h) => !h.archived && !h.deletedAt)
    return (t: string) => parseQuick(t, { books: live, habits: alive, methods, today })
  }, [books, habits, methods, today])
  const of = (t: Task): Suggestion | null => suggestFor(t.title, parse(t.title), people, today)

  const take = (t: Task, s: Suggestion): (() => void) => {
    const undo: (() => void)[] = []
    // o que nasceu aqui vai para a Lixeira no Desfazer (sem outro aviso por cima)
    const made = (c: CollectionName, data: object, id: string) => undo.push(() => enqueue(c, 'remove', id, { ...data, id }))
    const p = parse(t.title)
    const notes = t.notes?.trim() || null
    if (s.to === 'pendencias') {
      task.mutate({ id: t.id, patch: { area: 'pendencias', title: s.title } })
      origins.save({ [t.id]: today })
      return () => task.mutate({ id: t.id, patch: { area: 'inbox', title: t.title } })
    }
    if (s.to === 'calendario') {
      const data = { title: p.event.title, kind: 'compromisso', date: p.event.date, allDay: !p.event.time, startTime: p.event.time, endTime: null, pillar: null, recurrence: null, views: [...CALENDAR_VIEWS], location: null, notes, color: null, steps: [] }
      made('events', data, event.mutate(data))
    }
    if (s.to === 'financas') {
      const trip = money.guess(t.title, p.expense.date)
      const data = { description: s.title.slice(0, 200), amount: p.expense.amount!, date: p.expense.date, category: trip ? money.travel.id : guessExpenseCat(p.expense, catsOf(settings, 'variavel'), past) || null, paymentMethod: p.expense.method, notes: [p.expense.what && p.expense.where, notes].filter(Boolean).join('\n') || null, ...(trip ? { tripId: trip.id, tripCat: guessTripCat(t.title, trip.costs) } : {}) }
      money.ensure(data.category)
      made('fin_expenses', data, expense.mutate(data))
    }
    if (s.to === 'compras')
      p.buy.forEach((name, i) => {
        const it = food.items.find((x) => !x.deletedAt && x.kind === 'produto' && fold(x.name) === fold(name))
        const c = it ? food.marketCatOf(it.marketCat) : null
        const data = { kind: c?.gerais ? 'geral' : 'mercado', listId: null, itemId: it?.id ?? null, name, category: c?.gerais ? c.label : (it?.marketCat ?? null), image: it?.photo ?? null, qty: 1, unit: it?.unit ?? 'un', status: 'pendente', origin: 'avulso', position: Date.now() + i }
        made('shop_items', data, shop.mutate(data as never))
      })
    if (s.to === 'assistir') {
      const data = { title: s.title.slice(0, 200), kind: s.detail.startsWith('Série') ? 'serie' : 'filme', status: 'quero', genreIds: [], seasons: [], notes }
      made('titles', data, title.mutate(data as never))
    }
    if (s.to === 'poemas') {
      const data = { text: [t.title, notes].filter(Boolean).join('\n'), status: 'guardado' as const, tags: [], favorite: false, poemId: null, position: Date.now() }
      made('poem_fragments', data, fragment.mutate(data))
    }
    if (s.to === 'pessoas') {
      const who = people.find((x) => x.id === s.personId)
      if (who) {
        person.mutate({ id: who.id, patch: { told: [line([t.title, notes].filter(Boolean).join('\n'), { at: today }), ...who.told] } })
        undo.push(() => person.mutate({ id: who.id, patch: { told: who.told } }))
      }
    }
    // a anotação cumpriu o papel: fica como resolvida
    task.mutate({ id: t.id, patch: { status: 'concluido', completedAt: nowISO() } })
    undo.push(() => task.mutate({ id: t.id, patch: { status: t.status, completedAt: null } }))
    return () => undo.forEach((f) => f())
  }
  return { of, take }
}
