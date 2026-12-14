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
const JOURNEY_COLORS = ['#8b6bb8', '#c2547f', '#4f9e86', '#d0874a', '#4a8fb8', '#a26fc4', '#7fa14a', '#c9a43a', '#6f7fd0', '#c45656']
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
  const v = useOwnViews('diario-jornadas', 'Jornadas', ['cards', 'list'] as const, { labels: { cards: 'Cartões' } })
  const list = useMemo(() => allProgress(data), [data])
  const q = find.trim().toLowerCase()
  const shown = list.filter((p) => (filter === 'todas' || p.status === filter) && (!q || `${p.meta.title} ${p.meta.desc}`.toLowerCase().includes(q)))
  // Continuar: as em andamento, a mexida por último primeiro
  const going = list.filter((p) => p.status === 'andamento').sort((a, b) => (b.rec?.lastAt ?? b.rec?.startedAt ?? '').localeCompare(a.rec?.lastAt ?? a.rec?.startedAt ?? ''))
  return (
    <>
      {data.error ? <DiaryLoading error={data.error} /> : null}
      <ToolbarTop tabs={v.tabs}>{v.menu}</ToolbarTop>
      <ToolbarRow>
        <CountChips label="Filtrar as jornadas" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f.key, label: f.label, n: f.key === 'todas' ? list.length : list.filter((p) => p.status === f.key).length }))} />
        <SearchBox label="Buscar nas jornadas" value={find} onChange={setFind} />
      </ToolbarRow>
      {going.length > 0 && filter === 'todas' && !q && (
        <section aria-labelledby="dt-cont" className="flex flex-col gap-2">
          <h2 id="dt-cont" className="pm-h2">
            Continuar
          </h2>
          <div className="dt-continue">
            {going.slice(0, 3).map((p) => (
              <ContinueCard key={p.meta.key} p={p} />
            ))}
          </div>
        </section>
      )}
      <section aria-labelledby="dt-all" className="flex flex-col gap-2">
        <h2 id="dt-all" className="pm-h2">
          {filter === 'todas' ? 'Todas as jornadas' : FILTERS.find((f) => f.key === filter)!.label}
        </h2>
        <p className="dt-hint m-0">Uma ordem sugerida, mas você pode começar por qualquer uma e ter várias abertas ao mesmo tempo.</p>
        {!shown.length ? <p className="card m-0 p-4 text-sm text-muted">Nenhuma jornada com este filtro.</p> : v.view === 'list' ? <JourneyRows list={shown} /> : <JourneyGrid list={shown} />}
      </section>
    </>
  )
}

/** O cartão grande de “Continuar”: o número na cor da jornada, capítulo, etapa e quando foi, a barra e o botão. */
function ContinueCard({ p }: { p: JourneyProgress }) {
  const chapter = p.meta.chapters[p.next - 1]
  const step = p.rec?.lastChapter === p.next && p.rec.lastStep != null ? p.rec.lastStep + 1 : null
  return (
    <article className="card dt-cont" style={colorStyle(p)} aria-label={p.meta.title}>
      <span className="dt-cont-n" aria-hidden>
        {p.meta.n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link to={'/palavras/diario/jornadas' as never} search={{ j: p.meta.key } as never} className="dt-journey-name">
          {p.meta.title}
        </Link>
        <span className="text-xs text-muted">
          {chapter ? `Capítulo ${p.next} · ${chapter}` : 'Integração da jornada'}
          {step ? ` · etapa ${step} de 6` : ''}
          {p.rec?.lastAt ? ` · ${whenShort(p.rec.lastAt)}` : ''}
        </span>
        <ProgressBar pct={p.pct} label={`${p.meta.title}: ${p.done} de ${p.total} capítulos`} />
        <span className="text-xs text-muted">
          {p.done} de {p.total} capítulos
        </span>
      </div>
      <Link to={chapterHref(p.meta.key, p.next) as never} className="btn btn-primary btn-sm self-center" aria-label={`Continuar ${p.meta.title}`}>
        Continuar
      </Link>
    </article>
  )
}

export function JourneyGrid({ list }: { list: JourneyProgress[] }) {
  return (
    <ul className="dt-journeys" aria-label="Jornadas">
      {list.map((p) => (
        <li key={p.meta.key} className="card dt-journey" style={colorStyle(p)}>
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
              {p.done} de {p.total}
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

/** Visão Lista: uma jornada por linha. */
function JourneyRows({ list }: { list: JourneyProgress[] }) {
  return (
    <ul className="card dt-jrows" aria-label="Jornadas">
      {list.map((p) => (
        <li key={p.meta.key} style={colorStyle(p)}>
          <span className="dt-jrow-n" aria-hidden>
            {p.meta.n}
          </span>
          <Link to={'/palavras/diario/jornadas' as never} search={{ j: p.meta.key } as never} className="dt-jrow-name">
            {p.meta.title}
          </Link>
          <StatusPill status={p.status} />
          <span className="dt-jrow-bar">
            <ProgressBar pct={p.pct} label={`${p.meta.title}: ${p.done} de ${p.total} capítulos`} />
          </span>
          <span className="text-xs text-muted">
            {p.done} de {p.total}
          </span>
          <Link to={chapterHref(p.meta.key, p.next) as never} className="dt-ghost is-sm" aria-label={`${p.status === 'nao' ? 'Iniciar' : 'Continuar'} ${p.meta.title}`}>
            {p.status === 'nao' ? 'Iniciar' : p.status === 'concluida' ? 'Rever' : 'Continuar'}
          </Link>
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

