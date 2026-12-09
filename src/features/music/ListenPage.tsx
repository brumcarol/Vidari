import { Disc3, ListMusic, Music } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { hourInBrasilia } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { DrawButton } from '../draw/DrawDialog'
import { HubPanel, PanelEmpty } from '../common/HubPanel'
import { SubpageHub } from '../common/SubpageHub'
import { useCollection } from '@/data/hooks'
import { MIX_MOODS, mixMood, type MixMood } from './mixes'
import { IntentView } from './SoundViews'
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
  const reviews = useCollection('reviews').data ?? []
  const albumDone = albums.filter((a) => reviews.some((r) => r.targetType === 'album' && r.targetId === a.id && r.status === 'feita')).length
  const { recent, mixId, playing, playMix, play } = useMusic()
  const mixes = [...own, ...ready]
  const favMixes = mixes.filter((m) => m.favorite)
  const favLinks = links.filter((l) => l.favorite)
  const favTracks = tracks.filter((t) => t.favorite).slice(0, 8)
  const moment = momentMood(hourInBrasilia())
  const forNow = [...mixes.filter((m) => mixMood(m) === moment.mood)].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)).slice(0, 4)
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
              'ouvir-avaliacoes': [
                { n: albums.length - albumDone, label: 'para escrever', search: { aba: 'escrever' } },
                { n: albumDone, label: albumDone === 1 ? 'escrita' : 'escritas', search: {} },
              ],
            }}
          />
          <HubPanel
            pageKey="ouvir"
            pageLabel="Ouvir"
            tools={<DrawButton kind="musica" />}
            blocks={[
              {
                id: 'denovo',
                title: 'Tocar de novo',
                label: 'Tocados há pouco',
                size: 'm',
                body:
                  recentItems.length === 0 ? (
                    <PanelEmpty>O que você tocar (ambientes, músicas, álbuns e playlists) aparece aqui para tocar de novo com um toque.</PanelEmpty>
                  ) : (
                    <ul className="listen-tiles" aria-label="Tocados há pouco">
                      {recentItems.map((r) => (
                        <Tile key={r.key} glyph={r.glyph} label={r.label} sub={r.sub} on={r.on} onClick={r.act} />
                      ))}
                    </ul>
                  ),
              },
              {
                id: 'favoritos',
                title: 'Favoritos',
                size: 'm',
                body:
                  favMixes.length + favLinks.length + favTracks.length === 0 ? (
                    <PanelEmpty>Marque ★ nos ambientes, playlists e músicas que você mais ama para eles ficarem aqui.</PanelEmpty>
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
                  ),
              },
              {
                id: 'momento',
                title: 'Ambiente do momento',
                size: 'm',
                body: (
                  <>
                    <span className="text-xs text-muted">
                      {moment.when}: {MIX_MOODS.find((x) => x.key === moment.mood)!.label.toLowerCase()}
                    </span>
                    <ul className="listen-tiles is-one" aria-label="Ambientes para agora">
                      {forNow.map((m) => (
                        <Tile key={m.id} glyph={m.glyph ?? '★'} label={m.name} sub="Ambiente" on={mixId === m.id} onClick={() => playMix(m)} />
                      ))}
                    </ul>
                  </>
                ),
              },
              {
                id: 'playlists',
                title: 'Playlists',
                size: 'm',
                action: (
                  <Link to="/ouvir/musica" search={{ aba: 'playlists' }} className="text-brand">
                    todas ›
                  </Link>
                ),
                body: links.length ? (
                  <ul className="listen-tiles is-one" aria-label="Playlists">
                    {links.slice(0, 12).map((l) => (
                      <Tile key={l.id} glyph={<ListMusic />} label={l.name} sub={l.favorite ? 'Playlist ★' : 'Playlist'} on={playing === `link:${l.id}`} onClick={() => play(`link:${l.id}`)} disabled={!l.url} />
                    ))}
                  </ul>
                ) : (
                  <PanelEmpty>Guarde suas playlists em Música › Playlists para tocar daqui.</PanelEmpty>
                ),
              },
              {
                id: 'frequencias',
                title: 'Frequências por intenção',
                size: 'g',
                action: (
                  <Link to="/ouvir/sons" search={{ aba: 'frequencias' }} className="text-brand">
                    abrir ›
                  </Link>
                ),
                body: <IntentView />,
              },
            ]}
          />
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

/** O clima que combina com a hora: madrugada e noite dormir, manhã e tarde estudar, almoço cozinhar, começo da noite relaxar. */
export function momentMood(h: number): { mood: MixMood; when: string } {
  if (h >= 22 || h < 5) return { mood: 'dormir', when: 'Hora de dormir' }
  if (h < 12) return { mood: 'estudar', when: 'Manhã' }
  if (h < 14) return { mood: 'casa', when: 'Hora do almoço' }
  if (h < 18) return { mood: 'estudar', when: 'Tarde' }
  return { mood: 'relaxar', when: 'Noite' }
}
