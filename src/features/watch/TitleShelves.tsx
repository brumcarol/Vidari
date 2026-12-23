import { Check } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import type { Franchise, Genre, Title, TitleKind } from '@/domain/entities'
import { genrePair } from '@/domain/genres'
import { episodeLabel, episodeProgress, nextEpisode, statusLabel, statusPatch, watchNext } from '@/domain/watch'
import { dateShort, todayISO } from '@/lib/format'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { OwnGrid } from '../common/MyOrder'
import { Poster, Stars } from './parts'

type Base = { genres: Genre[]; onOpen: (t: Title) => void }

/**
 * Filmes e Séries › Pôsteres (23/12): prateleiras. O que ela está vendo em cima (com o botão do próximo
 * episódio ou de terminar), depois o que quer ver, o que já viu (com a nota e a data), o que parou e as franquias. Todas com o mesmo cartaz (24/12). O ⋮⋮ muda a ordem dentro de cada prateleira.
 */
export function TitleShelves({ kind, titles, franchises, onFranchise, ...rest }: Base & { kind: TitleKind; titles: Title[]; franchises: { f: Franchise; films: Title[] }[]; onFranchise: (id: string) => void }) {
  const serie = kind === 'serie'
  const many = (n: number) => `${n} ${serie ? (n === 1 ? 'série' : 'séries') : n === 1 ? 'filme' : 'filmes'}`
  const of = (...s: Title['status'][]) => titles.filter((t) => s.includes(t.status))
  const walls = [
    { key: 'agora', title: 'Vendo agora', list: of('assistindo') },
    { key: 'quero', title: 'Quero ver', list: of('quero') },
    { key: 'visto', title: serie ? 'Finalizadas' : 'Já vi', list: of('finalizado') },
    { key: 'parado', title: serie ? 'Paradas' : 'Parados', list: of('pausado', 'abandonado') },
  ].filter((w) => w.list.length)
  return (
    <div className="shelves">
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

function WallPoster({ t, genres, onOpen }: Base & { t: Title }) {
  const update = useUpdate('titles')
  const { genre } = genrePair(genres, t.genreIds)
  const today = todayISO()
  const now = t.status === 'assistindo'
  const next = now ? nextEpisode(t.seasons) : null
  const p = episodeProgress(t.seasons)
  const seasons = t.kind === 'serie' && t.seasons.length ? `${t.seasons.length} ${t.seasons.length === 1 ? 'temporada' : 'temporadas'}` : null
  const sub = t.status === 'finalizado' ? [t.finishedOn ? dateShort(t.finishedOn) : null, seasons] : t.status === 'quero' ? [t.year, seasons ?? genre?.name] : now ? [p.total ? `${p.watched} de ${p.total} episódios` : (t.platform ?? genre?.name)] : [statusLabel(t.status, t.kind)]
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
      {next ? (
        <button type="button" className="po-act" onClick={() => update.mutate({ id: t.id, patch: watchNext(t, today)! })} aria-label={`Marcar ${episodeLabel(next.season.number, next.episode.number)} de ${t.title} como visto`}>
          <Check aria-hidden /> Vi {episodeLabel(next.season.number, next.episode.number)}
        </button>
      ) : now && t.kind === 'filme' ? (
        <button type="button" className="po-act" onClick={() => update.mutate({ id: t.id, patch: statusPatch(t, 'finalizado', today) })} aria-label={`Terminei ${t.title}`}>
          <Check aria-hidden /> Terminei
        </button>
      ) : null}
      <Corner t={t} />
    </article>
  )
}
