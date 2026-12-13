import { Heart, ListMusic, Pause, Play } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { MusicAlbum, MusicLink, MusicTrack } from '@/domain/entities'
import { fmtDuration, fmtTotal } from '@/domain/tracklist'
import { cn } from '@/lib/cn'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { OwnGrid } from '../common/MyOrder'
import { useOpenItem } from '../item/useOpenItem'
import { Poster } from '../watch/parts'
import { embedUrl } from './embed'
import { useGenreNames } from './MusicDialogs'
import { useMusic, type PlayRef } from './store'
import { albumTracks, DiscArt, Mosaic, playlistTracks } from './Tracks'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Os mais frequentes de uma lista, do que mais aparece para o que menos aparece (empate: na ordem em que apareceram). */
export function topOf(xs: string[], n: number): string[] {
  const seen = new Map<string, number>()
  for (const x of xs) if (x.trim()) seen.set(x.trim(), (seen.get(x.trim()) ?? 0) + 1)
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([x]) => x)
}

/**
 * Músicas › Biblioteca (3.12): todas as músicas como numa biblioteca de música, uma por linha, com a capa do álbum,
 * o nome, o artista, o álbum, o gênero, a duração, a ♥ e o ▶. A ordem é a “Minha ordem” da página (o ⋮⋮).
 */
export function TrackLibrary({ tracks, albums }: { tracks: MusicTrack[]; albums: MusicAlbum[] }) {
  const genreNames = useGenreNames()
  const update = useUpdate('music_tracks')
  const open = useOpenItem()
  const { playing, play } = useMusic()
  const total = fmtTotal(tracks.map((t) => t.durationSec))
  const num = new Map(tracks.map((t, i) => [t.id, i + 1]))
  return (
    <section className="mlib card" aria-label="Biblioteca de músicas">
      <div className="mlib-head" aria-hidden>
        <span />
        <span>#</span>
        <span />
        <span>Música</span>
        <span className="mlib-c-artist">Artista</span>
        <span className="mlib-c-album">Álbum</span>
        <span className="mlib-c-genre">Gênero</span>
        <span className="mlib-c-dur">Duração</span>
        <span />
      </div>
      <OwnGrid className="mlib-list" label="Músicas" inline items={tracks} name={(t) => t.title} itemClass="mlib-row">
        {(t) => {
          const al = albums.find((a) => a.id === t.albumId)
          const ref: PlayRef = `track:${t.id}`
          const on = playing === ref
          const canPlay = !!t.url && !!embedUrl(t.url)
          const genres = genreNames(t.genreIds)
          return (
            <>
              <span className="mlib-n">{num.get(t.id)}</span>
              <span className={cn('mlib-cover', on && 'is-on')}>
                <Poster src={al?.cover} title={al?.title ?? t.title} />
                {canPlay && (
                  <button type="button" className="mlib-play" aria-pressed={on} aria-label={on ? `Fechar ${t.title}` : `Tocar ${t.title}`} onClick={() => play(on ? null : ref)}>
                    {on ? <Pause aria-hidden /> : <Play aria-hidden />}
                  </button>
                )}
              </span>
              <span className="mlib-title">
                <button type="button" onClick={() => open('musica', t.id)}>
                  {t.title}
                </button>
                <small>{[t.artist, al?.title].filter(Boolean).join(' · ') || 'sem artista'}</small>
              </span>
              <span className="mlib-c-artist">{t.artist || '—'}</span>
              <span className="mlib-c-album">
                {al ? (
                  <button type="button" className="mlib-link" onClick={() => open('album', al.id)}>
                    {al.title}
                  </button>
                ) : (
                  '—'
                )}
              </span>
              <span className="mlib-c-genre">{genres.length ? genres.slice(0, 2).map((g) => g.name).join(', ') : '—'}</span>
              <span className="mlib-c-dur">{fmtDuration(t.durationSec) || '—'}</span>
              <span className="mlib-acts">
                <button type="button" className={cn('mlib-heart', t.favorite && 'is-on')} aria-pressed={t.favorite} aria-label={t.favorite ? `Tirar ${t.title} das favoritas` : `Favoritar ${t.title}`} onClick={() => update.mutate({ id: t.id, patch: { favorite: !t.favorite } })}>
                  <Heart aria-hidden fill={t.favorite ? 'currentColor' : 'none'} />
                </button>
                <PeekPencil tipo="musica" id={t.id} title={t.title} />
              </span>
            </>
          )
        }}
      </OwnGrid>
      <p className="mlib-foot">{[count(tracks.length, 'música', 'músicas'), total].filter(Boolean).join(' · ')}</p>
    </section>
  )
}

/**
 * Playlists › Painel (3.12): cada playlist num cartão com a capa grande, o nome, a descrição, quantas músicas,
 * a duração total, os artistas e os gêneros que mais aparecem, a ★ e Tocar. Abrir mostra as músicas em ordem.
 */
export function PlaylistPanel({ lists, tracks, albums }: { lists: MusicLink[]; tracks: MusicTrack[]; albums: MusicAlbum[] }) {
  return (
    <OwnGrid className="pl-panel" label="Playlists" items={lists} name={(l) => l.name}>
      {(l) => <PanelCard list={l} tracks={tracks} albums={albums} />}
    </OwnGrid>
  )
}

function PanelCard({ list: l, tracks, albums }: { list: MusicLink; tracks: MusicTrack[]; albums: MusicAlbum[] }) {
  const open = useOpenItem()
  const update = useUpdate('music_links')
  const genreNames = useGenreNames()
  const { playing, play } = useMusic()
  const mine = playlistTracks(tracks, l)
  const ref: PlayRef = `link:${l.id}`
  const on = playing === ref
  const canPlay = !!l.url && !!embedUrl(l.url)
  const artists = topOf(mine.map((t) => t.artist ?? ''), 3)
  const genres = topOf(mine.flatMap((t) => genreNames(t.genreIds).map((g) => g.name)), 3)
  const total = fmtTotal(mine.map((t) => t.durationSec))
  return (
    <article className="pl-card" aria-label={`Playlist ${l.name}`}>
      <button type="button" className="pl-card-art" tabIndex={-1} aria-label={`Abrir ${l.name}`} onClick={() => open('playlist', l.id)}>
        <Mosaic list={l} tracks={mine} albums={albums} />
      </button>
      <div className="pl-card-body">
        <button type="button" className="pl-card-title" onClick={() => open('playlist', l.id)}>
          {l.name}
        </button>
        <p className="pl-card-stats">{[mine.length ? count(mine.length, 'música', 'músicas') : 'vazia', total].filter(Boolean).join(' · ')}</p>
        {l.description && <p className="pl-card-desc">{l.description}</p>}
        <dl className="pl-card-facts">
          {artists.length > 0 && (
            <div>
              <dt>Artistas</dt>
              <dd>{artists.join(', ')}</dd>
            </div>
          )}
          {genres.length > 0 && (
            <div>
              <dt>Gêneros</dt>
              <dd>{genres.join(', ')}</dd>
            </div>
          )}
          {l.moods.length > 0 && (
            <div>
              <dt>Clima</dt>
              <dd>{l.moods.slice(0, 3).join(', ')}</dd>
            </div>
          )}
        </dl>
        <div className="pl-card-acts">
          {canPlay && (
            <Button size="sm" aria-pressed={on} aria-label={on ? `Fechar ${l.name}` : `Tocar ${l.name}`} onClick={() => play(on ? null : ref)}>
              {on ? <Pause /> : <Play />} {on ? 'Fechar' : 'Tocar'}
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => open('playlist', l.id)}>
            <ListMusic /> Ver as músicas
          </Button>
        </div>
      </div>
      <PeekPencil tipo="playlist" id={l.id} title={l.name} className="pencil-over" />
      <FavStar className="fav-over" on={l.favorite} label={l.name} onChange={(v) => update.mutate({ id: l.id, patch: { favorite: v } })} />
    </article>
  )
}

/** Álbuns › Por ano (3.13): os álbuns agrupados pelo ano (do mais novo ao mais antigo; sem ano no fim), só com o disco, o nome e o artista. */
export function AlbumsByYear({ albums, tracks }: { albums: MusicAlbum[]; tracks: MusicTrack[] }) {
  const open = useOpenItem()
  const update = useUpdate('music_albums')
  const years = [...new Set(albums.map((a) => a.year ?? null))].sort((a, b) => (a === null ? 1 : b === null ? -1 : b - a))
  return (
    <div className="ay-list">
      {years.map((y) => {
        const mine = albums.filter((a) => (a.year ?? null) === y)
        return (
          <section key={y ?? 'sem'} className="ay-year" aria-label={y ? `Álbuns de ${y}` : 'Álbuns sem ano'}>
            <h3 className="ay-head">
              {y ?? 'Sem ano'} <small>{count(mine.length, 'álbum', 'álbuns')}</small>
            </h3>
            <ul className="ay-grid">
              {mine.map((a) => {
                const n = albumTracks(tracks, a.id).length
                return (
                  <li key={a.id} className="ay-item">
                    <button type="button" onClick={() => open('album', a.id)} aria-label={`Abrir ${a.title}`}>
                      <DiscArt src={a.cover} title={a.title} />
                      <span className="ay-title">{a.title}</span>
                      <small>{[a.artist, n ? count(n, 'música', 'músicas') : null].filter(Boolean).join(' · ')}</small>
                    </button>
                    <FavStar className="ay-fav" on={a.favorite} label={a.title} onChange={(v) => update.mutate({ id: a.id, patch: { favorite: v } })} />
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
