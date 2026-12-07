import { Disc3, ListMusic, Music } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { useSoundCounts } from './SoundsPage'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useMixes, useMusicLinks, useTracks } from './useMusicData'

/** Ouvir: os cartões de Música e Sons (cada número abre a aba certa), o que tocou há pouco e os favoritos, em cartões. */
export function ListenPage() {
  const page = pageByKey('ouvir')!
  const tracks = useTracks()
  const albums = useAlbums()
  const links = useMusicLinks()
  const { ready, own } = useMixes()
  const sounds = useSoundCounts()
  const { recent, mixId, playing, playMix, play } = useMusic()
  const mixes = [...own, ...ready]
  const favMixes = mixes.filter((m) => m.favorite)
  const favLinks = links.filter((l) => l.favorite)
  const favTracks = tracks.filter((t) => t.favorite).slice(0, 8)
  const recentItems = recent
    .map((r) => {
      const [kind, id] = r.split(':')
      if (kind === 'mix') {
        const m = mixes.find((x) => x.id === id)
        return m ? { key: r, glyph: m.glyph ?? '★', label: m.name, sub: 'Ambiente', on: mixId === m.id, act: () => playMix(m) } : null
      }
      const name = kind === 'track' ? tracks.find((x) => x.id === id)?.title : kind === 'album' ? albums.find((x) => x.id === id)?.title : links.find((x) => x.id === id)?.name
      return name ? { key: r, glyph: kind === 'track' ? <Music /> : kind === 'album' ? <Disc3 /> : <ListMusic />, label: name, sub: kind === 'track' ? 'Música' : kind === 'album' ? 'Álbum' : 'Playlist', on: playing === r, act: () => play(r as PlayRef) } : null
    })
    .filter((x) => x !== null)
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto grid max-w-[1240px] gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="flex min-w-0 flex-col gap-5">
          <SubpageHub
            parent="ouvir"
            label="Partes de Ouvir"
            stats={{
              musica: [
                { n: tracks.length, label: tracks.length === 1 ? 'música' : 'músicas', search: { aba: 'musicas' } },
                { n: albums.length, label: albums.length === 1 ? 'álbum' : 'álbuns', search: { aba: 'albuns' } },
                { n: links.length, label: links.length === 1 ? 'playlist' : 'playlists', search: { aba: 'playlists' } },
              ],
              sons: [
                { n: sounds.sons, label: 'sons', search: {} },
                { n: sounds.ambientes, label: 'ambientes', search: { aba: 'ambientes' } },
                { n: sounds.frequencias, label: 'frequências', search: { aba: 'frequencias' } },
              ],
            }}
          />
          <section className="card flex flex-col gap-2" aria-label="Tocados há pouco">
            <span className="lab">Tocados há pouco</span>
            {recentItems.length === 0 ? (
              <p className="m-0 text-sm text-muted">O que você tocar (ambientes, músicas, álbuns e playlists) aparece aqui para tocar de novo com um toque.</p>
            ) : (
              <ul className="listen-tiles" aria-label="Tocados há pouco">
                {recentItems.map((r) => (
                  <Tile key={r.key} glyph={r.glyph} label={r.label} sub={r.sub} on={r.on} onClick={r.act} />
                ))}
              </ul>
            )}
          </section>
          <section className="card flex flex-col gap-2" aria-label="Favoritos">
            <span className="lab">Favoritos</span>
            {favMixes.length + favLinks.length + favTracks.length === 0 ? (
              <p className="m-0 text-sm text-muted">Marque ★ nos ambientes, playlists e músicas que você mais ama para eles ficarem aqui.</p>
            ) : (
              <ul className="listen-tiles" aria-label="Favoritos">
                {favMixes.map((m) => (
                  <Tile key={m.id} glyph={m.glyph ?? '★'} label={m.name} sub="Ambiente" on={mixId === m.id} onClick={() => playMix(m)} />
                ))}
                {favLinks.map((l) => (
                  <Tile key={l.id} glyph={<ListMusic />} label={l.name} sub="Playlist" on={playing === `link:${l.id}`} onClick={() => play(`link:${l.id}`)} disabled={!l.url} />
                ))}
                {favTracks.map((t) => (
                  <Tile key={t.id} glyph={<Music />} label={t.title} sub="Música" on={playing === `track:${t.id}`} onClick={() => play(`track:${t.id}`)} disabled={!t.url} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

/** Um cartão para tocar de novo: o símbolo, o nome e o tipo. */
function Tile({ glyph, label, sub, on, onClick, disabled }: { glyph: React.ReactNode; label: string; sub: string; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <li>
      <button type="button" className={cn('listen-tile', on && 'is-on')} aria-pressed={on} onClick={onClick} disabled={disabled}>
        <span className="listen-tile-glyph" aria-hidden>
          {glyph}
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="truncate">{label}</b>
          <small>{sub}</small>
        </span>
      </button>
    </li>
  )
}
