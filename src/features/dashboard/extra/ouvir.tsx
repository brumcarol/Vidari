import type { CSSProperties } from 'react'
import { Heart, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { fmtDuration, fmtTotal } from '@/domain/tracklist'
import { usePeek } from '@/features/item/peek'
import { useMusic } from '@/features/music/store'
import { useMixes, usePlaying } from '@/features/music/useMusicData'
import { colorOfName } from '@/features/music/ambient'
import { albumTracks, DiscArt, Mosaic } from '@/features/music/Tracks'
import { XCard, XEmpty } from './shared'

/** O último álbum que ela tocou (ou o favorito), com o vinil e o Tocar. */
export function DiscoMomento() {
  const albums = useCollection('music_albums').data ?? []
  const tracks = useCollection('music_tracks').data ?? []
  const { recent, playing, play } = useMusic()
  const peek = usePeek((s) => s.open)
  const fromRecent = recent
    .map((r) => {
      const [k, id] = r.split(':')
      if (k === 'album') return albums.find((a) => a.id === id)
      if (k === 'track') return albums.find((a) => a.id === tracks.find((t) => t.id === id)?.albumId)
      return undefined
    })
    .find((a) => !!a)
  const album = fromRecent ?? albums.find((a) => a.favorite) ?? albums[0] ?? null
  const list = album ? albumTracks(tracks, album.id) : []
  const total = list.reduce((n, t) => n + (t.durationSec ?? 0), 0)
  const on = !!album && playing === `album:${album.id}`
  return (
    <XCard page="musica" title="Disco do momento">
      {!album ? (
        <XEmpty>Nenhum álbum ainda.</XEmpty>
      ) : (
        <div className="xb-disc">
          <button type="button" className="xb-disc-art" onClick={() => peek({ tipo: 'album', id: album.id })} aria-label={`Abrir ${album.title}`}>
            <DiscArt src={album.cover} title={album.title} spin={on} />
          </button>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <b className="truncate">{album.title}</b>
            <small className="text-muted">{[album.artist, list.length ? `${list.length} ${list.length === 1 ? 'música' : 'músicas'}` : null, total ? fmtTotal(list.map((t) => t.durationSec)) : null].filter(Boolean).join(' · ')}</small>
            <button type="button" className="btn btn-primary btn-sm self-start" disabled={!album.url} onClick={() => play(on ? null : `album:${album.id}`)} title={album.url ? undefined : 'Este álbum não tem link para tocar'}>
              {on ? <Pause aria-hidden /> : <Play aria-hidden />} {on ? 'Parar' : 'Tocar'}
            </button>
          </span>
        </div>
      )}
    </XCard>
  )
}

/** Os ambientes favoritos (ou os primeiros), um toque para tocar. */
export function SonsAgora() {
  const { ready, own } = useMixes()
  const { mixId, playMix, stopSounds } = useMusic()
  const all = [...own, ...ready]
  const fav = all.filter((m) => m.favorite)
  const list = (fav.length ? fav : all).slice(0, 6)
  return (
    <XCard page="sons" title="Sons para agora">
      {list.length === 0 ? (
        <XEmpty>Nenhum ambiente ainda.</XEmpty>
      ) : (
        <>
          <div className="xb-mixes">
            {list.map((m) => (
              <button key={m.id} type="button" className="xb-mix" style={{ '--sc': colorOfName(m.name) } as CSSProperties} aria-pressed={mixId === m.id} onClick={() => (mixId === m.id ? stopSounds() : playMix(m))}>
                <span aria-hidden>{m.glyph ?? '★'}</span> {m.name}
              </button>
            ))}
          </div>
          {!fav.length && <small className="text-muted">Marque ambientes como favoritos em Sons para escolher quais aparecem aqui.</small>}
        </>
      )}
    </XCard>
  )
}

export function MusicasFavoritas() {
  const tracks = (useCollection('music_tracks').data ?? []).filter((t) => t.favorite).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  const { playing, play } = useMusic()
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="musica" title="Músicas favoritas">
      {tracks.length === 0 ? (
        <XEmpty>Nenhuma música com coração ainda.</XEmpty>
      ) : (
        <ul className="xb-list">
          {tracks.map((t) => {
            const on = playing === `track:${t.id}`
            return (
              <li key={t.id} className={cn('xb-track', on && 'is-on')}>
                <button type="button" className="xb-play" disabled={!t.url} aria-label={on ? `Parar ${t.title}` : `Tocar ${t.title}`} onClick={() => play(on ? null : `track:${t.id}`)}>
                  {on ? <Pause aria-hidden /> : <Play aria-hidden />}
                </button>
                <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold" onClick={() => peek({ tipo: 'musica', id: t.id })}>
                  {t.title}
                  {t.artist && <small className="ml-1.5 font-normal text-muted">{t.artist}</small>}
                </button>
                <Heart className="xb-heart" aria-hidden />
                {t.durationSec ? <small className="tabular-nums text-muted">{fmtDuration(t.durationSec)}</small> : null}
              </li>
            )
          })}
        </ul>
      )}
    </XCard>
  )
}

export function MinhasPlaylists() {
  const links = (useCollection('music_links').data ?? []).sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.position - b.position)
  const tracks = useCollection('music_tracks').data ?? []
  const albums = useCollection('music_albums').data ?? []
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="musica" title="Minhas playlists" search={{ aba: 'playlists' }}>
      {links.length === 0 ? (
        <XEmpty>Nenhuma playlist ainda.</XEmpty>
      ) : (
        <div className="xb-lists">
          {links.map((l) => (
            <button key={l.id} type="button" className="xb-listcard" onClick={() => peek({ tipo: 'playlist', id: l.id })}>
              <Mosaic list={l} tracks={tracks} albums={albums} />
              <span className="truncate">{l.name}</span>
            </button>
          ))}
        </div>
      )}
    </XCard>
  )
}

/** O tocador pequeno: o que está tocando, com voltar e passar (dentro do álbum) e parar. */
export function TocandoAgora() {
  const tracks = useCollection('music_tracks').data ?? []
  const { playing, play, sounds, stopAll } = useMusic()
  const current = usePlaying(playing)
  const [kind, id] = (playing ?? ':').split(':')
  const track = kind === 'track' ? tracks.find((t) => t.id === id) : undefined
  const siblings = track?.albumId ? albumTracks(tracks, track.albumId) : []
  const at = track ? siblings.findIndex((t) => t.id === track.id) : -1
  const prev = at > 0 ? siblings[at - 1] : undefined
  const next = at >= 0 && at < siblings.length - 1 ? siblings[at + 1] : undefined
  return (
    <XCard page="ouvir" title="Tocando agora">
      {!current && !sounds.length ? (
        <XEmpty>Nada tocando agora.</XEmpty>
      ) : (
        <div className="flex flex-col gap-2">
          {current && (
            <div className="xb-now">
              <DiscArt src={current.cover} title={current.name} className="xb-now-art" spin />
              <span className="min-w-0 flex-1">
                <b className="block truncate">{current.name}</b>
                <small className="text-muted">{current.kind === 'link' ? 'Playlist' : current.kind === 'album' ? 'Álbum' : 'Música'}</small>
              </span>
            </div>
          )}
          {sounds.length > 0 && <small className="text-muted">{sounds.length === 1 ? '1 som ligado' : `${sounds.length} sons ligados`}</small>}
          <div className="flex items-center justify-center gap-2">
            {track && (
              <button type="button" className="icon-btn" aria-label="Música anterior" disabled={!prev} onClick={() => prev && play(`track:${prev.id}`)}>
                <SkipBack />
              </button>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={stopAll}>
              <Pause aria-hidden /> Parar tudo
            </button>
            {track && (
              <button type="button" className="icon-btn" aria-label="Próxima música" disabled={!next} onClick={() => next && play(`track:${next.id}`)}>
                <SkipForward />
              </button>
            )}
          </div>
        </div>
      )}
    </XCard>
  )
}
