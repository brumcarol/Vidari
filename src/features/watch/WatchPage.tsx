import { Link, useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { topGenresOf } from '@/domain/genres'
import { episodeLabel, episodeProgress, fmtRating, nextEpisode, titleCounts, toWrite, watchNext, yearStats } from '@/domain/watch'
import { dateShort, todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { DrawButton } from '../draw/DrawDialog'
import { HubPanel, PanelBars, PanelEmpty, PanelNums, PanelRow } from '../common/HubPanel'
import { Poster } from './parts'
import type { Title } from '@/domain/entities'

const EMPTY: never[] = []

/** Assistir: o resumo de filmes e séries, com atalhos para Filmes, Séries e Avaliações. */
export function WatchPage() {
  const page = pageByKey('assistir')!
  const today = todayISO()
  const navigate = useNavigate()
  const titles = useCollection('titles').data ?? EMPTY
  const franchises = useCollection('franchises').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const update = useUpdate('titles')
  const films = titles.filter((t) => t.kind === 'filme')
  const series = titles.filter((t) => t.kind === 'serie')
  const fc = titleCounts(films)
  const sc = titleCounts(series)
  const pending = toWrite(titles, franchises, reviews)
  const written = reviews.filter((r) => r.status === 'feita' && r.targetType !== 'livro').length
  const watching = series.filter((t) => t.status === 'assistindo').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const watchingFilms = films.filter((t) => t.status === 'assistindo')
  const year = today.slice(0, 4)
  const ys = yearStats(titles, year)
  const tops = topGenresOf(genres, ys.done)
  const allTops = topGenresOf(genres, titles.filter((t) => t.status === 'finalizado'), 6)
  const months = Array.from({ length: 12 }, (_, i) => ys.done.filter((t) => Number(t.finishedOn!.slice(5, 7)) === i + 1).length)
  const maxMonth = Math.max(0, ...months)
  const last = titles.filter((t) => t.status === 'finalizado' && t.finishedOn).sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!)).slice(0, 12)
  const favs = titles.filter((t) => t.favorite)
  const want = titles.filter((t) => t.status === 'quero')
  const suggestion = want.length ? want[dayIndex(today, want.length)]! : null
  const open = (t: Title) => void navigate({ to: t.kind === 'serie' ? '/assistir/series' : '/assistir/filmes', search: { t: t.id } })

  const info = {
    'assistir-filmes': `${fc.todos} ${fc.todos === 1 ? 'título' : 'títulos'} · ${fc.quero} para ver`,
    'assistir-series': `${sc.todos} ${sc.todos === 1 ? 'título' : 'títulos'} · assistindo ${sc.assistindo}`,
    'assistir-avaliacoes': `${pending.length} para escrever · ${written} ${written === 1 ? 'escrita' : 'escritas'}`,
  }

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <SubpageHub parent="assistir" label="Partes de Assistir" info={info} />
        <HubPanel
          pageKey="assistir"
          pageLabel="Assistir"
          tools={<DrawButton kind="filme" />}
          blocks={[
            {
              id: 'continuar',
              title: 'Continuar assistindo',
              size: 'm',
              body: (
                <>
                  {watching.length === 0 && watchingFilms.length === 0 && <PanelEmpty>Nenhuma série ou filme em andamento. Quando marcar um como Assistindo, ele aparece aqui.</PanelEmpty>}
                  {watching.map((t) => {
                    const n = nextEpisode(t.seasons)
                    const p = episodeProgress(t.seasons)
                    const season = n?.season
                    return (
                      <div key={t.id} className="flex items-center gap-3">
                        <button type="button" className="poster-btn" onClick={() => open(t)} aria-label={`Abrir ${t.title}`}>
                          <Poster src={t.poster} title={t.title} className="poster-xs" />
                        </button>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <b className="truncate text-sm">{t.title}</b>
                          <span className="text-xs text-muted">{[n ? `${episodeLabel(n.season.number, n.episode.number)} de ${season!.episodes.length}` : 'todos vistos', t.platform].filter(Boolean).join(' · ')}</span>
                          <span className="goal-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
                            <i style={{ width: `${p.total ? (p.watched / p.total) * 100 : 0}%` }} />
                          </span>
                        </div>
                        {n && (
                          <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: t.id, patch: watchNext(t, today)! })} aria-label={`Marcar ${episodeLabel(n.season.number, n.episode.number)} de ${t.title} como visto`}>
                            +1 episódio
                          </Button>
                        )}
                      </div>
                    )
                  })}
                  {watchingFilms.map((t) => (
                    <div key={t.id} className="flex items-center gap-3">
                      <button type="button" className="poster-btn" onClick={() => open(t)} aria-label={`Abrir ${t.title}`}>
                        <Poster src={t.poster} title={t.title} className="poster-xs" />
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <b className="truncate text-sm">{t.title}</b>
                        <span className="text-xs text-muted">Filme{t.platform ? ` · ${t.platform}` : ''}</span>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: t.id, patch: { status: 'finalizado', finishedOn: t.finishedOn ?? today } })}>
                        Terminei
                      </Button>
                    </div>
                  ))}
                </>
              ),
            },
            {
              id: 'ano',
              title: `O seu ${year}`,
              label: 'O seu ano',
              size: 'm',
              body: (
                <>
                  <PanelNums
                    items={[
                      { n: ys.filmes, label: ys.filmes === 1 ? 'filme visto' : 'filmes vistos' },
                      { n: ys.series, label: ys.series === 1 ? 'série finalizada' : 'séries finalizadas' },
                      { n: ys.media ? `${fmtRating(ys.media)}★` : '—', label: 'nota média' },
                    ]}
                  />
                  <div className="panel-months" aria-hidden>
                    {months.map((n, i) => (
                      <i key={i} style={{ height: `${maxMonth ? Math.max(4, (n / maxMonth) * 100) : 4}%` }} />
                    ))}
                  </div>
                  <div className="panel-months-lab" aria-hidden>
                    <span>jan</span>
                    <span>jun</span>
                    <span>dez</span>
                  </div>
                  <span className="text-xs text-muted">
                    {tops.length ? (
                      <>
                        Gêneros mais vistos: {tops.map((g) => `${g.genre.name} (${g.count})`).join(' · ')} ·{' '}
                        <Link to="/generos" className="text-brand">
                          ver Gêneros
                        </Link>
                      </>
                    ) : (
                      'Os gêneros mais vistos aparecem aqui quando você ligar gêneros aos títulos que terminou.'
                    )}
                  </span>
                </>
              ),
            },
            {
              id: 'generos',
              title: 'Gêneros mais vistos',
              size: 'p',
              action: (
                <Link to="/generos" className="text-brand">
                  ver todos ›
                </Link>
              ),
              body: allTops.length ? <PanelBars label="Gêneros mais vistos" rows={allTops.map((g) => ({ key: g.genre.id, label: g.genre.name, n: g.count, max: allTops[0]!.count, color: g.genre.color ?? undefined }))} /> : <PanelEmpty>Ligue gêneros aos títulos para ver quais você mais assiste.</PanelEmpty>,
            },
            {
              id: 'hoje',
              title: 'Para hoje',
              size: 'p',
              body: suggestion ? (
                <>
                  <PanelRow media={<Poster src={suggestion.poster} title={suggestion.title} className="poster-xs" />} title={suggestion.title} sub={[suggestion.kind === 'serie' ? 'Série' : 'Filme', suggestion.platform, suggestion.minutes ? `${suggestion.minutes} min` : null].filter(Boolean).join(' · ')} onOpen={() => open(suggestion)} />
                  <span className="text-xs text-muted">Uma ideia da sua lista Quero ver, que muda todo dia. Quer outra? Sorteie.</span>
                  <DrawButton kind={suggestion.kind} dice={false} variant="secondary" />
                </>
              ) : (
                <PanelEmpty>Nada na lista Quero ver ainda.</PanelEmpty>
              ),
            },
            {
              id: 'avaliacoes',
              title: 'Avaliações esperando',
              size: 'p',
              action: (
                <Link to="/assistir/avaliacoes" className="text-brand">
                  abrir ›
                </Link>
              ),
              body: pending.length ? (
                pending.slice(0, 8).map((w) => <PanelRow key={`${w.ref.targetType}-${w.ref.targetId}`} title={w.label} sub={[w.kindLabel, w.draft ? 'rascunho' : null, w.date ? dateShort(w.date) : null].filter(Boolean).join(' · ')} onOpen={() => void navigate({ to: '/assistir/avaliacoes' })} />)
              ) : (
                <PanelEmpty>Nenhuma avaliação esperando. Tudo escrito!</PanelEmpty>
              ),
            },
            {
              id: 'ultimos',
              title: 'Últimos que vi',
              size: 'm',
              body: last.length ? (
                <div className="panel-posters" role="list" aria-label="Últimos que vi">
                  {last.map((t) => (
                    <button key={t.id} type="button" role="listitem" onClick={() => open(t)} aria-label={`Abrir ${t.title}`}>
                      <Poster src={t.poster} title={t.title} />
                      <small>{t.title}</small>
                      <small className="text-muted">{[t.rating ? `${fmtRating(t.rating)}★` : null, t.finishedOn ? dateShort(t.finishedOn) : null].filter(Boolean).join(' · ')}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <PanelEmpty>Quando terminar um filme ou série, ele aparece aqui.</PanelEmpty>
              ),
            },
            {
              id: 'favoritos',
              title: 'Favoritos',
              size: 'm',
              body: favs.length ? (
                <div className="panel-posters" role="list" aria-label="Favoritos de Assistir">
                  {favs.map((t) => (
                    <button key={t.id} type="button" role="listitem" onClick={() => open(t)} aria-label={`Abrir ${t.title}`}>
                      <Poster src={t.poster} title={t.title} />
                      <small>{t.title}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <PanelEmpty>Marque um filme ou série com a estrela para ele aparecer aqui.</PanelEmpty>
              ),
            },
          ]}
        />
      </div>
    </>
  )
}

/** Um número do dia (sempre o mesmo no mesmo dia): para a sugestão de hoje mudar só de um dia para o outro. */
export function dayIndex(today: string, n: number) {
  let h = 0
  for (const c of today) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h % n
}
