import { Check } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import type { Franchise, Genre, Title, TitleKind } from '@/domain/entities'
import { genrePair } from '@/domain/genres'
import { episodeLabel, episodeProgress, nextEpisode, statusLabel, statusPatch, toggleEpisode, watchNext } from '@/domain/watch'
import { dateShort, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { OwnGrid } from '../common/MyOrder'
import { Poster, Stars } from './parts'

type Base = { genres: Genre[]; onOpen: (t: Title) => void }

/**
 * Filmes e Séries › Pôsteres (23/12): prateleiras. O que ela está vendo em cima, depois o que quer ver, o que já viu
 * (com a nota e a data), o que parou e as franquias. O ⋮⋮ muda a ordem dentro de cada prateleira.
 */
export function TitleShelves({ kind, titles, franchises, onFranchise, ...rest }: Base & { kind: TitleKind; titles: Title[]; franchises: { f: Franchise; films: Title[] }[]; onFranchise: (id: string) => void }) {
  const serie = kind === 'serie'
  const many = (n: number) => `${n} ${serie ? (n === 1 ? 'série' : 'séries') : n === 1 ? 'filme' : 'filmes'}`
  const of = (...s: Title['status'][]) => titles.filter((t) => s.includes(t.status))
  const now = of('assistindo')
  const walls = [
    { key: 'quero', title: 'Quero ver', list: of('quero') },
    { key: 'visto', title: serie ? 'Finalizadas' : 'Já vi', list: of('finalizado') },
    { key: 'parado', title: serie ? 'Paradas' : 'Parados', list: of('pausado', 'abandonado') },
  ].filter((w) => w.list.length)
  return (
    <div className="shelves">
      {now.length > 0 && (
        <section aria-label="Vendo agora">
          <ShelfHead title="Vendo agora" sub={serie ? 'toque no episódio para marcar' : many(now.length)} />
          <OwnGrid className={serie ? 'ser-grid' : 'lar-grid'} label="Vendo agora" items={now} name={(t) => t.title}>
            {(t) => (serie ? <SeriesNow t={t} {...rest} /> : <FilmNow t={t} {...rest} />)}
          </OwnGrid>
        </section>
      )}
      {walls.map((w) => (
        <section key={w.key} aria-label={w.title}>
          <ShelfHead title={w.title} sub={many(w.list.length)} />
          <OwnGrid className="poster-grid po-wall" label={w.title} items={w.list} name={(t) => t.title}>
            {(t) => <WallPoster t={t} {...rest} />}
          </OwnGrid>
        </section>
      ))}
      {franchises.length > 0 && (
        <section role="group" aria-label="Franquias">
          <ShelfHead title="Franquias" />
          <div className="fr-grid">
            {franchises.map(({ f, films }) => {
              const seen = films.filter((t) => t.status === 'finalizado').length
              return (
                <button key={f.id} type="button" className="fr-card" onClick={() => onFranchise(f.id)} aria-label={`${f.name} ›`}>
                  <span className="fr-fan" aria-hidden>
                    {films.slice(0, 3).map((t) => (
                      <Poster key={t.id} src={t.poster} title={t.title} plain />
                    ))}
                  </span>
                  <span className="min-w-0">
                    <b>
                      {f.favorite ? '♥ ' : ''}
                      {f.name}
                    </b>
                    <small>
                      {many(films.length)} · {seen} {seen === 1 ? 'visto' : 'vistos'}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

export function ShelfHead({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <header className="sh-h">
      <h2>{title}</h2>
      {sub && <span>{sub}</span>}
      {action}
    </header>
  )
}

function Corner({ t }: { t: Title }) {
  const update = useUpdate('titles')
  return (
    <>
      <PeekPencil tipo="titulo" id={t.id} title={t.title} className="pencil-over" />
      <FavStar className="fav-over" on={!!t.favorite} label={t.title} onChange={(favorite) => update.mutate({ id: t.id, patch: { favorite } })} />
    </>
  )
}

const where = (t: Title, genres: Genre[]) => [t.platform, genrePair(genres, t.genreIds).genre?.name].filter(Boolean).join(' · ')

function FilmNow({ t, genres, onOpen }: Base & { t: Title }) {
  const update = useUpdate('titles')
  return (
    <article className="lar" aria-label={t.title}>
      <span className="lar-img" aria-hidden>
        <Poster src={t.poster} title={t.title} plain />
      </span>
      <div className="lar-tx">
        <button type="button" className="lar-t" onClick={() => onOpen(t)}>
          {t.title}
        </button>
        <small>{[where(t, genres), t.startedOn ? `desde ${dateShort(t.startedOn)}` : null].filter(Boolean).join(' · ') || 'Assistindo'}</small>
        <button type="button" className="cine-btn" onClick={() => update.mutate({ id: t.id, patch: statusPatch(t, 'finalizado', todayISO()) })} aria-label={`Terminei ${t.title}`}>
          <Check aria-hidden /> Terminei
        </button>
      </div>
      <Corner t={t} />
    </article>
  )
}

/** A série em andamento: um risquinho por episódio na temporada da vez e nas vizinhas, e o botão do próximo. */
function SeriesNow({ t, genres, onOpen }: Base & { t: Title }) {
  const update = useUpdate('titles')
  const seasons = [...t.seasons].sort((a, b) => a.number - b.number)
  const next = nextEpisode(seasons)
  const at = next ? seasons.findIndex((s) => s.id === next.season.id) : seasons.length - 1
  const from = Math.max(0, Math.min(at - 1, seasons.length - 3))
  const near = seasons.slice(from, from + 3)
  const p = episodeProgress(seasons)
  const today = todayISO()
  return (
    <article className="ser" aria-label={t.title}>
      <button type="button" className="ser-img" tabIndex={-1} aria-label={`Abrir ${t.title}`} onClick={() => onOpen(t)}>
        <Poster src={t.poster} title={t.title} />
      </button>
      <div className="ser-tx">
        <button type="button" className="ser-t" onClick={() => onOpen(t)}>
          {t.title}
        </button>
        <small>{[where(t, genres), seasons.length > near.length ? `${seasons.length} temporadas` : null, p.total ? `${p.watched} de ${p.total} episódios` : null].filter(Boolean).join(' · ')}</small>
        {near.map((s) => {
          const eps = [...s.episodes].sort((a, b) => a.number - b.number)
          return (
            <div key={s.id} className="ser-tp" role="group" aria-label={`Temporada ${s.number} de ${t.title}`}>
              <small>T{s.number}</small>
              <span className={cn(eps.length > 16 && 'is-many')}>
                {eps.map((e) => (
                  <button key={e.id} type="button" className={cn(e.watched && 'on', next?.episode.id === e.id && next.season.id === s.id && 'at')} aria-pressed={e.watched} aria-label={`${episodeLabel(s.number, e.number)} de ${t.title}`} title={[episodeLabel(s.number, e.number), e.name].filter(Boolean).join(' · ')} onClick={() => update.mutate({ id: t.id, patch: toggleEpisode(t, s.id, e.id, today) })} />
                ))}
              </span>
              <small>{eps.length ? `${eps.filter((e) => e.watched).length}/${eps.length}` : '—'}</small>
            </div>
          )
        })}
        {!seasons.length && <p className="season-card-empty">Sem temporadas ainda. Abra a série para pôr.</p>}
        {next && (
          <button type="button" className="ser-vi" onClick={() => update.mutate({ id: t.id, patch: watchNext(t, today)! })} aria-label={`Marcar ${episodeLabel(next.season.number, next.episode.number)} de ${t.title} como visto`}>
            <Check aria-hidden /> Vi {episodeLabel(next.season.number, next.episode.number)}
          </button>
        )}
      </div>
      <Corner t={t} />
    </article>
  )
}

function WallPoster({ t, genres, onOpen }: Base & { t: Title }) {
  const { genre } = genrePair(genres, t.genreIds)
  const seasons = t.kind === 'serie' && t.seasons.length ? `${t.seasons.length} ${t.seasons.length === 1 ? 'temporada' : 'temporadas'}` : null
  const sub = t.status === 'finalizado' ? [t.finishedOn ? dateShort(t.finishedOn) : null, seasons] : t.status === 'quero' ? [t.year, seasons ?? genre?.name] : [statusLabel(t.status, t.kind)]
  return (
    <article className="po" aria-label={t.title}>
      <button type="button" className="po-img" tabIndex={-1} onClick={() => onOpen(t)} aria-label={`Abrir ${t.title}`}>
        <Poster src={t.poster} title={t.title} />
      </button>
      <button type="button" className="po-t" onClick={() => onOpen(t)}>
        {t.title}
      </button>
      {t.rating ? <Stars value={t.rating} className="stars-sm" /> : null}
      <small>{sub.filter(Boolean).join(' · ')}</small>
      <Corner t={t} />
    </article>
  )
}
