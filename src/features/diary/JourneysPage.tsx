import { useMemo, useState, type CSSProperties } from 'react'
import { Link, useSearch } from '@tanstack/react-router'
import { Check, ChevronLeft, Sparkles } from 'lucide-react'
import { journeyByKey } from './content/journeys'
import { allProgress, answeredCount, chapterHref, doneChapters, progressOf, roundsOf, useDiaryData, useJourneyActions, whenShort, type JourneyProgress, type JourneyStatus } from './data'
import { DiaryLoading, DiaryPage, ProgressBar, StatusPill } from './ui'
import type { JourneysSearch } from './search'
import { SearchBox } from '../common/SearchBox'
import { CountChips, ToolbarRow, ToolbarTop, useOwnViews } from '../common/Toolbar'


/** Diário › Jornadas: as 20 jornadas e, com ?j=, a página de uma jornada com os capítulos. */
export function JourneysPage() {
  const search = useSearch({ strict: false }) as JourneysSearch
  const data = useDiaryData()
  if (data.loading && !data.journeys.length)
    return (
      <DiaryPage pageKey="diario-jornadas">
        <DiaryLoading />
      </DiaryPage>
    )
  return <DiaryPage pageKey="diario-jornadas">{search.j ? <JourneyDetail k={search.j} /> : <JourneyList />}</DiaryPage>
}

/** Uma cor clarinha para cada jornada (pelo número), para os cartões ficarem diferentes entre si. */
const JOURNEY_COLORS = ['#6b4c9a', '#a8446c', '#2f6b57', '#8a5140', '#3f6fa8']
export const journeyColor = (n: number) => JOURNEY_COLORS[(n - 1) % JOURNEY_COLORS.length]!
const colorStyle = (p: JourneyProgress) => ({ '--jc': journeyColor(p.meta.n) }) as CSSProperties

type Filter = JourneyStatus | 'todas'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'todas', label: 'Todas' },
  { key: 'andamento', label: 'Em andamento' },
  { key: 'pausada', label: 'Pausadas' },
  { key: 'concluida', label: 'Concluídas' },
  { key: 'nao', label: 'Não iniciadas' },
]

function JourneyList() {
  const data = useDiaryData()
  const [filter, setFilter] = useState<Filter>('todas')
  const [find, setFind] = useState('')
  const v = useOwnViews('diario-jornadas-2', 'Jornadas', ['cards', 'list'] as const, { oldKey: 'diario-jornadas', labels: { cards: 'Portais', list: 'Sumário' }, hints: { list: 'como o sumário de um livro' } })
  const list = useMemo(() => allProgress(data), [data])
  const q = find.trim().toLowerCase()
  const shown = list.filter((p) => (filter === 'todas' || p.status === filter) && (!q || `${p.meta.title} ${p.meta.desc}`.toLowerCase().includes(q)))
  const plain = filter === 'todas' && !q
  // Continuar: as em andamento, a mexida por último primeiro
  const going = list.filter((p) => p.status === 'andamento').sort((a, b) => (b.rec?.lastAt ?? b.rec?.startedAt ?? '').localeCompare(a.rec?.lastAt ?? a.rec?.startedAt ?? ''))
  const rest = plain ? shown.filter((p) => !going.slice(0, 3).includes(p)) : shown
  return (
    <>
      {data.error ? <DiaryLoading error={data.error} /> : null}
      <ToolbarTop tabs={v.tabs}>{v.menu}</ToolbarTop>
      <ToolbarRow>
        <CountChips label="Filtrar as jornadas" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f.key, label: f.label, n: f.key === 'todas' ? list.length : list.filter((p) => p.status === f.key).length }))} />
        <SearchBox label="Buscar nas jornadas" value={find} onChange={setFind} />
      </ToolbarRow>
      {plain && going.slice(0, 3).map((p) => <JourneyNow key={p.meta.key} p={p} label="Em andamento" />)}
      <section aria-labelledby="dt-all" className="flex flex-col gap-4">
        <div className="pm-tt">
          <h2 id="dt-all">{!plain ? (q ? 'O que encontrei' : FILTERS.find((f) => f.key === filter)!.label) : going.length ? 'As outras jornadas' : 'As vinte jornadas'}</h2>
          <span>comece por qualquer uma</span>
        </div>
        {!shown.length ? <p className="m-0 text-muted">Nenhuma jornada com este filtro.</p> : v.view === 'list' ? <JourneyToc list={rest} /> : <JourneyDoors list={rest} />}
      </section>
    </>
  )
}

const jLink = (p: JourneyProgress) => ({ to: '/palavras/diario/jornadas' as never, search: { j: p.meta.key } as never })
const jState = (p: JourneyProgress) => (p.status === 'nao' ? `${p.total} capítulos` : p.status === 'concluida' ? 'concluída' : `${p.done} de ${p.total} capítulos${p.status === 'pausada' ? ' · pausada' : ''}`)

/** A jornada de agora: o nome, o capítulo e a trilha dos capítulos (feitos, o de agora e os que faltam). */
export function JourneyNow({ p, label }: { p: JourneyProgress; label: string }) {
  const sessions = useDiaryData().sessions
  const done = doneChapters(sessions, p.meta.key)
  const chapter = p.meta.chapters[p.next - 1]
  return (
    <section className="dt-now" style={colorStyle(p)} aria-label={`${label}: ${p.meta.title}`}>
      <div>
        <small>{label}</small>
        <Link {...jLink(p)} className="dt-now-t">
          {p.meta.title}
        </Link>
        <p>{chapter ? `Capítulo ${p.next} de ${p.total}: ${chapter}` : 'Integração da jornada'}</p>
      </div>
      <span className="dt-trail" role="progressbar" aria-label={`${p.meta.title}: ${p.done} de ${p.total} capítulos`} aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}>
        {p.meta.chapters.map((_, i) => (
          <i key={i} className={done.has(i + 1) ? 'is-done' : i + 1 === p.next ? 'is-at' : undefined} />
        ))}
      </span>
      <Link to={chapterHref(p.meta.key, p.next) as never} className="btn btn-primary" aria-label={`Continuar ${p.meta.title}`}>
        Continuar
      </Link>
    </section>
  )
}

/** O portal de uma jornada: um arco com uma paisagem na cor dela. */
function Arch({ c, k }: { c: string; k: number }) {
  const id = `dt-arch-${k}`
  return (
    <svg viewBox="0 0 100 130" className="dt-arch" aria-hidden>
      <defs>
        <clipPath id={id}>
          <path d="M8 130V52a42 42 0 0 1 84 0V130Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="100" height="130" style={{ fill: `color-mix(in srgb, ${c} 62%, #1b1226)` }} />
        <circle cx={[62, 36, 50, 68][k % 4]} cy="46" r="15" style={{ fill: `color-mix(in srgb, ${c} 22%, #fff)` }} />
        <path d={`M0 ${84 - (k % 3) * 5}Q25 ${70 + (k % 4) * 4} 50 84T100 ${78 + (k % 2) * 6}V130H0Z`} fill={c} />
        <path d={`M0 104Q30 ${92 + (k % 3) * 4} 60 104T100 100V130H0Z`} style={{ fill: `color-mix(in srgb, ${c} 45%, #fff)` }} />
        <path d={`M${44 + (k % 3) * 2} 130Q${40 + (k % 2) * 16} 116 52 104`} stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".85" />
      </g>
    </svg>
  )
}

/** Portais (a visão principal): cada jornada é uma porta. */
function JourneyDoors({ list }: { list: JourneyProgress[] }) {
  return (
    <ul className="dt-doors" aria-label="Jornadas">
      {list.map((p) => (
        <li key={p.meta.key}>
          <Link {...jLink(p)} title={p.meta.desc}>
            <Arch c={journeyColor(p.meta.n)} k={p.meta.n} />
            <b>{p.meta.title}</b>
            <small>{jState(p)}</small>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Sumário: as jornadas como o sumário de um livro. */
function JourneyToc({ list }: { list: JourneyProgress[] }) {
  return (
    <ol className="dt-toc" aria-label="Jornadas">
      {list.map((p) => (
        <li key={p.meta.key} style={colorStyle(p)}>
          <i aria-hidden>{p.meta.n}</i>
          <div>
            <Link {...jLink(p)}>{p.meta.title}</Link>
            <p>{p.meta.desc}</p>
          </div>
          <small>{jState(p)}</small>
          <Link to={chapterHref(p.meta.key, p.next) as never} className="btn btn-secondary btn-sm" aria-label={`${p.status === 'nao' ? 'Iniciar' : 'Continuar'} ${p.meta.title}`}>
            {p.status === 'nao' ? 'Iniciar' : p.status === 'concluida' ? 'Rever' : 'Continuar'}
          </Link>
        </li>
      ))}
    </ol>
  )
}

function JourneyDetail({ k }: { k: string }) {
  const meta = journeyByKey(k)!
  const data = useDiaryData()
  const actions = useJourneyActions()
  const p = progressOf(meta, data)
  const done = doneChapters(data.sessions, meta.key)
  const integration = roundsOf(data.sessions, meta.key, 0)
  return (
    <>
      <Link to={'/palavras/diario/jornadas' as never} className="dt-ghost self-start">
        <ChevronLeft aria-hidden /> Todas as jornadas
      </Link>
      <section className="card dt-journey-head" aria-labelledby="dt-jh">
        <div className="flex flex-wrap items-center gap-2">
          <span className="dt-eyebrow">Jornada {meta.n}</span>
          <StatusPill status={p.status} />
        </div>
        <h2 id="dt-jh" className="dt-title">
          {meta.title}
        </h2>
        <p className="dt-book m-0">{meta.desc}</p>
        <ProgressBar pct={p.pct} label={`${p.done} de ${p.total} capítulos concluídos`} />
        <span className="text-sm text-muted">
          {p.done} de {p.total} capítulos concluídos
          {p.rec ? ` · começou ${whenShort(p.rec.startedAt)}` : ''}
          {p.rec?.completedAt ? ` · concluída ${whenShort(p.rec.completedAt)}` : ''}
        </span>
        <div className="flex flex-wrap gap-2">
          <Link to={chapterHref(meta.key, p.next) as never} className="btn btn-primary">
            {p.status === 'nao' ? 'Iniciar a jornada' : `Continuar no capítulo ${p.next}`}
          </Link>
          {p.rec && p.status === 'andamento' && (
            <button type="button" className="dt-ghost" onClick={() => actions.setStatus(p.rec!, 'pausada')}>
              Pausar a jornada
            </button>
          )}
          {p.rec && p.status === 'pausada' && (
            <button type="button" className="dt-ghost" onClick={() => actions.setStatus(p.rec!, 'andamento')}>
              Retomar a jornada
            </button>
          )}
          {p.rec && (
            <Link to={'/palavras/diario/revisoes' as never} search={{ tipo: 'jornada', j: meta.key } as never} className="dt-ghost">
              Revisão desta jornada
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="dt-caps" className="flex flex-col gap-2">
        <h2 id="dt-caps" className="pm-h2">
          Capítulos
        </h2>
        <ol className="dt-chapter-list">
          {meta.chapters.map((t, i) => {
            const rs = roundsOf(data.sessions, meta.key, i + 1)
            const last = rs[rs.length - 1]
            return (
              <li key={t}>
                <Link to={chapterHref(meta.key, i + 1) as never} className={done.has(i + 1) ? 'is-done' : ''}>
                  <span className="dt-dot" aria-hidden>
                    {done.has(i + 1) && <Check />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b>
                      {i + 1}. {t}
                    </b>
                    <span className="block text-xs text-muted">
                      {!last ? 'não começado' : last.status === 'concluida' ? `concluído ${whenShort(last.completedAt)}` : `em andamento · etapa ${(last.step ?? 0) + 1} de 6`}
                      {rs.length > 1 ? ` · feito ${rs.length} vezes` : ''}
                      {last && answeredCount(last) ? ` · ${answeredCount(last)} respostas` : ''}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
          <li>
            <Link to={chapterHref(meta.key, 0) as never} className={p.integrated ? 'is-done' : ''}>
              <span className="dt-dot is-star" aria-hidden>
                {p.integrated ? <Check /> : <Sparkles />}
              </span>
              <span className="min-w-0 flex-1">
                <b>Integração da jornada</b>
                <span className="block text-xs text-muted">{p.integrated ? `síntese guardada ${whenShort(integration[integration.length - 1]?.completedAt)}` : 'descobertas, surpresas, aprendizados e a sua síntese, ao final'}</span>
              </span>
            </Link>
          </li>
        </ol>
      </section>
    </>
  )
}

