import { Link, useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { topGenresOf } from '@/domain/genres'
import { episodeLabel, episodeProgress, fmtRating, nextEpisode, titleCounts, toWrite, watchNext, yearStats } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { Poster } from './parts'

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

  const cards = [
    { to: '/assistir/filmes', title: 'Filmes', line: `${fc.todos} ${fc.todos === 1 ? 'título' : 'títulos'} · ${fc.quero} para ver` },
    { to: '/assistir/series', title: 'Séries', line: `${sc.todos} ${sc.todos === 1 ? 'título' : 'títulos'} · assistindo ${sc.assistindo}` },
    { to: '/assistir/avaliacoes', title: 'Avaliações', line: `${pending.length} para escrever · ${written} ${written === 1 ? 'escrita' : 'escritas'}` },
  ] as const

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="watch-cards">
          {cards.map((c, i) => (
            <Link key={c.to} to={c.to} className={i === 2 ? 'card watch-card is-soft' : 'card watch-card'}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="watch-card-title">{c.title}</span>
                <span className="text-sm text-muted">{c.line}</span>
              </span>
              <span className="btn btn-primary btn-sm" aria-hidden>
                Abrir →
              </span>
            </Link>
          ))}
        </div>

        <div className="grid gap-5 tablet:grid-cols-2">
          <section className="card flex flex-col gap-3" aria-label="Continuar assistindo">
            <span className="lab">Continuar assistindo</span>
            {watching.length === 0 && watchingFilms.length === 0 && <p className="m-0 text-sm text-muted">Nenhuma série ou filme em andamento. Quando marcar um como Assistindo, ele aparece aqui.</p>}
            {watching.map((t) => {
              const n = nextEpisode(t.seasons)
              const p = episodeProgress(t.seasons)
              const season = n?.season
              return (
                <div key={t.id} className="flex items-center gap-3">
                  <button type="button" className="poster-btn" onClick={() => void navigate({ to: '/assistir/series', search: { t: t.id } })} aria-label={`Abrir ${t.title}`}>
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
                <button type="button" className="poster-btn" onClick={() => void navigate({ to: '/assistir/filmes', search: { t: t.id } })} aria-label={`Abrir ${t.title}`}>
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
          </section>

          <section className="card flex flex-col gap-3" aria-label="O seu ano">
            <span className="lab">O seu {year}</span>
            <div className="grid grid-cols-3 gap-2">
              <div className="watch-stat">
                <b>{ys.filmes}</b>
                <span>{ys.filmes === 1 ? 'filme visto' : 'filmes vistos'}</span>
              </div>
              <div className="watch-stat">
                <b>{ys.series}</b>
                <span>{ys.series === 1 ? 'série finalizada' : 'séries finalizadas'}</span>
              </div>
              <div className="watch-stat">
                <b>{ys.media ? `${fmtRating(ys.media)}★` : '—'}</b>
                <span>nota média</span>
              </div>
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
          </section>
        </div>
      </div>
    </>
  )
}
