import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import type { CalendarEvent, Habit, RoutineBlock, ShopItem, Task } from '@/domain/entities'
import { CALENDAR_VIEWS } from '@/domain/entities'
import { catsOf, methodsOf } from '@/domain/finance'
import { guessExpenseCat } from '@/domain/quick-expense'
import { parseQuick, type QuickKind } from '@/domain/quick-write'
import { useToggleHabit } from '@/domain/hooks'
import { dateShort, todayISO } from '@/lib/format'
import { fold } from '@/lib/search'
import { useReadPages } from '../books/useReadPages'
import { PillSelect } from '../common/Toolbar'
import { takeParcels } from '@/domain/credit-card'
import { useCardBuy, useCardChoice } from '../finance/cardBuy'
import { useFinSettings } from '../finance/useFinance'
import { MicButton } from './MicButton'
import { useFood } from '../food/useFood'
import { useTripChoice } from '../trips/tripMoney'

const KINDS: [QuickKind, string, string][] = [
  ['pendencia', 'Pendência', 'Guardar em Pendências'],
  ['rotina', 'Rotina', 'Guardar na Rotina'],
  ['habito', 'Hábito', 'Marcar o hábito'],
  ['compromisso', 'Compromisso', 'Guardar no Calendário'],
  ['gasto', 'Gasto', 'Guardar em Despesas variáveis'],
  ['compra', 'Compra', 'Pôr na lista de compras'],
  ['leitura', 'Leitura', 'Guardar no Diário de leitura'],
  ['caixa', 'Anotação', 'Guardar na Caixa de entrada'],
]
const EXAMPLES = ['dentista amanhã 15h', 'lavar roupa toda segunda', 'renovar a carteirinha', 'mercado 32,50 pix', 'comprar sabão', 'li 20 páginas']
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function QuickWriteForm({ onDone }: { onDone: () => void }) {
  const today = todayISO()
  const books = useCollection('books').data
  const habits = useCollection('habits').data
  const logs = useCollection('habit_logs').data
  const expenses = useCollection('fin_expenses').data
  const { settings } = useFinSettings()
  const food = useFood()
  const readPages = useReadPages()
  const toggleHabit = useToggleHabit()
  const insertEvent = useInsert('events')
  const removeEvent = useRemove('events')
  const buy = useCardBuy()
  const insertBlock = useInsert('routine_blocks')
  const removeBlock = useRemove('routine_blocks')
  const insertHabit = useInsert('habits')
  const removeHabit = useRemove('habits')
  const insertShop = useInsert('shop_items')
  const removeShop = useRemove('shop_items')
  const insertTask = useInsert('tasks')
  const removeTask = useRemove('tasks')
  const [text, setText] = useState('')
  const [forced, setForced] = useState<QuickKind | null>(null)
  const [bookId, setBookId] = useState<string | null>(null)
  const [habitId, setHabitId] = useState<string | null>(null)
  const [cat, setCat] = useState<string | null>(null)

  const live = useMemo(() => (books ?? []).filter((b) => !b.deletedAt), [books])
  const alive = useMemo(() => (habits ?? []).filter((h) => !h.archived && !h.deletedAt), [habits])
  const inParcels = useMemo(() => takeParcels(text), [text])
  const p = useMemo(() => {
    const ctx = { books: live, habits: alive, methods: methodsOf(settings), today }
    // “em 3x” só é parcela num gasto; “3 vezes por semana” é outra coisa
    const cut = inParcels.n > 1 ? parseQuick(inParcels.text, ctx) : null
    return cut?.kind === 'gasto' ? cut : parseQuick(text, ctx)
  }, [text, inParcels, live, alive, settings, today])
  const kind = forced ?? p.kind
  const reading = live.filter((b) => b.status === 'lendo')
  const book = live.find((b) => b.id === (bookId ?? p.read.bookId))
  const habit = alive.find((h) => h.id === (habitId ?? p.habitId))
  const card = useCardChoice(p.expense.method, { parcels: inParcels.n })
  const trip = useTripChoice(text, p.expense.date)
  const cats = trip.trip ? trip.withTravel : catsOf(settings, 'variavel')
  const past = useMemo(() => [...(expenses ?? [])].sort((a, b) => b.date.localeCompare(a.date)), [expenses])
  const category = cat ?? (trip.trip ? trip.travel.id : guessExpenseCat(p.expense, cats, past))
  const day = (iso: string) => (iso === today ? 'hoje' : dateShort(iso))
  const e = p.expense
  // o que se repete; escolhido à mão sem dizer quando, vale todo dia
  const again = p.repeat ?? { title: p.event.title, frequency: 'diaria' as const, weekdays: [], monthDays: [], time: p.event.time, label: 'todo dia' }
  const todoTitle = text.trim().charAt(0).toUpperCase() + text.trim().slice(1)

  const chips: [string, string | null, boolean?][] =
    kind === 'leitura' ? [['Livro', book?.title ?? null, true], p.read.toPage != null ? ['Parei na página', String(p.read.toPage)] : ['Páginas', p.read.pages ? String(p.read.pages) : null, true]]
    : kind === 'gasto' ? [['Valor', e.amount ? money(e.amount) : null, true], ['Onde', e.where], ['O que foi', e.what], ['Como paguei', e.method], ['Dia', day(e.date)]]
    : kind === 'compromisso' ? [['O quê', p.event.title || null, true], ['Dia', day(p.event.date)], ['Hora', p.event.time ?? 'o dia todo']]
    : kind === 'habito' ? (habit ? [['Hábito', habit.name, true], ['Dia', 'hoje']] : [['Hábito novo', again.title || null, true], ['Quando', again.label]])
    : kind === 'rotina' ? [['Atividade', again.title || null, true], ['Repete', again.label], ['Hora', again.time ?? 'sem hora']]
    : kind === 'pendencia' ? [['Pendência', text.trim() ? todoTitle : null, true], ['Prazo', 'sem prazo']]
    : kind === 'compra' ? p.buy.map((b): [string, string] => ['Comprar', b])
    : [['Anotação', text.trim() || null, true]]
  const ready = !!text.trim() && chips.length > 0 && chips.every(([, v, need]) => !need || !!v)

  const undo = (message: string, onClick: () => void) => toast({ message, action: { label: 'Desfazer', onClick } })
  const save = () => {
    if (!ready) return
    if (kind === 'leitura' && book) readPages(book, p.read)
    if (kind === 'gasto' && e.amount) {
      const data = { description: (e.what ?? e.where ?? cats.find((c) => c.id === category)?.name ?? 'Gasto').slice(0, 200), amount: e.amount, date: e.date, category: category || null, paymentMethod: e.method, notes: e.what && e.where ? e.where : null, ...trip.fields }
      trip.ensure(data.category)
      const made = buy.add(data, card.choice)
      undo(`${money(e.amount)} em Despesas variáveis${trip.trip ? ` e na viagem ${trip.trip.name}` : ''}.`, made.undo)
    }
    if (kind === 'compromisso') {
      const data = { title: p.event.title, kind: 'compromisso', date: p.event.date, allDay: !p.event.time, startTime: p.event.time, endTime: null, pillar: null, recurrence: null, views: [...CALENDAR_VIEWS], location: null, notes: null, color: null, steps: [] }
      const id = insertEvent.mutate(data)
      undo(`${p.event.title}, ${day(p.event.date)}${p.event.time ? ` às ${p.event.time}` : ''}, no Calendário.`, () => removeEvent.mutate({ ...data, id } as unknown as CalendarEvent, 'Compromisso desfeito'))
    }
    if (kind === 'habito' && habit) {
      const log = logs?.find((l) => l.habitId === habit.id && l.date === today)
      toggleHabit(habit.id, today, log?.id ?? null, true)
      toast({ message: `Hábito marcado: ${habit.name}.` })
    }
    if (kind === 'habito' && !habit) {
      const data = { name: again.title.slice(0, 200), pillar: null, frequency: again.frequency === 'diaria' ? ('diario' as const) : again.frequency === 'semanal' ? ('semanal' as const) : ('mensal' as const), weekdays: again.frequency === 'diaria' ? ALL_DAYS : again.weekdays, target: again.frequency === 'diaria' || again.weekdays.length ? null : 1, archived: false, position: Date.now() }
      const id = insertHabit.mutate(data)
      undo(`Hábito novo: ${data.name}, ${again.label}.`, () => removeHabit.mutate({ ...data, id } as unknown as Habit, 'Hábito desfeito'))
    }
    if (kind === 'rotina') {
      const f = again.frequency
      const data = { title: again.title, startTime: again.time, endTime: null, weekdays: f === 'diaria' ? ALL_DAYS : again.weekdays, frequency: f === 'diaria' ? ('diario' as const) : f === 'semanal' ? ('semanal' as const) : ('mensal' as const), monthDays: again.monthDays, target: f === 'diaria' || again.weekdays.length || again.monthDays.length ? null : 1, pillar: null, habitId: null, spiritual: false, steps: [], position: Date.now() }
      const id = insertBlock.mutate(data)
      undo(`${data.title} na Rotina, ${again.label}.`, () => removeBlock.mutate({ ...data, id } as unknown as RoutineBlock, 'Atividade desfeita'))
    }
    if (kind === 'pendencia') {
      const data = { title: todoTitle.slice(0, 500), notes: null, area: 'pendencias' as const, status: 'pendente' as const, position: Date.now() }
      const id = insertTask.mutate(data)
      undo('Guardado em Pendências.', () => removeTask.mutate({ ...data, id } as unknown as Task, 'Pendência desfeita'))
    }
    if (kind === 'compra') {
      const made = p.buy.map((name, i) => {
        // o que já está no Estoque leva a categoria, a unidade e a foto de lá
        const it = food.items.find((x) => !x.deletedAt && x.kind === 'produto' && fold(x.name) === fold(name))
        const c = it ? food.marketCatOf(it.marketCat) : null
        const data = { kind: c?.gerais ? 'geral' : 'mercado', listId: null, itemId: it?.id ?? null, name, category: c?.gerais ? c.label : (it?.marketCat ?? null), image: it?.photo ?? null, qty: 1, unit: it?.unit ?? 'un', status: 'pendente', origin: 'avulso', position: Date.now() + i }
        return { ...data, id: insertShop.mutate(data as never) }
      })
      undo(`${p.buy.length === 1 ? p.buy[0] : `${p.buy.length} itens`} na lista de compras.`, () => made.forEach((m) => removeShop.mutate(m as unknown as ShopItem, 'Compra desfeita')))
    }
    if (kind === 'caixa') {
      const data = { title: text.trim().split('\n')[0]!.slice(0, 500), notes: text.trim().split('\n').slice(1).join('\n').trim() || null, area: 'inbox' as const, status: 'pendente' as const, position: Date.now() }
      const id = insertTask.mutate(data)
      undo('Guardado na Caixa de entrada.', () => removeTask.mutate({ ...data, id } as unknown as Task, 'Anotação desfeita'))
    }
    onDone()
  }

  return (
    <form
      className="dk-body"
      onSubmit={(ev) => {
        ev.preventDefault()
        save()
      }}
    >
      <input className="dk-in" aria-label="Escreva do seu jeito" autoFocus autoComplete="off" value={text} maxLength={500} placeholder="li 20 páginas, dentista dia 5 às 14h…" onChange={(ev) => (setText(ev.target.value), setForced(null), setBookId(null), setHabitId(null), setCat(null))} />
      <MicButton onText={(t) => (setText(t.slice(0, 500)), setForced(null))} />
      {text.trim() ? (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Que tipo de coisa é">
            {KINDS.map(([k, label]) => (
              <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setForced(k)}>
                {label}
              </button>
            ))}
          </div>
          <ul className="dk-chips" aria-label="O que eu entendi">
            {chips.map(([k, v, need], i) => (
              <li key={k + i} className={v ? undefined : 'is-off'}>
                {k}: {v ?? (need ? 'falta' : 'sem')}
              </li>
            ))}
          </ul>
          {kind === 'leitura' && (!p.read.bookId || !!bookId) && <PillSelect label="Livro" value={book?.id ?? ''} onChange={setBookId} options={[{ value: '', label: 'Escolher o livro' }, ...(reading.length ? reading : live).map((b) => ({ value: b.id, label: b.title }))]} />}
          {kind === 'habito' && alive.length > 0 && (!p.habitId || !!habitId) && <PillSelect label="Hábito" value={habit?.id ?? ''} onChange={setHabitId} options={[{ value: '', label: 'criar um novo' }, ...alive.map((h) => ({ value: h.id, label: h.name }))]} />}
          {kind === 'gasto' && <PillSelect label="Categoria" value={category} onChange={setCat} options={cats.map((c) => ({ value: c.id, label: c.name }))} />}
          {kind === 'gasto' && card.pills}
          {kind === 'gasto' && trip.pills}
          {kind === 'gasto' && card.hint(e.amount, e.date)}
        </>
      ) : (
        <p className="m-0 text-sm text-muted">Por exemplo: {EXAMPLES.join('; ')}. O que eu não reconhecer vai para a Caixa de entrada.</p>
      )}
      <Button type="submit" className="justify-self-end" disabled={!ready}>
        <Check aria-hidden className="h-4 w-4" /> {!text.trim() ? 'Guardar' : kind === 'habito' && !habit ? 'Criar o hábito' : KINDS.find(([k]) => k === kind)![2]}
      </Button>
    </form>
  )
}
