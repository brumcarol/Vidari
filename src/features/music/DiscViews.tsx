import { AudioLines, Disc3, Heart, Pause, Play } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { useUpdate } from '@/data/hooks'
import type { MusicAlbum, MusicLink, MusicTrack } from '@/domain/entities'
import { fmtDuration, fmtTotal } from '@/domain/tracklist'
import { cn } from '@/lib/cn'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { OwnGrid } from '../common/MyOrder'
import { useOpenItem } from '../item/useOpenItem'
import { ShelfHead } from '../watch/TitleShelves'
import { Stars } from '../watch/parts'
import { colorOfName } from './ambient'
import { Disc } from './Disc'
import { embedUrl } from './embed'
import { useMusic, type PlayRef } from './store'
import { albumTracks, Mosaic, playlistTracks } from './Tracks'

const songs = (n: number) => `${n} ${n === 1 ? 'música' : 'músicas'}`

/** As primeiras músicas, com a duração; as outras ficam na página do álbum ou da playlist. */
function Tracks({ list, max, label, more, artist, onMore }: { list: MusicTrack[]; max: number; label: string; more: string; artist?: boolean; onMore: () => void }) {
  const playing = useMusic((s) => s.playing)
  const shown = list.length <= max + 1 ? list : list.slice(0, max)
  return (
    <ol className="trk" aria-label={label}>
      {shown.map((t, i) => {
        const on = playing === `track:${t.id}`
        return (
          <li key={t.id}>
            <span>{on ? <AudioLines aria-label="tocando" /> : i + 1}</span>
            <b>
              {t.title}
              {t.favorite && <Heart className="disc-heart" aria-label="favorita" fill="currentColor" />}
              {artist && t.artist && <small>{t.artist}</small>}
            </b>
            <em>{fmtDuration(t.durationSec)}</em>
          </li>
        )
      })}
      {list.length > shown.length && (
        <li className="more">
          <button type="button" onClick={onMore}>
            + {songs(list.length - shown.length)} · {more}
          </button>
        </li>
      )}
    </ol>
  )
}

/** Álbuns › Discos (23/12): o disco saindo da capa, a nota dela e as primeiras músicas. */
export function AlbumCard({ album: a, tracks }: { album: MusicAlbum; tracks: MusicTrack[] }) {
  const open = useOpenItem()
  const update = useUpdate('music_albums')
  const navigate = useNavigate()
  const playing = useMusic((s) => s.playing)
  const mine = albumTracks(tracks, a.id)
  return (
    <article className="alb">
      <button type="button" className="alb-art" tabIndex={-1} aria-label={`Abrir ${a.title}`} onClick={() => open('album', a.id)}>
        <Disc cover={a.cover} color={colorOfName(a.title)} glyph={<Disc3 />} spin={playing === `album:${a.id}`} />
      </button>
      <div className="alb-tx">
        <button type="button" className="alb-t" onClick={() => open('album', a.id)}>
          {a.title}
        </button>
        <small>{[a.artist, a.year, mine.length ? songs(mine.length) : null, fmtTotal(mine.map((t) => t.durationSec))].filter(Boolean).join(' · ')}</small>
        <button type="button" className="album-review" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'album', id: a.id }, search: { aba: 'avaliacao' } } as never)} aria-label={`${a.rating ? 'Ver a avaliação' : 'Avaliar'}: ${a.title}`}>
          {a.rating ? <Stars value={a.rating} className="stars-sm" /> : 'Avaliar'}
        </button>
        {mine.length ? <Tracks list={mine} max={3} label={`Músicas de ${a.title}`} more="abrir o álbum" onMore={() => open('album', a.id)} /> : <p className="disc-empty">Sem músicas ainda. Abra o álbum e cole a lista.</p>}
      </div>
      <PeekPencil tipo="album" id={a.id} title={a.title} className="pencil-over" />
      <FavStar className="fav-over" on={a.favorite} label={a.title} onChange={(v) => update.mutate({ id: a.id, patch: { favorite: v } })} />
    </article>
  )
}

/** Playlists › Playlists (23/12): a última que tocou grande, com as músicas; embaixo, todas em capas. */
export function PlaylistCovers({ lists, tracks, albums }: { lists: MusicLink[]; tracks: MusicTrack[]; albums: MusicAlbum[] }) {
  const open = useOpenItem()
  const update = useUpdate('music_links')
  const { playing, play, recent } = useMusic()
  const lastRef = [playing, ...recent].find((r) => r?.startsWith('link:') && lists.some((l) => `link:${l.id}` === r))
  const big = lists.find((l) => `link:${l.id}` === lastRef) ?? lists[0]
  if (!big) return null
  const mine = playlistTracks(tracks, big)
  const playBtn = (l: MusicLink, cls: string, text?: boolean) => {
    if (!l.url || !embedUrl(l.url)) return null
    const ref: PlayRef = `link:${l.id}`
    const on = playing === ref
    return (
      <button type="button" className={cls} aria-pressed={on} aria-label={on ? `Fechar ${l.name}` : `Tocar ${l.name}`} onClick={() => play(on ? null : ref)}>
        {on ? <Pause aria-hidden /> : <Play aria-hidden />}
        {text && (on ? 'Fechar' : 'Tocar')}
      </button>
    )
  }
  return (
    <div className="shelves">
      <section className="pl-big" style={{ '--c': colorOfName(big.name) } as React.CSSProperties} aria-label={lastRef ? 'Tocada por último' : 'Para tocar'}>
        <button type="button" className="pl-big-art" tabIndex={-1} aria-label={`Ver ${big.name}`} onClick={() => open('playlist', big.id)}>
          <Mosaic list={big} tracks={mine} albums={albums} />
        </button>
        <div className="pl-big-tx">
          <small>{lastRef ? 'Tocada por último' : 'Para tocar'}</small>
          <h2>{big.name}</h2>
          <p>{[mine.length ? songs(mine.length) : null, fmtTotal(mine.map((t) => t.durationSec)), ...big.moods.slice(0, 2)].filter(Boolean).join(' · ')}</p>
          <div className="cine-acts">
            {playBtn(big, 'cine-btn', true)}
            <button type="button" className="cine-btn is-line" onClick={() => open('playlist', big.id)} aria-label={`Abrir ${big.name}`}>
              Abrir
            </button>
          </div>
          {mine.length > 0 && <Tracks list={mine} max={4} artist label={`Músicas de ${big.name}`} more="abrir a playlist" onMore={() => open('playlist', big.id)} />}
        </div>
      </section>
      <section>
        <ShelfHead title="Todas as playlists" sub={`${lists.length} ${lists.length === 1 ? 'playlist' : 'playlists'}`} />
        <OwnGrid className="pl-covers" label="Playlists" items={lists} name={(l) => l.name}>
          {(l) => {
            const own = playlistTracks(tracks, l)
            return (
              <article className={cn('plc', playing === `link:${l.id}` && 'is-on')}>
                <span className="plc-art">
                  <button type="button" tabIndex={-1} aria-label={`Ver ${l.name}`} onClick={() => open('playlist', l.id)}>
                    <Mosaic list={l} tracks={own} albums={albums} />
                  </button>
                  {playBtn(l, 'plc-play')}
                </span>
                <button type="button" className="po-t" onClick={() => open('playlist', l.id)}>
                  {l.name}
                </button>
                <small>{own.length ? songs(own.length) : l.url ? 'pelo link' : 'vazia'}</small>
                <PeekPencil tipo="playlist" id={l.id} title={l.name} className="pencil-over" />
                <FavStar className="fav-over" on={l.favorite} label={l.name} onChange={(v) => update.mutate({ id: l.id, patch: { favorite: v } })} />
              </article>
            )
          }}
        </OwnGrid>
      </section>
    </div>
  )
}
