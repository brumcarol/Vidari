import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { CalendarDays, ChevronLeft, ChevronRight, NotebookText } from 'lucide-react'
import type { CollectionMap, CollectionName } from '@/data/collections'
import { useCollection } from '@/data/hooks'
import { MONTHS_LONG } from '@/domain/journal'
import { cn } from '@/lib/cn'
import { todayISO, weekOrder } from '@/lib/format'
import { DayPicker } from '../common/DayPicker'
import { ViewTabs } from '../common/PageViews'
import { PillMenu } from '../common/PillMenu'
import { useReviewDiary } from '../reviews/ReviewDiary'
import type { WritingsSearch } from './search'
import { dayMonthLong, JournalFrame, longDay, WEEKDAYS_SHORT } from './ui'
import { isWritingSource, WRITING_SOURCES, writingsOf, type Writing, type WritingSource } from './writings'

const EMPTY: never[] = []
type V = 'caderno' | 'mes'
const VIEWS = [
  { id: 'caderno', label: 'Caderno', icon: NotebookText, hint: 'folhear dia por dia' },
  { id: 'mes', label: 'Calendário', icon: CalendarDays, hint: 'escolher o dia' },
]
const LONG = 1400
const texts = (n: number) => `${n} ${n === 1 ? 'texto' : 'textos'}`
const colorOf = (s: WritingSource) => ({ '--sc': WRITING_SOURCES[s].color }) as CSSProperties

function useWritings() {
  const loading: boolean[] = []
  const useList = <K extends CollectionName>(k: K) => {
    const q = useCollection(k)
    loading.push(q.isLoading)
    return (q.data ?? EMPTY) as CollectionMap[K][]
  }
  const days = useList('journal_days')
  const pages = useList('journal_pages')
  const entries = useList('therapy_entries')
  const sessions = useList('therapy_sessions')
  const readings = useList('reading_entries')
  const books = useList('books')
  const reviews = useList('reviews')
  const items = useList('place_items')
  const records = useList('spirit_records')
  const free = useList('spiritual_connections')
  const nodes = useList('spirit_nodes')
  const poems = useList('poems')
  const fragments = useList('poem_fragments')
  const hobbies = useList('hobbies')
  const notes = useList('study_notes')
  const topics = useList('study_topics')
  const diary = useReviewDiary()
  const names = new Map(reviews.map((r) => [r.id, diary(r).name]))
  const nameKey = [...names.values()].join('|')
  const list = useMemo(
    () => writingsOf({ days, pages, entries, sessions, readings, books, reviews, reviewName: (r) => names.get(r.id) ?? 'Avaliação', items, records, free, nodes, poems, fragments, hobbies, notes, topics }),
    // `names` muda a cada desenho; `nameKey` só quando um nome muda de verdade
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days, pages, entries, sessions, readings, books, reviews, nameKey, items, records, free, nodes, poems, fragments, hobbies, notes, topics],
  )
  return { list, loading: loading.some(Boolean) }
}

/** Palavras › Tudo que escrevi (31/12): um caderno com o que ela escreveu em qualquer parte do app, para folhear ou abrir pelo calendário. */
export function WritingsPage() {
  const search = useSearch({ strict: false }) as WritingsSearch
  const navigate = useNavigate()
  const { list, loading } = useWritings()
  const today = todayISO()
  const src = isWritingSource(search.de) ? search.de : null
  const view: V = search.v === 'mes' ? 'mes' : 'caderno'
  const shown = useMemo(() => (src ? list.filter((w) => w.src === src) : list), [list, src])
  const days = useMemo(() => [...new Set(shown.map((w) => w.day))], [shown])
  // sem dia escolhido, abre no último em que ela escreveu
  const day = search.d ?? days.filter((d) => d <= today).at(-1) ?? today
  const go = (p: WritingsSearch) => void navigate({ to: '/palavras/tudo-que-escrevi' as never, search: { ...(search.d ? { d: search.d } : {}), ...(search.v ? { v: search.v } : {}), ...(src ? { de: src } : {}), ...p } as never, replace: true })
  const used = new Set(list.map((w) => w.src))
  const options = (Object.keys(WRITING_SOURCES) as WritingSource[]).filter((s) => used.has(s) || s === src).map((s) => ({ value: s as string, label: WRITING_SOURCES[s].label, color: WRITING_SOURCES[s].color }))
  return (
    <JournalFrame pageKey="tudo-que-escrevi">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ViewTabs label="Jeito de ver" options={VIEWS as never} enabled={['caderno', 'mes'] as never} value={view as never} onChange={(v) => go({ v: (v as string) === 'mes' ? 'mes' : undefined })} />
        <span className="flex flex-wrap items-center gap-2">
          <PillMenu label="De onde vem" value={src ?? 'tudo'} neutral="tudo" onChange={(v) => go({ de: v === 'tudo' ? undefined : v })} options={[{ value: 'tudo', label: 'Tudo' }, ...options]} />
          {view === 'caderno' && <DayPicker label="Ir para a data" value={day} onChange={(d) => go({ d })} marks={days} />}
        </span>
      </div>
      {loading && !list.length ? <p className="item-empty">Abrindo…</p> : view === 'mes' ? <Month key={day.slice(0, 7)} start={day.slice(0, 7)} list={shown} today={today} onDay={(d) => go({ d, v: undefined })} /> : <Notebook day={day} list={shown} days={days} today={today} onDay={(d) => go({ d })} />}
    </JournalFrame>
  )
}

function Notebook({ day, list, days, today, onDay }: { day: string; list: Writing[]; days: string[]; today: string; onDay: (d: string) => void }) {
  const here = list.filter((w) => w.day === day)
  const prev = days.filter((d) => d < day).at(-1)
  const next = days.find((d) => d > day)
  const groups = [...new Set(here.map((w) => w.src))].map((s) => ({ s, items: here.filter((w) => w.src === s) }))
  return (
    <div className="rp jd wr">
      <aside className="rp-band jd-band" aria-label="O que você escreveu neste dia">
        <small>{day === today ? 'hoje' : longDay(day).split(',')[0]}</small>
        <h2>{dayMonthLong(day)}</h2>
        <p className="rp-type">{here.length ? texts(here.length) : 'nada escrito'}</p>
        <ul>
          {groups.map(({ s, items }) => (
            <li key={s}>
              <button type="button" onClick={() => document.getElementById(`wr-${s}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                <i className="wr-dot" style={colorOf(s)} aria-hidden />
                <span>{WRITING_SOURCES[s].label}</span>
                {items.length > 1 && <small>{items.length}</small>}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <article className="jd-sheet" aria-label={`Tudo que escrevi: ${longDay(day)}`}>
        <div className="jd-turn">
          <button type="button" className="icon-btn" disabled={!prev} onClick={() => prev && onDay(prev)} aria-label="Dia anterior com texto" title="Dia anterior com texto">
            <ChevronLeft aria-hidden />
          </button>
          <span>{longDay(day)}</span>
          <button type="button" className="icon-btn" disabled={!next} onClick={() => next && onDay(next)} aria-label="Próximo dia com texto" title="Próximo dia com texto">
            <ChevronRight aria-hidden />
          </button>
        </div>
        {!here.length && <p className="item-empty">{days.length ? 'Nada escrito neste dia. As setas levam aos dias que têm texto.' : 'O que você escrever em qualquer parte do app aparece aqui, um dia em cada página.'}</p>}
        <div key={day} className="wr-day">
          {groups.map(({ s, items }) => (
            <section key={s} id={`wr-${s}`} aria-label={WRITING_SOURCES[s].label} style={colorOf(s)}>
              <h3>{WRITING_SOURCES[s].label}</h3>
              {items.map((w) => (
                <Text key={w.key} w={w} />
              ))}
            </section>
          ))}
        </div>
      </article>
    </div>
  )
}

function Text({ w }: { w: Writing }) {
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  const long = w.parts.reduce((n, p) => n + p.a.length, 0) > LONG
  return (
    <div className="wr-text">
      <div className="wr-top">
        {w.title && <b>{w.title}</b>}
        <button type="button" className="link-btn" aria-label={`Abrir ${w.title || WRITING_SOURCES[w.src].label}`} onClick={() => void navigate(w.go as never)}>
          Abrir
        </button>
      </div>
      <div className={cn(long && !all && 'is-cut')}>
        {w.parts.map((p, i) => (
          <p key={i}>
            {p.q && <small>{p.q}</small>}
            {p.a}
          </p>
        ))}
      </div>
      {long && (
        <button type="button" className="link-btn" onClick={() => setAll(!all)}>
          {all ? 'Mostrar menos' : 'Ler tudo'}
        </button>
      )}
    </div>
  )
}

function Month({ start, list, today, onDay }: { start: string; list: Writing[]; today: string; onDay: (d: string) => void }) {
  const [ym, setYm] = useState(start)
  const [y, m] = [Number(ym.slice(0, 4)), Number(ym.slice(5, 7))]
  const move = (n: number) => {
    const t = new Date(y, m - 1 + n, 1)
    setYm(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`)
  }
  const month = list.filter((w) => w.day.startsWith(ym))
  const lead = weekOrder().indexOf(new Date(y, m - 1, 1).getDay())
  const srcs = (Object.keys(WRITING_SOURCES) as WritingSource[]).filter((s) => month.some((w) => w.src === s))
  const name = `${MONTHS_LONG[m - 1]} de ${y}`
  return (
    <section className="card wr-cal" aria-label={`Calendário de ${name}`}>
      <div className="wr-cal-head">
        <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="Mês anterior">
          <ChevronLeft aria-hidden />
        </button>
        <h2>{name}</h2>
        <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="Próximo mês">
          <ChevronRight aria-hidden />
        </button>
      </div>
      <div className="wr-grid">
        {weekOrder().map((w) => (
          <small key={w}>{WEEKDAYS_SHORT[w]}</small>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`o${i}`} aria-hidden />
        ))}
        {Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
          const d = `${ym}-${String(i + 1).padStart(2, '0')}`
          const here = month.filter((w) => w.day === d)
          return (
            <button key={d} type="button" className={cn(here.length > 0 && 'has', d === today && 'is-today')} disabled={!here.length} onClick={() => onDay(d)} aria-label={`${dayMonthLong(d)}, ${here.length ? texts(here.length) : 'nada escrito'}`}>
              {i + 1}
              <span aria-hidden>
                {[...new Set(here.map((w) => w.src))].map((s) => (
                  <i key={s} className="wr-dot" style={colorOf(s)} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      {srcs.length > 0 ? (
        <p className="wr-leg">
          {srcs.map((s) => (
            <span key={s}>
              <i className="wr-dot" style={colorOf(s)} aria-hidden /> {WRITING_SOURCES[s].label}
            </span>
          ))}
        </p>
      ) : (
        <p className="m-0 text-muted">Nada escrito neste mês.</p>
      )}
    </section>
  )
}
