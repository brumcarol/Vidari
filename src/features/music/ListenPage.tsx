import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { PageHeader } from '../common/PageHeader'
import { useSoundCounts } from './SoundsPage'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useMixes, useMusicLinks, useTracks } from './useMusicData'

/** Ouvir: o resumo de Música e de Sons, com atalhos, favoritos e o que tocou há pouco. */
export function ListenPage() {
  const page = pageByKey('ouvir')!
  const tracks = useTracks()
  const albums = useAlbums()
  const links = useMusicLinks()
  const { ready, own } = useMixes()
  const sounds = useSoundCounts()
  const { recent, mixId, playing, playMix, play } = useMusic()
  const mixes = [...own, ...ready]
  const shortcuts = [
    { label: 'Músicas', n: tracks.length, to: '/ouvir/musica', aba: 'musicas', icon: 'music' },
    { label: 'Álbuns', n: albums.length, to: '/ouvir/musica', aba: 'albuns', icon: 'disc-3' },
    { label: 'Playlists', n: links.length, to: '/ouvir/musica', aba: 'playlists', icon: 'list-todo' },
    { label: 'Sons', n: sounds.sons, to: '/ouvir/sons', aba: undefined, icon: 'audio-waveform' },
    { label: 'Ambientes', n: sounds.ambientes, to: '/ouvir/sons', aba: 'ambientes', icon: 'trees' },
    { label: 'Frequências', n: sounds.frequencias, to: '/ouvir/sons', aba: 'frequencias', icon: 'audio-lines' },
  ]
  const favMixes = mixes.filter((m) => m.favorite)
  const favLinks = links.filter((l) => l.favorite)
  const favTracks = tracks.filter((t) => t.favorite).slice(0, 8)
  const recentItems = recent
    .map((r) => {
      const [kind, id] = r.split(':')
      if (kind === 'mix') {
        const m = mixes.find((x) => x.id === id)
        return m ? { key: r, label: m.name, sub: 'Ambiente', on: mixId === m.id, act: () => playMix(m) } : null
      }
      const name = kind === 'track' ? tracks.find((x) => x.id === id)?.title : kind === 'album' ? albums.find((x) => x.id === id)?.title : links.find((x) => x.id === id)?.name
      return name ? { key: r, label: name, sub: kind === 'track' ? 'Música' : kind === 'album' ? 'Álbum' : 'Playlist', on: playing === r, act: () => play(r as PlayRef) } : null
    })
    .filter((x) => x !== null)
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto grid max-w-[1240px] gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="flex min-w-0 flex-col gap-5">
          <nav className="listen-hub" aria-label="Partes de Ouvir">
            <Link to="/ouvir/musica" className="listen-hub-card is-music">
              <DuoIcon name="music" />
              <b>Música</b>
              <span>
                {tracks.length} {tracks.length === 1 ? 'música' : 'músicas'} · {albums.length} {albums.length === 1 ? 'álbum' : 'álbuns'} · {links.length} {links.length === 1 ? 'playlist' : 'playlists'}
              </span>
            </Link>
            <Link to="/ouvir/sons" className="listen-hub-card is-sounds">
              <DuoIcon name="audio-waveform" />
              <b>Sons</b>
              <span>
                {sounds.sons} sons · {sounds.ambientes} ambientes · {sounds.frequencias} frequências
              </span>
            </Link>
          </nav>
          <section className="card flex flex-col gap-3" aria-label="Atalhos">
            <span className="lab">Atalhos</span>
            <div className="listen-shortcuts">
              {shortcuts.map((s) => (
                <Link key={s.label} to={s.to} search={s.aba ? { aba: s.aba } : {}} className="listen-shortcut">
                  <DuoIcon name={s.icon} />
                  <b>{s.n}</b>
                  <span>{s.label}</span>
                </Link>
              ))}
            </div>
          </section>
          <section className="card flex flex-col gap-2" aria-label="Favoritos">
            <span className="lab">Favoritos</span>
            {favMixes.length + favLinks.length + favTracks.length === 0 ? (
              <p className="m-0 text-sm text-muted">Marque ★ nos ambientes, playlists e músicas que você mais ama para eles ficarem aqui.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {favMixes.map((m) => (
                  <button key={m.id} type="button" className="chip" aria-pressed={mixId === m.id} onClick={() => playMix(m)}>
                    {m.glyph} {m.name}
                  </button>
                ))}
                {favLinks.map((l) => (
                  <button key={l.id} type="button" className="chip" aria-pressed={playing === `link:${l.id}`} onClick={() => play(`link:${l.id}`)} disabled={!l.url}>
                    ▶ {l.name}
                  </button>
                ))}
                {favTracks.map((t) => (
                  <button key={t.id} type="button" className="chip" aria-pressed={playing === `track:${t.id}`} onClick={() => play(`track:${t.id}`)} disabled={!t.url}>
                    ♪ {t.title}
                  </button>
                ))}
              </div>
            )}
          </section>
          <section className="card flex flex-col gap-2" aria-label="Tocados há pouco">
            <span className="lab">Tocados há pouco</span>
            {recentItems.length === 0 ? (
              <p className="m-0 text-sm text-muted">O que você tocar (ambientes, músicas, álbuns e playlists) aparece aqui para tocar de novo com um toque.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {recentItems.map((r) => (
                  <li key={r.key}>
                    <button type="button" className="listen-recent" aria-pressed={r.on} onClick={r.act}>
                      <span className="truncate font-semibold">{r.label}</span>
                      <span className="text-xs text-muted">{r.sub}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
