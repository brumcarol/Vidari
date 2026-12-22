import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Button } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import { booksToReview, logPage } from '@/domain/books'
import { eventsOn } from '@/domain/day'
import type { Review } from '@/domain/entities'
import { finishedReadings, readingPoints } from '@/domain/journal'
import { binderEntries, hasContent, isDone, languageTopics, STATUS_COLORS, STATUS_LABELS } from '@/domain/studies'
import { addDaysISO, dateShort, formatHM, relativeDay, startOfWeekISO, todayISO, weekdayOfISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { dataList } from '@/features/diary/data'
import { useOpenItem } from '@/features/item/useOpenItem'
import { usePeek } from '@/features/item/peek'
import { useDayWriter, useJournal } from '@/features/journal/data'
import { quotesOf, useReadingData } from '@/features/reading/data'
import { useStudyData } from '@/features/studies/data'
import { useStudySessions } from '@/features/studies/StudyCalendar'
import { MoodWeatherList } from '@/features/weather/JournalWeather'
import { useKeepDayWeather, useSavedDays } from '@/features/weather/useDayWeather'
import { SkyIcon } from '@/features/weather/WeatherParts'
import { Big, Row, Rows } from './novos-ui'
import { dayIndex, dayLabel, WD_LETTER, XBar, XCard, XEmpty, XPic } from './shared'

const near = (iso: string) => relativeDay(iso) ?? dateShort(iso)

/* ---------------- Estudos ---------------- */

export function EstudandoAgora() {
  const { topics } = useStudyData()
  const open = useOpenItem()
  const list = topics.filter((t) => t.status === 'em_andamento').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <XCard page="estudos" title="Estudando agora">
      {list.length ? <Rows>{list.slice(0, 5).map((t) => <Row key={t.id} color={STATUS_COLORS[t.status]} title={t.title} sub={t.startedOn ? `desde ${dateShort(t.startedOn)}` : null} onClick={() => open('estudo', t.id)} />)}</Rows> : <XEmpty>Marque um tópico como “{STATUS_LABELS.em_andamento}” para ele aparecer aqui.</XEmpty>}
    </XCard>
  )
}

export function SessoesHoje() {
  const today = todayISO()
  const { sessions, logs } = useStudySessions()
  const open = useOpenItem()
  const list = eventsOn(sessions, today)
  return (
    <XCard page="estudos" title="Sessões de estudo de hoje" to="/pilares/estudos/calendario">
      {list.length ? <Rows>{list.map((e) => <Row key={e.id} color={e.color} title={e.title} left={e.startTime ? formatHM(e.startTime) : '—'} done={logs.some((l) => l.eventId === e.id && l.date === today && l.done)} onClick={() => open('compromisso', e.id, today)} />)}</Rows> : <XEmpty>Nenhuma sessão marcada para hoje.</XEmpty>}
    </XCard>
  )
}

export function UltimaAnotacao() {
  const d = useStudyData()
  const e = binderEntries(d.groups, d.topics, d.notes).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  return (
    <XCard page="estudos" title="Última anotação" to="/pilares/estudos/fichario">
      {e ? (
        <Link to={'/pilares/estudos/caderno/$id' as never} params={{ id: e.topic.id } as never} className="xn-note">
          <b>{e.topic.title}</b>
          <span>{e.excerpt || 'Sem texto ainda'}</span>
        </Link>
      ) : (
        <XEmpty>Nenhuma anotação ainda.</XEmpty>
      )}
    </XCard>
  )
}

export function ProgressoIdioma() {
  const d = useStudyData()
  const langs = d.groups.filter((g) => g.area === 'idiomas' && !g.parentId).map((g) => {
    const ts = languageTopics(g, d.groups, d.topics)
    return { g, total: ts.length, done: ts.filter((t) => isDone(t.status)).length }
  }).filter((x) => x.total)
  return (
    <XCard page="estudos" title="Progresso por idioma" to="/pilares/estudos/idiomas">
      {langs.length ? (
        <div className="flex flex-col gap-2.5">
          {langs.map(({ g, total, done }) => (
            <div key={g.id} className="xb-barrow">
              <span className="flex justify-between text-sm">
                <b>{g.name}</b>
                <span>
                  {done} de {total}
                </span>
              </span>
              <XBar pct={(done / total) * 100} color={g.color} label={`${g.name}: ${done} de ${total} tópicos`} />
            </div>
          ))}
        </div>
      ) : (
        <XEmpty>Nenhum idioma ainda.</XEmpty>
      )}
    </XCard>
  )
}

export function CuriosidadeRever() {
  const d = useStudyData()
  const open = useOpenItem()
  const list = d.topics.filter((t) => t.area === 'curiosidades' && (isDone(t.status) || hasContent(d.noteOf.get(t.id)?.blocks ?? [])))
  const [n, setN] = useState(0)
  const t = list.length ? list[(dayIndex(todayISO(), list.length) + n) % list.length]! : null
  return (
    <XCard page="estudos" title="Curiosidade para rever" to="/pilares/estudos/curiosidades">
      {t ? (
        <div className="flex flex-col items-start gap-2">
          <Big value={t.title} text sub={t.description || STATUS_LABELS[t.status]} />
          <span className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => open('estudo', t.id)}>
              Rever
            </Button>
            {list.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => setN((x) => x + 1)}>
                Ver outra
              </Button>
            )}
          </span>
        </div>
      ) : (
        <XEmpty>As curiosidades já estudadas aparecem aqui, uma por dia.</XEmpty>
      )}
    </XCard>
  )
}

/* ---------------- Meu diário ---------------- */

const DAY = '/palavras/meu-diario/dia'
const toDay = (d: string) => ({ to: DAY, search: { d } }) as never

export function ComoFoiOntem() {
  const j = useJournal()
  const y = addDaysISO(todayISO(), -1)
  const saved = useSavedDays().value.days[y]
  const rec = j.days.get(y)
  const emos = [...new Set((j.emotions.get(y) ?? []).flatMap((e) => dataList(e, 'emotions')))]
  const has = j.written.includes(y)
  return (
    <XCard page="diario-pessoal" title="Como foi ontem" to={DAY} search={{ d: y }}>
      <div className="flex flex-col items-start gap-2">
        {has ? <Big value={rec?.title || dayLabel(y)} text sub={emos.length ? emos.join(', ') : 'dia escrito'} /> : <XEmpty>Você ainda não escreveu sobre ontem.</XEmpty>}
        {has && saved && (
          <small className="flex items-center gap-1 text-muted">
            <SkyIcon code={saved[0]} /> {saved[1]}° / {saved[2]}°
          </small>
        )}
        <Link to={DAY as never} search={{ d: y } as never} className="btn btn-secondary btn-sm">
          {has ? 'Reler' : 'Escrever sobre ontem'}
        </Link>
      </div>
    </XCard>
  )
}

export function PerguntaDoDia() {
  const j = useJournal()
  const today = todayISO()
  const writer = useDayWriter()
  const qs = j.cats.flatMap((c) => c.qs)
  const q = qs.length ? qs[dayIndex(today, qs.length)]! : null
  const rec = j.days.get(today)
  const [text, setText] = useState<string | null>(null)
  if (!q) return <XCard page="diario-pessoal" title="Pergunta do dia"><XEmpty>Nenhuma pergunta na sua lista.</XEmpty></XCard>
  const old = rec?.answers[q.id]?.a ?? ''
  const v = text ?? old
  return (
    <XCard page="diario-pessoal" title="Pergunta do dia" to={DAY}>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          writer.answer(today, rec, q.id, { ...(rec?.answers[q.id] ?? {}), q: q.text, a: v } as never)
          setText(null)
        }}
      >
        <Big value={q.text} text />
        <textarea className="input" rows={3} value={v} onChange={(e) => setText(e.target.value)} aria-label={q.text} />
        <Button type="submit" size="sm" className="self-start" disabled={j.loading || text == null || text === old}>
          Guardar no dia de hoje
        </Button>
      </form>
    </XCard>
  )
}

export function NesteDia() {
  const j = useJournal()
  const today = todayISO()
  const navigate = useNavigate()
  const md = today.slice(5)
  const years = j.written.filter((d) => d.slice(5) === md && d < today).reverse()
  const months = j.written.filter((d) => d.slice(8) === today.slice(8) && d < today && !years.includes(d)).reverse()
  const list = [...years, ...months].slice(0, 4)
  return (
    <XCard page="diario-pessoal" title="Neste dia (antes)">
      {list.length ? <Rows>{list.map((d) => <Row key={d} title={j.days.get(d)?.title || 'Dia escrito'} right={`${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`} onClick={() => void navigate(toDay(d))} />)}</Rows> : <XEmpty>Nada escrito neste dia nos meses e anos anteriores.</XEmpty>}
    </XCard>
  )
}

export function HumorClimaMes() {
  const j = useJournal()
  const ym = todayISO().slice(0, 7)
  useKeepDayWeather(j.written, !j.loading)
  return (
    <XCard page="diario-pessoal" title="Humor e clima do mês" to="/palavras/meu-diario/retrospectiva">
      <MoodWeatherList j={j} days={j.written.filter((d) => d.startsWith(ym))} />
    </XCard>
  )
}

export function DiasEscritos() {
  const j = useJournal()
  const today = todayISO()
  const ym = today.slice(0, 7)
  const n = j.written.filter((d) => d.startsWith(ym)).length
  const start = startOfWeekISO(today)
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  return (
    <XCard page="diario-pessoal" title="Dias escritos">
      <div className="flex flex-col gap-2.5">
        <Big value={n} sub={n === 1 ? 'dia escrito neste mês' : 'dias escritos neste mês'} />
        <span className="xn-week" role="img" aria-label={`Nesta semana: ${week.filter((d) => j.written.includes(d)).length} dias escritos`}>
          {week.map((d) => (
            <i key={d} className={j.written.includes(d) ? 'is-on' : undefined}>
              {WD_LETTER[weekdayOfISO(d)]}
            </i>
          ))}
        </span>
      </div>
    </XCard>
  )
}

/* ---------------- Diário de leitura ---------------- */

export function FraseGuardada() {
  const { books, byBook } = useReadingData()
  const all = books.flatMap((b) => quotesOf(b, byBook.get(b.id) ?? []).map((q) => ({ b, q })))
  const [n, setN] = useState(0)
  const x = all.length ? all[(dayIndex(todayISO(), all.length) + n) % all.length]! : null
  return (
    <XCard page="diario-leitura" title="Frase guardada">
      {x ? (
        <div className="flex flex-col items-start gap-2">
          <blockquote className="xn-quote">{x.q.text}</blockquote>
          <small className="text-muted">
            {x.b.title}
            {x.q.page ? `, página ${x.q.page}` : ''}
          </small>
          {all.length > 1 && (
            <Button size="sm" variant="ghost" onClick={() => setN((v) => v + 1)}>
              Ver outra
            </Button>
          )}
        </div>
      ) : (
        <XEmpty>As frases que você guardar dos livros aparecem aqui.</XEmpty>
      )}
    </XCard>
  )
}

export function RegistrarLeitura() {
  const { books } = useReadingData()
  const update = useUpdate('books')
  const today = todayISO()
  const reading = books.filter((b) => b.status === 'lendo')
  const [id, setId] = useState('')
  const [page, setPage] = useState('')
  const b = reading.find((x) => x.id === id) ?? reading[0]
  return (
    <XCard page="diario-leitura" title="Registrar leitura">
      {b ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const n = Number(page)
            if (!page || !Number.isFinite(n) || n < 0) return
            update.mutate({ id: b.id, patch: logPage(b, Math.round(n), today, newId().slice(0, 8)) })
            setPage('')
          }}
        >
          {reading.length > 1 ? (
            <select className="xb-select" aria-label="Livro" value={b.id} onChange={(e) => setId(e.target.value)}>
              {reading.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          ) : (
            <b>{b.title}</b>
          )}
          <small className="text-muted">
            Parou na página {b.currentPage ?? 0}
            {b.pages ? ` de ${b.pages}` : ''}
          </small>
          <span className="flex items-center gap-2">
            <input className="xb-input" type="number" inputMode="numeric" min={0} max={b.pages ?? 30000} value={page} onChange={(e) => setPage(e.target.value)} placeholder="página" aria-label="Página em que parou" />
            <Button type="submit" size="sm" disabled={!page}>
              Registrar
            </Button>
          </span>
        </form>
      ) : (
        <XEmpty>Nenhum livro sendo lido agora.</XEmpty>
      )}
    </XCard>
  )
}

export function PaginasSemana() {
  const { books, byBook } = useReadingData()
  const today = todayISO()
  const start = startOfWeekISO(today)
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  const pts = books.flatMap((b) => readingPoints(b, byBook.get(b.id) ?? []))
  const per = week.map((d) => pts.filter((p) => p.date === d).reduce((n, p) => n + p.read, 0))
  const total = per.reduce((a, b) => a + b, 0)
  const top = Math.max(1, ...per)
  return (
    <XCard page="diario-leitura" title="Páginas na semana">
      <div className="flex flex-col gap-2.5">
        <Big value={total} sub={total === 1 ? 'página lida' : 'páginas lidas'} />
        <span className="xn-bars" role="img" aria-label={week.map((d, i) => `${dayLabel(d)}: ${per[i]}`).join('; ')}>
          {week.map((d, i) => (
            <span key={d}>
              <i style={{ height: `${(per[i]! / top) * 100}%` }} />
              <small>{WD_LETTER[weekdayOfISO(d)]}</small>
            </span>
          ))}
        </span>
      </div>
    </XCard>
  )
}

export function FaltaAvaliar() {
  const { books } = useReadingData()
  const reviews = (useCollection('reviews').data ?? []) as Review[]
  const peek = usePeek((s) => s.open)
  const list = booksToReview(books, reviews)
  return (
    <XCard page="diario-leitura" title="Livros para avaliar" to="/biblioteca/diario-de-leitura">
      {list.length ? <Rows>{list.slice(0, 5).map(({ book, draft, date }) => <Row key={book.id} title={book.title} right={draft ? 'rascunho' : date ? near(date) : null} onClick={() => peek({ tipo: 'livro', id: book.id })} />)}</Rows> : <XEmpty>Todos os livros lidos já têm avaliação.</XEmpty>}
    </XCard>
  )
}

export function UltimoLivro() {
  const { books } = useReadingData()
  const peek = usePeek((s) => s.open)
  const x = books.flatMap((b) => finishedReadings(b).map((r) => ({ b, date: r.date }))).sort((a, b) => b.date.localeCompare(a.date))[0]
  return (
    <XCard page="diario-leitura" title="Último livro terminado">
      {x ? (
        <button type="button" className="xb-now xb-press" onClick={() => peek({ tipo: 'livro', id: x.b.id })}>
          <XPic src={x.b.cover} page="biblioteca-livros" />
          <Big value={x.b.title} text sub={[x.b.author, `terminado ${near(x.date).toLowerCase()}`].filter(Boolean).join(' · ')} />
        </button>
      ) : (
        <XEmpty>Nenhum livro terminado com data ainda.</XEmpty>
      )}
    </XCard>
  )
}

