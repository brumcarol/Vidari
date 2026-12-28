import { Disc3, ListMusic, Music, Pause, Play } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { hourInBrasilia } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { DrawButton } from '../draw/DrawDialog'
import { HubPanel, PanelEmpty } from '../common/HubPanel'
import { SubpageHub } from '../common/SubpageHub'
import { useCollection } from '@/data/hooks'
import { useCoverColor } from '../books/Spine'
import { Photo } from '../explore/PhotoField'
import { usePeek } from '../item/peek'
import { Stars } from '../watch/parts'
import { AMBIENT_SOUNDS, colorOfName, SOUND_GROUP_COLORS } from './ambient'
import { Disc } from './Disc'
import { FREQ_CATEGORIES, FREQ_COLORS } from './frequencies'
import { useWeather } from '../weather/useWeather'
import { skyKind, type Weather } from '@/domain/weather'
import { MIX_MOODS, mixMood, type Mix, type MixMood } from './mixes'
import { useSoundCounts } from './SoundsPage'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useArtists, useFrequencies, useMixes, useMusicLinks, useTracks } from './useMusicData'

/** Ouvir: os cartões de Música e Sons (cada número abre a aba certa), o que tocou há pouco e os favoritos, em cartões. */
export function ListenPage() {
  const page = pageByKey('ouvir')!
  const tracks = useTracks()
  const albums = useAlbums()
  const artists = useArtists()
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
  // o céu de agora escolhe junto com a hora (28/12): chovendo, os de chuva; frio, os de fogo e cabana
  const { weather } = useWeather()
  const sky = skySound(weather)
  const fits = (m: Mix) => !!sky && sky.re.test(`${m.id} ${m.name}`)
  const forNow = mixes.filter((m) => fits(m) || mixMood(m) === moment.mood).sort((a, b) => Number(fits(b)) - Number(fits(a)) || Number(!!b.favorite) - Number(!!a.favorite)).slice(0, 4)
  const toItem = (r: string): RecentItem | null => {
      const [kind, id] = r.split(':')
      if (kind === 'mix') {
        const m = mixes.find((x) => x.id === id)
        return m ? { key: r, glyph: m.glyph ?? '★', label: m.name, sub: 'Ambiente', on: mixId === m.id, act: () => playMix(m), color: mixColor(m) } : null
      }
      const on = playing === r
      const act = () => play(r as PlayRef)
      if (kind === 'track') {
        const t = tracks.find((x) => x.id === id)
        const al = t?.albumId ? albums.find((x) => x.id === t.albumId) : null
        return t ? { key: r, glyph: <Music />, label: t.title, sub: ['Música', t.artist].filter(Boolean).join(' · '), on, act, cover: al?.cover, rating: t.rating, see: { tipo: 'musica', id: t.id }, color: colorOfName(t.title) } : null
      }
      if (kind === 'album') {
        const a = albums.find((x) => x.id === id)
        return a ? { key: r, glyph: <Disc3 />, label: a.title, sub: ['Álbum', a.artist].filter(Boolean).join(' · '), on, act, cover: a.cover, rating: a.rating, see: { tipo: 'album', id: a.id }, color: colorOfName(a.title) } : null
      }
      const l = links.find((x) => x.id === id)
      return l ? { key: r, glyph: <ListMusic />, label: l.name, sub: 'Playlist', on, act, cover: l.cover, see: { tipo: 'playlist', id: l.id }, color: colorOfName(l.name) } : null
    }
  const recentItems = recent.map(toItem).filter((x) => x !== null)
  // nada tocou ainda: um favorito dela ou o ambiente que combina com agora
  const start = [favLinks[0] && `link:${favLinks[0].id}`, favTracks[0] && `track:${favTracks[0].id}`, links[0] && `link:${links[0].id}`, forNow[0] && `mix:${forNow[0].id}`].filter((x): x is string => !!x).map(toItem).filter((x) => x !== null)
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
              artistas: [{ n: artists.length, label: artists.length === 1 ? 'artista' : 'artistas', search: {} }],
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
              { id: 'denovo', title: 'Tocar de novo', label: 'Tocados há pouco', size: 'g', fit: true, bare: 'hero', body: <Turntable items={recentItems.length ? recentItems : start} fresh={!recentItems.length} /> },
              {
                id: 'momento',
                title: 'Para agora',
                label: 'Ambiente do momento',
                size: 'g',
                fit: true,
                bare: true,
                action: (
                  <span className="text-sm text-muted">
                    {moment.when}{sky ? `, ${sky.label}` : ''}: {MIX_MOODS.find((x) => x.key === moment.mood)!.label.toLowerCase()}
                  </span>
                ),
                body: (
                  <ul className="amb-tiles" aria-label="Ambientes para agora">
                    {forNow.map((m) => (
                      <li key={m.id}>
                        <button type="button" className={cn('amb-tile', mixId === m.id && 'is-on')} style={{ '--c': mixColor(m) } as React.CSSProperties} aria-pressed={mixId === m.id} onClick={() => playMix(m)}>
                          <span className="amb-tile-glyph" aria-hidden>
                            {m.glyph ?? '★'}
                          </span>
                          <b>{m.name}</b>
                          <small>{mixId === m.id ? 'tocando' : 'Ambiente'}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                ),
              },
              {
                id: 'playlists',
                title: 'Playlists',
                w: 2,
                fit: true,
                bare: true,
                action: (
                  <Link to="/ouvir/musica" search={{ aba: 'playlists' }} className="text-brand">
                    todas ›
                  </Link>
                ),
                body: links.length ? (
                  <ul className="pl-tiles" aria-label="Playlists">
                    {links.slice(0, 8).map((l) => {
                      const on = playing === `link:${l.id}`
                      return (
                        <li key={l.id}>
                          <button type="button" className={cn('pl-tile', on && 'is-on')} style={{ '--dc': colorOfName(l.name) } as React.CSSProperties} aria-pressed={on} onClick={() => play(`link:${l.id}`)} disabled={!l.url}>
                            <span className="pl-cover" aria-hidden>
                              <Photo src={l.cover ?? null} alt="" fallback={<ListMusic />} />
                              <i>{on ? <Pause /> : <Play />}</i>
                            </span>
                            <b>{l.name}</b>
                            {l.favorite && <small aria-label="favorita">♥</small>}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <PanelEmpty>Guarde suas playlists em Música › Playlists para tocar daqui.</PanelEmpty>
                ),
              },
              {
                id: 'frequencias',
                title: 'Frequências',
                label: 'Frequências por intenção',
                w: 1,
                fit: true,
                bare: true,
                action: (
                  <Link to="/ouvir/sons" search={{ aba: 'frequencias' }} className="text-brand">
                    todas ›
                  </Link>
                ),
                body: <FreqRows />,
              },
              {
                id: 'favoritos',
                title: 'Favoritos',
                w: 2,
                fit: true,
                body:
                  favMixes.length + favLinks.length + favTracks.length === 0 ? (
                    <PanelEmpty>Marque ♥ nos ambientes, playlists e músicas que você mais ama para eles ficarem aqui.</PanelEmpty>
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
            ]}
          />
        </div>
      </div>
    </>
  )
}

type RecentItem = { key: string; glyph: React.ReactNode; label: string; sub: string; on: boolean; act: () => void; cover?: string | null; rating?: number | null; color: string; see?: { tipo: 'musica' | 'album' | 'playlist'; id: string } }

/** A cor de um ambiente: a do grupo do primeiro som dele. */
function mixColor(m: Pick<Mix, 'sounds' | 'name'>) {
  const first = AMBIENT_SOUNDS.find((s) => s.id === Object.keys(m.sounds)[0])
  return first ? SOUND_GROUP_COLORS[first.group] : colorOfName(m.name)
}

/** A vitrola (23/12): o último que tocou, pronto para tocar de novo; os outros de há pouco embaixo. */
function Turntable({ items, fresh }: { items: RecentItem[]; fresh?: boolean }) {
  const peek = usePeek((x) => x.open)
  const first = items[0]
  const fromCover = useCoverColor(first?.cover)
  return (
    <div className="vinyl" style={{ '--vc': fromCover ?? first?.color ?? '#24687a' } as React.CSSProperties}>
      <Disc cover={first?.cover} color={first?.color ?? '#24687a'} glyph={first?.glyph ?? <Music />} spin={first?.on} />
      <div className="vinyl-tx">
        <small>{fresh && items.length ? 'Para começar' : 'Tocar de novo'}</small>
        <h3>{first?.label ?? 'Nada tocou ainda'}</h3>
        {first ? <p>{first.sub}</p> : <p>O que você tocar (ambientes, músicas, álbuns e playlists) aparece aqui para tocar de novo com um toque.</p>}
        {first?.rating ? <Stars value={first.rating} /> : null}
        {first && (
          <div className="cine-acts">
            <button type="button" className="cine-btn" aria-pressed={first.on} onClick={first.act} aria-label={`${first.on ? 'Tocando' : 'Tocar'} ${first.label}`}>
              {first.on ? <Pause aria-hidden /> : <Play aria-hidden />} {first.on ? 'Tocando' : 'Tocar'}
            </button>
            {first.see && (
              <button type="button" className="cine-btn is-line" onClick={() => peek(first.see!)} aria-label={`Abrir ${first.label}`}>
                Abrir
              </button>
            )}
          </div>
        )}
        {items.length > 1 && (
          <ul className="vinyl-more" aria-label="Tocados há pouco">
            {items.slice(1, 7).map((r) => (
              <li key={r.key}>
                <button type="button" aria-pressed={r.on} onClick={r.act} title={r.sub}>
                  <span className="vinyl-mini" style={{ '--dc': r.color } as React.CSSProperties} aria-hidden>
                    <Photo src={r.cover ?? null} alt="" fallback={<>{r.glyph}</>} />
                  </span>
                  <b>{r.label}</b>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** Uma frequência de cada intenção (a que está tocando, senão a primeira), para ligar com um toque. */
function FreqRows() {
  const all = useFrequencies()
  const { tones, toggleTone } = useMusic()
  return (
    <ul className="frq-rows" aria-label="Frequências por intenção">
      {FREQ_CATEGORIES.map((c) => {
        const mine = all.filter((f) => !f.own && f.category === c.key)
        const f = mine.find((x) => tones.includes(x.id)) ?? mine[0]
        if (!f) return null
        const on = tones.includes(f.id)
        return (
          <li key={c.key} style={{ '--sc': FREQ_COLORS[c.key] } as React.CSSProperties}>
            <button type="button" className={cn(on && 'is-on')} aria-pressed={on} onClick={() => toggleTone(f.id)} title={f.purpose}>
              <span className="min-w-0">
                <b>{c.label}</b>
                <small>{f.name}</small>
              </span>
              <svg viewBox="0 0 120 20" preserveAspectRatio="none" aria-hidden>
                <path d={`M0 10q5-${4 + (f.hz % 12)} 10 0${'t10 0'.repeat(11)}`} />
              </svg>
              {on ? <Pause aria-hidden /> : <Play aria-hidden />}
            </button>
          </li>
        )
      })}
    </ul>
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

/** Chuva, temporal, neblina ou frio pedem ambientes próprios; com tempo aberto, vale só a hora. */
export function skySound(w: Weather | null | undefined): { label: string; re: RegExp } | null {
  if (!w) return null
  const kind = skyKind(w.code)
  if (kind === 'chuva' || kind === 'temporal') return { label: 'chovendo', re: /chuva|tempestade|trov/i }
  if (kind === 'neblina') return { label: 'com neblina', re: /floresta|cabana|mist/i }
  if (w.temp <= 15) return { label: 'frio', re: /cabana|fogo|lareira|caldeir|acampamento|inverno|neve/i }
  return null
}

/** O clima que combina com a hora: madrugada e noite dormir, manhã e tarde estudar, almoço cozinhar, começo da noite relaxar. */
export function momentMood(h: number): { mood: MixMood; when: string } {
  if (h >= 22 || h < 5) return { mood: 'dormir', when: 'Hora de dormir' }
  if (h < 12) return { mood: 'estudar', when: 'Manhã' }
  if (h < 14) return { mood: 'casa', when: 'Hora do almoço' }
  if (h < 18) return { mood: 'estudar', when: 'Tarde' }
  return { mood: 'relaxar', when: 'Noite' }
}
