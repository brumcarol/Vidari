import { useCollection } from '@/data/hooks'
import { useCalendarData } from '@/domain/calendar-hooks'
import { calendarItemsOn } from '@/domain/calendar'
import { useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Pencil, Plus, Settings2, Trash2 } from 'lucide-react'
import type { JournalDay, TherapyEntry } from '@/domain/entities'
import { dayProgress, type JournalCat } from '@/domain/journal'
import { Button } from '@/design-system/components'
import { addDaysISO, todayISO } from '@/lib/format'
import { CountChips } from '../common/Toolbar'
import { EMOTION_FIELDS } from '../diary/content/tools'
import { dataText } from '../diary/data'
import { EmotionForm, levelsOf } from '../diary/EmotionalPage'
import { useDeleteEntry } from '../diary/ui'
import { useDayWriter, useJournal } from './data'
import { ExtraPageEditor, ExtraPagesGrid } from './ExtraPages'
import { Answer, Book, DayTitle, FreeWriting, ReadLeaf } from './Leaf'
import { QuestionsEditor } from './QuestionsEditor'
import { WrittenDayWeather } from '../weather/JournalWeather'
import { DayNav, EmotionChips, JournalFrame, longDay } from './ui'
import type { DaySearch } from './search'

const TABS = [
  { id: 'dia', label: 'Meu dia' },
  { id: 'emocional', label: 'Meu emocional' },
  { id: 'paginas', label: 'Páginas extras' },
] as const

/** Diário › a página de um dia: Meu dia (as perguntas), Meu emocional e as Páginas extras. */
export function DayPage() {
  const search = useSearch({ strict: false }) as DaySearch
  const navigate = useNavigate()
  const today = todayISO()
  const day = search.d ?? today
  const aba = search.aba ?? 'dia'
  const j = useJournal()
  const rec = j.days.get(day)
  const pages = j.pages.get(day) ?? []
  const emos = j.emotions.get(day) ?? []
  const go = (patch: DaySearch) => void navigate({ to: '/palavras/meu-diario/dia' as never, search: { d: day, aba, ...patch } as never, replace: true })
  const goDay = (d: string) => void navigate({ to: '/palavras/meu-diario/dia' as never, search: { d, aba } as never })
  const open = pages.find((p) => p.id === search.pg)
  const counts = { dia: dayProgress(rec, j.cats).n, emocional: emos.length, paginas: pages.length }
  return (
    <JournalFrame pageKey="diario-pessoal-dia" label={day === today ? 'Hoje' : longDay(day)}>
      <DayNav day={day} onGo={goDay} arrows={aba !== 'dia'} />
      <div className="jn-tabs" role="tablist" aria-label="Partes do dia">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={aba === t.id} className="jn-tab" onClick={() => go({ aba: t.id, pg: undefined })}>
            {t.label}
            {counts[t.id] > 0 && <small>{counts[t.id]}</small>}
          </button>
        ))}
      </div>
      {aba === 'dia' && <MyDay onGo={goDay} j={j} key={day} day={day} rec={rec} cats={j.cats} />}
      {aba === 'emocional' && <MyEmotions key={day} day={day} entries={emos} />}
      {aba === 'paginas' && (open ? <ExtraPageEditor key={open.id} page={open} onBack={() => go({ pg: undefined })} /> : <ExtraPagesGrid day={day} pages={pages} onOpen={(id) => go({ pg: id })} />)}
    </JournalFrame>
  )
}

/* ---------- Meu dia ---------- */

function MyDay({ day, rec, cats, j, onGo }: { onGo: (d: string) => void; j: ReturnType<typeof useJournal>; day: string; rec: JournalDay | undefined; cats: JournalCat[] }) {
  const writer = useDayWriter()
  const [editing, setEditing] = useState(false)
  const [opened, setOpened] = useState<string[]>([])
  const [cat, setCat] = useState<string | null>(null)
  const cur = cats.find((c) => c.id === cat) ?? cats[0]
  const prog = dayProgress(rec, cats)
  // respostas a perguntas que saíram da lista continuam aparecendo (com a pergunta de então)
  const known = new Set(cats.flatMap((c) => c.qs.map((q) => q.id)))
  const orphans = Object.entries(rec?.answers ?? {}).filter(([id, v]) => !known.has(id) && v.a.trim())
  const before = addDaysISO(day, -1)
  const today = todayISO()
  return (
    <div className="flex flex-col gap-4">
      <div className="xbar">
        <CountChips label="Categorias do dia" value={cur?.id ?? ''} onChange={setCat} options={prog.perCat.map((c) => ({ value: c.id, label: c.name, n: c.n || undefined }))} />
        <div className="xbar-find">
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Settings2 aria-hidden /> Editar perguntas
          </Button>
        </div>
      </div>
      <Book label="O caderno aberto" onPrev={() => onGo(before)} onNext={() => onGo(addDaysISO(day, 1))}>
        <ReadLeaf day={before} rec={j.days.get(before)} />
        <article className="jn-leaf" aria-label={`Meu dia: ${longDay(day)}`}>
          <span className="jn-leaf-day">{day === today ? `hoje, ${longDay(day)}` : longDay(day)}</span>
          <DayTitle day={day} rec={rec} />
          <WrittenDayWeather day={day} j={j} />
          <DaySummary day={day} />
          {cur && (
            <section aria-label={cur.name} id={`cat-${cur.id}`}>
              {cur.qs.map((q) =>
                rec?.answers[q.id]?.a.trim() || opened.includes(q.id) ? (
                  <Answer key={q.id} label={q.text} value={rec?.answers[q.id]?.a ?? ''} autoFocus={opened.includes(q.id) && !rec?.answers[q.id]} onSave={(a) => writer.answer(day, rec, q.id, { q: q.text, c: cur.id, a })} />
                ) : (
                  <button key={q.id} type="button" className="jn-qopen" onClick={() => setOpened((o) => [...o, q.id])}>
                    {q.text}
                  </button>
                ),
              )}
            </section>
          )}
          {orphans.length > 0 && (
            <section aria-label="Respostas a perguntas antigas">
              <small className="jn-ask">Perguntas que você mudou:</small>
              {orphans.map(([id, v]) => (
                <Answer key={id} label={v.q} value={v.a} onSave={(a) => writer.answer(day, rec, id, { ...v, a })} />
              ))}
            </section>
          )}
          <FreeWriting day={day} rec={rec} />
          <span className="jn-leaf-pn">
            {prog.n ? `${prog.n} de ${prog.total} respondidas · ` : ''}responda só o que quiser, tudo se salva sozinho
          </span>
        </article>
      </Book>
      {editing && <QuestionsEditor onClose={() => setEditing(false)} />}
    </div>
  )
}

/** “Meu dia” (23/12): o que o resto do app registrou nesse dia, só para lembrar ao escrever (nada é salvo no Diário). */
function DaySummary({ day }: { day: string }) {
  const { data } = useCalendarData()
  const shop = useCollection('shop_items').data ?? []
  const items = calendarItemsOn(data, day, null)
  const doneOf = (k: string) => items.filter((i) => i.kind === k && i.done)
  const meals = items.filter((i) => i.kind === 'meal')
  const bought = shop.filter((x) => !x.deletedAt && x.status === 'comprado' && x.boughtOn === day)
  const parts = [
    meals.length ? `${meals.filter((m) => m.done).length} de ${meals.length} refeições` : null,
    doneOf('workout').length ? `treino: ${doneOf('workout').map((w) => w.title).join(', ')}` : null,
    doneOf('routine').length ? `${doneOf('routine').length} da rotina` : null,
    doneOf('habit').length ? `${doneOf('habit').length} ${doneOf('habit').length === 1 ? 'hábito' : 'hábitos'}` : null,
    doneOf('task').length ? `${doneOf('task').length} ${doneOf('task').length === 1 ? 'pendência' : 'pendências'}` : null,
    bought.length ? `comprou ${bought.map((b) => b.name).slice(0, 3).join(', ')}` : null,
  ].filter(Boolean)
  if (!parts.length) return null
  return <p className="jn-summary">Neste dia: {parts.join(' · ')}</p>
}

/* ---------- Meu emocional (os registros do Diário emocional) ---------- */

function MyEmotions({ day, entries }: { day: string; entries: TherapyEntry[] }) {
  const [adding, setAdding] = useState(entries.length === 0)
  const [editing, setEditing] = useState<TherapyEntry | null>(null)
  const del = useDeleteEntry()
  return (
    <div className="jn-emo-wrap">
      <p className="m-0 text-sm text-muted">
        É o mesmo registro do{' '}
        <Link to={'/palavras/diario/emocional' as never} className="text-brand">
          Diário emocional
        </Link>{' '}
        (Diário terapêutico): o que você escrever aqui aparece lá, e o que escrever lá aparece aqui. É opcional.
      </p>
      {entries.map((e) =>
        editing?.id === e.id ? (
          <EmotionForm key={e.id} entry={e} onDone={() => setEditing(null)} />
        ) : (
          <article key={e.id} className="jn-paper jn-erec" aria-label={`Registro emocional das ${new Date(e.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}>
            <div className="flex flex-wrap items-center gap-2">
              <EmotionChips entry={e} levels={levelsOf(e)} />
              <span className="flex-1" />
              <span className="text-xs text-muted">{new Date(e.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Editar este registro" onClick={() => setEditing(e)}>
                <Pencil aria-hidden />
              </button>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Excluir este registro" onClick={() => del(e)}>
                <Trash2 aria-hidden />
              </button>
            </div>
            {EMOTION_FIELDS.filter((f) => dataText(e, f.id)).map((f) => (
              <div key={f.id} className="jn-qa">
                <span className="jn-q">{f.label}</span>
                <p className="jn-ans is-read">{dataText(e, f.id)}</p>
              </div>
            ))}
            {e.body?.trim() && (
              <div className="jn-qa">
                <span className="jn-q">Observações</span>
                <p className="jn-ans is-read">{e.body}</p>
              </div>
            )}
          </article>
        ),
      )}
      {adding ? (
        <EmotionForm entry={null} defaultDay={day} title={entries.length ? 'Mais um registro' : 'Como você se sentiu?'} onDone={() => setAdding(false)} />
      ) : (
        <div>
          <button type="button" className="btn btn-ghost" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Registro emocional
          </button>
        </div>
      )}
    </div>
  )
}
