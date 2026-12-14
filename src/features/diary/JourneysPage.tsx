import { useMemo, useState } from 'react'
import { Link, useSearch } from '@tanstack/react-router'
import { Check, ChevronLeft, Sparkles } from 'lucide-react'
import { journeyByKey } from './content/journeys'
import { allProgress, answeredCount, chapterHref, doneChapters, progressOf, roundsOf, useDiaryData, useJourneyActions, whenShort, type JourneyProgress, type JourneyStatus } from './data'
import { DiaryLoading, DiaryPage, ProgressBar, StatusPill } from './ui'

export type JourneysSearch = { j?: string }
export const validateJourneysSearch = (s: Record<string, unknown>): JourneysSearch => (typeof s.j === 'string' && journeyByKey(s.j) ? { j: s.j } : {})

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

const FILTERS: { key: JourneyStatus | 'todas'; label: string }[] = [
  { key: 'todas', label: 'Todas' },
  { key: 'andamento', label: 'Em andamento' },
  { key: 'pausada', label: 'Pausadas' },
  { key: 'concluida', label: 'Concluídas' },
  { key: 'nao', label: 'Não iniciadas' },
]

function JourneyList() {
  const data = useDiaryData()
  const [filter, setFilter] = useState<JourneyStatus | 'todas'>('todas')
  const list = useMemo(() => allProgress(data), [data])
  const shown = list.filter((p) => filter === 'todas' || p.status === filter)
  return (
    <>
      {data.error ? <DiaryLoading error={data.error} /> : null}
      <div className="filter-bar" role="group" aria-label="Filtrar as jornadas">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" className="chip" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label} ({f.key === 'todas' ? list.length : list.filter((p) => p.status === f.key).length})
          </button>
        ))}
      </div>
      <p className="dt-hint m-0">Uma ordem sugerida, mas você pode começar por qualquer uma e ter várias abertas ao mesmo tempo.</p>
      {shown.length ? <JourneyGrid list={shown} /> : <p className="card m-0 p-4 text-sm text-muted">Nenhuma jornada com este filtro.</p>}
    </>
  )
}

export function JourneyGrid({ list }: { list: JourneyProgress[] }) {
  return (
    <ul className="dt-journeys" aria-label="Jornadas">
      {list.map((p) => (
        <li key={p.meta.key} className="card dt-journey">
          <div className="flex items-center justify-between gap-2">
            <span className="dt-eyebrow">Jornada {p.meta.n}</span>
            <StatusPill status={p.status} />
          </div>
          <Link to={'/palavras/diario/jornadas' as never} search={{ j: p.meta.key } as never} className="dt-journey-name">
            {p.meta.title}
          </Link>
          <p className="dt-journey-desc">{p.meta.desc}</p>
          <ProgressBar pct={p.pct} label={`${p.meta.title}: ${p.done} de ${p.total} capítulos`} />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">
              {p.done} de {p.total} capítulos
            </span>
            <Link to={chapterHref(p.meta.key, p.next) as never} className="dt-ghost is-sm" aria-label={`${p.status === 'nao' ? 'Iniciar' : 'Continuar'} ${p.meta.title}`}>
              {p.status === 'nao' ? 'Iniciar' : p.status === 'concluida' ? 'Rever' : 'Continuar'}
            </Link>
          </div>
        </li>
      ))}
    </ul>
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

