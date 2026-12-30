import { useMealAsk } from '@/domain/meal-ask'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Check, MoonStar } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert } from '@/data/hooks'
import { MEAL_SLOT_LABELS } from '@/domain/food'
import { catsOf, methodsOf } from '@/domain/finance'
import { guessExpenseCat, parseQuickExpense } from '@/domain/quick-expense'
import { habitDueOn, isFlexible } from '@/domain/habits'
import { useToggleHabit } from '@/domain/hooks'
import { dateShort, localDayOf, todayISO } from '@/lib/format'
import { usedEmotions } from '@/domain/usual'
import { useReadPages } from '../books/useReadPages'
import { emotionColor } from '../diary/emotion'
import { useFood } from '../food/useFood'
import { useFinSettings } from '../finance/useFinance'
import { usePreference } from '../prefs/usePreference'
import { useWorth, useWorthAsks, WORTH } from '../wishlist/WorthIt'
import { useCloseDay } from './closeDayState'
import { Pages } from './extra/juntos'

const EMPTY: never[] = []
const BASE = ['Alegria', 'Calma', 'Gratidão', 'Cansaço', 'Ansiedade', 'Tristeza', 'Raiva', 'Medo']
type Kind = 'humor' | 'habito' | 'refeicao' | 'leitura' | 'gasto' | 'valeu'
interface Ask { key: string; kind: Kind; id: string; title: string; sub?: string }

/** O que ainda não tem registro no dia: como ela está, hábitos do dia, refeições planejadas, leitura, gastos e uma compra antiga. */
export function useMissing(day: string): Ask[] {
  const today = todayISO()
  const therapy = useCollection('therapy_entries').data ?? EMPTY
  const habits = useCollection('habits').data ?? EMPTY
  const logs = useCollection('habit_logs').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const readings = useCollection('reading_entries').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const meals = useCollection('food_meals').data ?? EMPTY
  const foods = useCollection('food_items').data ?? EMPTY
  const worth = useWorthAsks()
  return useMemo(() => {
    const out: Ask[] = []
    if (!therapy.some((e) => !e.deletedAt && e.kind === 'emocao' && localDayOf(e.at) === day)) out.push({ key: 'humor', kind: 'humor', id: 'humor', title: day === today ? 'Como você está hoje?' : 'Como você estava?' })
    for (const h of [...habits].sort((a, b) => a.position - b.position)) {
      if (h.deletedAt || h.archived || isFlexible(h) || !habitDueOn(h, day) || logs.some((l) => !l.deletedAt && l.habitId === h.id && l.date === day && l.done)) continue
      out.push({ key: `h:${h.id}`, kind: 'habito', id: h.id, title: h.name, sub: 'Fez este hábito?' })
    }
    for (const m of meals) {
      if (m.deletedAt || m.day !== day || m.done || (!m.items.length && !m.title)) continue
      out.push({ key: `m:${m.id}`, kind: 'refeicao', id: m.id, title: m.title?.trim() || m.items.map((x) => foods.find((f) => f.id === x.id)?.name).filter(Boolean).join(' + ') || 'Refeição', sub: `${MEAL_SLOT_LABELS[m.slot]}: comeu o que estava planejado?` })
    }
    // a página só anda no dia de hoje
    if (day === today)
      for (const b of books.filter((x) => !x.deletedAt && x.status === 'lendo').slice(0, 2))
        if (!readings.some((r) => !r.deletedAt && r.bookId === b.id && r.date === day) && !(b.readingLog ?? []).some((l) => l.date === day)) out.push({ key: `l:${b.id}`, kind: 'leitura', id: b.id, title: b.title, sub: 'Leu hoje?' })
    if (!expenses.some((e) => !e.deletedAt && e.date === day)) out.push({ key: 'gasto', kind: 'gasto', id: 'gasto', title: day === today ? 'Gastou alguma coisa hoje?' : 'Gastou alguma coisa?' })
    if (worth[0]) out.push({ key: `v:${worth[0].id}`, kind: 'valeu', id: worth[0].id, title: worth[0].title, sub: 'Você comprou há um tempo. Valeu a pena?' })
    return out
  }, [day, today, therapy, habits, logs, books, readings, expenses, meals, foods, worth])
}
/** O que ela já respondeu “não” ou pulou no dia não volta a ser perguntado. */
type Seen = { day: string; seen: string[] }
const useSeen = () => usePreference<Seen>('fechar-dia', { day: '', seen: [] })

/** A faixa da página inicial, a partir das 18h, enquanto faltar alguma coisa. */
export function CloseDayStrip({ now }: { now: Date }) {
  const day = todayISO()
  const { value, loading } = useSeen()
  const open = useCloseDay((s) => s.open)
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(now))
  const left = useMissing(day).filter((a) => value.day !== day || !value.seen.includes(a.key)).length
  if (loading || hour < 18 || !left) return null
  return (
    <button type="button" className="close-strip" aria-label={`Fechar o dia: ${left === 1 ? 'falta uma coisa' : `faltam ${left} coisas`}`} onClick={() => open(day)}>
      <MoonStar aria-hidden />
      Fechar o dia
      <i aria-hidden>{left}</i>
    </button>
  )
}

export default function CloseDayDialog() {
  const { day, only, close } = useCloseDay()
  return (
    <Dialog open={!!day} onOpenChange={(o) => !o && close()} title={only ? 'Como estou' : 'Fechar o dia'} eyebrow={day ? (day === todayISO() ? 'Hoje' : dateShort(day)) : undefined}>
      {day && <Steps key={day} day={day} only={only} onDone={close} />}
    </Dialog>
  )
}

function Steps({ day, only, onDone }: { day: string; only?: 'humor'; onDone: () => void }) {
  const { value, save } = useSeen()
  const missing = useMissing(day)
  // a lista é tirada uma vez, ao abrir: responder não muda a ordem do que falta
  const [asks] = useState<Ask[]>(() => (only ? [{ key: 'humor', kind: 'humor' as const, id: 'humor', title: 'Como você está agora?' }] : missing.filter((a) => value.day !== day || !value.seen.includes(a.key))))
  const [i, setI] = useState(0)
  const [did, setDid] = useState(0)
  const navigate = useNavigate()
  const ask = asks[i]
  const next = (answered: boolean) => {
    if (only) return onDone()
    if (answered) setDid((n) => n + 1)
    // “não” e “pular” ficam anotados só para hoje
    else if (ask && day === todayISO()) save({ day, seen: [...(value.day === day ? value.seen : []), ask.key] })
    setI((n) => n + 1)
  }
  if (!ask)
    return (
      <div className="close-q">
        <h3>{asks.length ? 'Dia fechado' : 'Não falta nada'}</h3>
        <p className="m-0 text-muted">{did ? `${did} ${did === 1 ? 'resposta guardada' : 'respostas guardadas'}, cada uma na página dela.` : 'Tudo deste dia já está registrado.'}</p>
        <div className="close-a">
          <Button variant="secondary" onClick={() => (onDone(), void navigate({ to: '/palavras/meu-diario/dia' as never, search: { d: day } as never }))}>
            Escrever no Diário
          </Button>
          <Button onClick={onDone}>Pronto</Button>
        </div>
      </div>
    )
  return (
    <div className="close-q" key={ask.key}>
      {!only && (
        <i className="close-bar" role="progressbar" aria-label="Quanto já passou" aria-valuenow={i} aria-valuemin={0} aria-valuemax={asks.length}>
          <s style={{ width: `${(i / asks.length) * 100}%` }} />
        </i>
      )}
      <h3>{ask.title}</h3>
      {ask.sub && <p className="m-0 text-muted">{ask.sub}</p>}
      <Answer ask={ask} day={day} next={next} />
      {!only && (
        <div className="close-foot">
          <button type="button" className="link-btn" onClick={() => next(false)}>
            Pular
          </button>
          <small>
            {i + 1} de {asks.length}
          </small>
        </div>
      )}
    </div>
  )
}

function Answer({ ask, day, next }: { ask: Ask; day: string; next: (answered: boolean) => void }): ReactNode {
  switch (ask.kind) {
    case 'humor':
      return <Mood day={day} next={next} />
    case 'habito':
      return <HabitAsk id={ask.id} day={day} next={next} />
    case 'refeicao':
      return <MealAsk id={ask.id} next={next} />
    case 'leitura':
      return <ReadAsk id={ask.id} next={next} />
    case 'gasto':
      return <SpentAsk day={day} next={next} />
    case 'valeu':
      return <WorthAsk id={ask.id} title={ask.title} next={next} />
  }
}
const YesNo = ({ yes, no, onYes, onNo }: { yes: string; no: string; onYes: () => void; onNo: () => void }) => (
  <div className="close-a">
    <Button variant="secondary" onClick={onNo}>
      {no}
    </Button>
    <Button onClick={onYes}>
      <Check aria-hidden /> {yes}
    </Button>
  </div>
)

function Mood({ day, next }: { day: string; next: (a: boolean) => void }) {
  const entries = useCollection('therapy_entries').data ?? EMPTY
  const insert = useInsert('therapy_entries')
  const [pick, setPick] = useState<string | null>(null)
  // as que ela mais registra vêm primeiro
  const list = useMemo(() => [...new Set([...[...usedEmotions(entries)].sort((a, b) => b[1] - a[1]).map(([k]) => k), ...BASE])].slice(0, 10), [entries])
  const save = (intensity: number) => {
    if (!pick) return
    const at = day === todayISO() ? new Date().toISOString() : new Date(`${day}T12:00:00`).toISOString()
    insert.mutate({ kind: 'emocao', at, day: localDayOf(at), title: pick, body: '', data: { emotions: [pick], intensity }, tags: [], favorite: false, position: 0 })
    toast({ message: 'Guardado no Diário emocional.' })
    next(true)
  }
  return (
    <>
      <div className="day-emo-chips" role="group" aria-label="Emoção">
        {list.map((e) => (
          <button key={e} type="button" className="day-emo-chip" aria-pressed={pick === e} style={{ '--c': emotionColor(e) } as CSSProperties} onClick={() => setPick(e)}>
            <i aria-hidden /> {e}
          </button>
        ))}
      </div>
      {pick && (
        <div role="group" aria-label={`Quanto de ${pick}`} className="close-a is-left">
          {([['Pouco', 3], ['Médio', 5], ['Muito', 8]] as const).map(([l, n]) => (
            <button key={l} type="button" className="chip" onClick={() => save(n)}>
              {l}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
function HabitAsk({ id, day, next }: { id: string; day: string; next: (a: boolean) => void }) {
  const toggle = useToggleHabit()
  const log = (useCollection('habit_logs').data ?? EMPTY).find((l) => l.habitId === id && l.date === day)
  return <YesNo yes="Fiz" no="Não fiz" onNo={() => next(false)} onYes={() => (toggle(id, day, log?.id ?? null, true), next(true))} />
}
function MealAsk({ id, next }: { id: string; next: (a: boolean) => void }) {
  const food = useFood()
  const meal = food.meals.find((m) => m.id === id)
  return <YesNo yes="Comi" no="Não comi" onNo={() => next(false)} onYes={() => (meal && useMealAsk.getState().ask(meal.id, true), next(true))} />
}
function ReadAsk({ id, next }: { id: string; next: (a: boolean) => void }) {
  const book = (useCollection('books').data ?? EMPTY).find((b) => b.id === id)
  const read = useReadPages()
  return (
    <>
      {book && <Pages book={book} onDone={(r) => (r && read(book, r), next(true))} />}
      <Button variant="secondary" className="self-start" onClick={() => next(false)}>
        Não li hoje
      </Button>
    </>
  )
}
function SpentAsk({ day, next }: { day: string; next: (a: boolean) => void }) {
  const { settings } = useFinSettings()
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const insert = useInsert('fin_expenses')
  const [text, setText] = useState('')
  const e = parseQuickExpense(text, methodsOf(settings), day)
  const cats = catsOf(settings, 'variavel')
  const save = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!e.amount) return
    const cat = guessExpenseCat(e, cats, [...expenses].sort((a, b) => b.date.localeCompare(a.date)))
    insert.mutate({ description: (e.what ?? e.where ?? cats.find((c) => c.id === cat)?.name ?? 'Gasto').slice(0, 200), amount: e.amount, date: e.date, category: cat || null, paymentMethod: e.method, notes: e.what && e.where ? e.where : null })
    toast({ message: 'Gasto guardado em Despesas variáveis.' })
    next(true)
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
      <input className="dk-in" aria-label="Escreva o gasto" autoComplete="off" maxLength={300} placeholder="mercado, pão e leite, 23,50 pix" value={text} onChange={(ev) => setText(ev.target.value)} />
      <div className="close-a">
        <Button variant="secondary" onClick={() => next(false)}>
          Não gastei
        </Button>
        <Button type="submit" disabled={!e.amount}>
          Guardar
        </Button>
      </div>
    </form>
  )
}
function WorthAsk({ id, title, next }: { id: string; title: string; next: (a: boolean) => void }) {
  const save = useWorth()
  return (
    <div className="close-a is-left">
      {WORTH.map((a) => (
        <button key={a} type="button" className="chip" onClick={() => (save({ id, title }, a), next(true))}>
          {a}
        </button>
      ))}
    </div>
  )
}
