import { Capsule } from '../common/Capsule'
import { useState, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ClipboardPaste, ExternalLink, Heart, ListMusic, ListPlus, NotebookPen, Pause, Pencil, Play, Plus, Star } from 'lucide-react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { MusicLink, MusicTrack } from '@/domain/entities'
import { fmtRating, findReview } from '@/domain/watch'
import { genreHue } from '@/domain/genres'
import { fmtDuration, fmtTotal, type PastedTrack } from '@/domain/tracklist'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { embedUrl } from '../music/embed'
import { AlbumDialog, PlaylistDialog, TrackDialog, TrackPicker, useGenreNames } from '../music/MusicDialogs'
import { useMusic, type PlayRef } from '../music/store'
import { useAlbums, useMusicLinks, useTracks } from '../music/useMusicData'
import { albumTracks, DiscArt, Mosaic, PasteTracksDialog, playlistTracks, reorderPositions, TrackTable } from '../music/Tracks'
import { Poster, Stars } from '../watch/parts'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { ReviewMini } from '../reviews/ReviewMini'
import { albumTarget } from '../reviews/ReviewsHub'
import { useMigrateAlbumReviews } from '../reviews/migrateAlbumReviews'
import { FavStar } from '../common/FavStar'
import { useCoverColor } from '../books/Spine'
import { Empty, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, useGoBack, type PeekInfo } from './ItemShell'
import { TextNote } from './GoalPage'
import { LinksPanel } from '../links/LinksPanel'
import { useOpenItem } from './useOpenItem'
import { useInPeek } from './peek'

const http = (u: string | null | undefined): u is string => !!u && /^https?:\/\//i.test(u)
const hostLabel = (u: string) => (/spotify/i.test(u) ? 'Spotify' : /youtu/i.test(u) ? 'YouTube' : /deezer/i.test(u) ? 'Deezer' : /apple/i.test(u) ? 'Apple Music' : 'Abrir link')
const hueColor = (title: string) => `oklch(0.5 0.11 ${genreHue(title)})`
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

function useBackToMusic(aba: 'musicas' | 'albuns' | 'playlists') {
  const navigate = useNavigate()
  return useGoBack(() => navigate({ to: '/ouvir/musica', search: { aba } } as never))
}

function NotFound({ kind, loading, back }: { kind: string; loading: boolean; back: () => void }) {
  return (
    <ItemPage color="var(--v-brand)" label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
    </ItemPage>
  )
}

/**
 * A faixa de cima das páginas de música, álbum e playlist (prévia de 09/12): igual à do livro, na cor da capa,
 * com a capa (o disco, o mosaico), o nome, a nota e os botões. Na paginazinha, fica a faixa padrão das outras coisas.
 */
function MusicHero({ bc, back, kind, title, sub, media, buttons, peek }: { bc: string; back: () => void; kind: string; title: string; sub?: ReactNode; media: ReactNode; buttons: ReactNode; peek: { media: ReactNode; actions: ReactNode; info: PeekInfo } }) {
  const inPeek = useInPeek()
  if (inPeek) return <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={title} subtitle={sub} media={peek.media} actions={peek.actions} peekInfo={peek.info} />
  return (
    <header className="bk-hero mu-hero" style={{ '--bc': bc } as React.CSSProperties}>
      <button type="button" className="item-back bk-back" onClick={back}>
        <ArrowLeft aria-hidden /> Voltar
      </button>
      <div className="mu-hero-in">
        <div className="mu-hero-media">{media}</div>
        <div className="bk-hero-text">
          <span className="bk-kind">{kind}</span>
          <h1 className="bk-title">{title}</h1>
          {sub && <p className="bk-sub mu-sub">{sub}</p>}
          <div className="bk-btns">{buttons}</div>
        </div>
      </div>
    </header>
  )
}

/** Tocar aqui dentro e abrir o link lá fora, no jeito dos botões da faixa. */
function HeroPlay({ playRef, url, name }: { playRef: PlayRef; url: string | null | undefined; name: string }) {
  const { playing, play } = useMusic()
  const on = playing === playRef
  return (
    <>
      {!!url && !!embedUrl(url) && (
        <button type="button" className="bk-btn is-main" onClick={() => play(on ? null : playRef)} aria-pressed={on} aria-label={on ? `Fechar ${name}` : `Tocar ${name}`}>
          {on ? <Pause aria-hidden /> : <Play aria-hidden />} {on ? 'Fechar' : 'Tocar'}
        </button>
      )}
      {http(url) && (
        <a className="bk-btn" href={url} target="_blank" rel="noopener noreferrer">
          {hostLabel(url)} ↗
        </a>
      )}
    </>
  )
}

function HeroEdit({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="bk-btn" onClick={onClick} data-edit>
      <Pencil aria-hidden /> Editar
    </button>
  )
}

/** Tocar e Editar na paginazinha (botões padrão). */
function PlayActions({ playRef, url, name, onEdit }: { playRef: PlayRef; url: string | null | undefined; name: string; onEdit: () => void }) {
  const { playing, play } = useMusic()
  const on = playing === playRef
  const canPlay = !!url && !!embedUrl(url)
  return (
    <>
      {canPlay && (
        <Button size="sm" onClick={() => play(on ? null : playRef)} aria-pressed={on} aria-label={on ? `Fechar ${name}` : `Tocar ${name}`}>
          {on ? <Pause /> : <Play />} {on ? 'Fechar' : 'Tocar'}
        </Button>
      )}
      {http(url) && (
        <Button size="sm" variant="secondary" onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>
          <ExternalLink /> {hostLabel(url)}
        </Button>
      )}
      <Button size="sm" variant={canPlay ? 'ghost' : 'primary'} onClick={onEdit} data-edit>
        <Pencil /> Editar
      </Button>
    </>
  )
}

function FavButton({ on, name, onToggle, heart }: { on: boolean; name: string; onToggle: () => void; heart?: boolean }) {
  return (
    <button type="button" className="icon-btn" aria-pressed={on} aria-label={on ? `Tirar ${name} dos favoritos` : `Favoritar ${name}`} onClick={onToggle}>
      {heart ? <Heart className={cn('h-4 w-4', on && 'fill-current text-brand')} /> : <Star className={cn('h-4 w-4', on && 'fill-current text-brand')} />}
    </button>
  )
}

/** ♥ da música na faixa colorida. */
function HeartFav({ on, name, onToggle }: { on: boolean; name: string; onToggle: () => void }) {
  return (
    <button type="button" className={cn('fav-star bk-fav', on && 'is-on')} aria-pressed={on} aria-label={on ? `Tirar ${name} das favoritas` : `Favoritar ${name}`} title={on ? 'Favorita' : 'Favoritar'} onClick={onToggle}>
      <Heart fill={on ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}

/** As avaliações (de filme, livro, lugar…) que dizem que esta coisa “me lembra”. */
function useRemindedBy(kind: 'musica' | 'album' | 'playlist', id: string) {
  const reviews = useCollection('reviews').data ?? []
  const titles = useCollection('titles').data ?? []
  const books = useCollection('books').data ?? []
  const places = useCollection('places').data ?? []
  return reviews
    .filter((r) => !r.deletedAt && r.links.some((l) => l.kind === kind && l.refId === id))
    .map((r) => {
      const t = titles.find((x) => x.id === r.targetId)
      const b = books.find((x) => x.id === r.targetId)
      const p = places.find((x) => x.id === r.targetId)
      return { id: r.id, name: t?.title ?? b?.title ?? p?.name ?? 'Avaliação', kind: t ? (t.kind === 'filme' ? 'filme' : 'série') : b ? 'livro' : p ? 'lugar' : 'avaliação' }
    })
}

function PlaylistCards({ lists, label }: { lists: MusicLink[]; label: (l: MusicLink) => string }) {
  const open = useOpenItem()
  return (
    <>
      {lists.map((l) => (
        <button key={l.id} type="button" className="item-link-card" onClick={() => open('playlist', l.id)}>
          <span className="sq">
            <ListMusic />
          </span>
          <span>
            <b>{l.name}</b>
            <small>{label(l)}</small>
          </span>
        </button>
      ))}
    </>
  )
}

function RemindedPanel({ items }: { items: ReturnType<typeof useRemindedBy> }) {
  if (!items.length) return null
  return (
    <Panel title="Lembra de">
      <p className="item-empty">Avaliações que dizem que isto “me lembra”:</p>
      <ul className="item-history">
        {items.map((r) => (
          <li key={r.id}>
            <b>{r.kind}</b>
            <span>{r.name}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/* ---------- Música ---------- */

type TrackTab = 'sobre' | 'letra' | 'ligacoes'
export function TrackPage({ id, tab: initialTab }: { id: string; tab?: string }) {
  const q = useCollection('music_tracks')
  const tracks = useTracks()
  const albums = useAlbums()
  const lists = useMusicLinks()
  const genreNames = useGenreNames()
  const update = useUpdate('music_tracks')
  const open = useOpenItem()
  const back = useBackToMusic('musicas')
  const reminded = useRemindedBy('musica', id)
  const [tab, setTab] = useState<TrackTab>(initialTab === 'letra' ? 'letra' : 'sobre')
  const [editing, setEditing] = useState(false)
  const t = tracks.find((x) => x.id === id)
  const album = t ? (albums.find((a) => a.id === t.albumId) ?? null) : null
  const fromCover = useCoverColor(album?.cover)
  if (!t) return <NotFound kind="Música" loading={q.isLoading} back={back} />
  const inLists = lists.filter((l) => l.trackIds.includes(t.id))
  const genres = genreNames(t.genreIds)
  const siblings = album ? albumTracks(tracks, album.id) : []
  const bc = fromCover ?? hueColor(album?.title ?? t.title)
  const fav = () => update.mutate({ id: t.id, patch: { favorite: !t.favorite } })
  const cover = <span className="item-cover mu-cover">{album?.cover ? <Poster src={album.cover} title={album.title} /> : <span aria-hidden>♪</span>}</span>
  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Música: ${t.title}`}>
      <MusicHero
        bc={bc}
        back={back}
        kind={['Música', fmtDuration(t.durationSec), album?.year].filter(Boolean).join(' · ')}
        title={t.title}
        sub={
          <>
            {[t.artist ?? 'sem artista', album ? `álbum ${album.title}` : null].filter(Boolean).join(' · ')}
            {t.rating ? <Stars value={t.rating} className="stars-sm" /> : null}
          </>
        }
        media={cover}
        buttons={
          <>
            <HeroPlay playRef={`track:${t.id}`} url={t.url} name={t.title} />
            <HeroEdit onClick={() => setEditing(true)} />
            <HeartFav on={t.favorite} name={t.title} onToggle={fav} />
          </>
        }
        peek={{
          media: cover,
          actions: (
            <>
              <PlayActions playRef={`track:${t.id}`} url={t.url} name={t.title} onEdit={() => setEditing(true)} />
              <FavButton heart on={t.favorite} name={t.title} onToggle={fav} />
            </>
          ),
          info: {
            caps: <MusicCaps genres={genres} moods={t.moods} />,
            facts: [
              { k: 'Álbum', v: album?.title },
              { k: 'Duração', v: fmtDuration(t.durationSec) || null },
              { k: 'Playlists', v: inLists.length ? inLists.map((l) => l.name).slice(0, 3).join(', ') : null },
            ],
            text: t.lyrics || t.notes,
          },
        }}
      />
      <ItemTabs
        tabs={[
          { id: 'sobre', label: 'Sobre' },
          { id: 'letra', label: 'Letra e notas' },
          { id: 'ligacoes', label: 'Ligações' },
        ]}
        value={tab}
        onChange={setTab}
        label={`Partes de ${t.title}`}
      />
      <ItemBody
        main={
          tab === 'ligacoes' ? (
            <Panel title="Ligações">
              <LinksPanel me={{ type: 'musica', id: t.id }} name="esta música" />
            </Panel>
          ) : tab === 'sobre' ? (
            <>
              {album ? (
                <Panel title={`Do álbum ${album.title}`}>
                  <TrackTable tracks={siblings} albums={albums} label={`Músicas de ${album.title}`} current={t.id} onOpen={(x) => open('musica', x.id)} />
                  <Button size="sm" variant="ghost" className="self-start" onClick={() => open('album', album.id)}>
                    Abrir o álbum
                  </Button>
                </Panel>
              ) : (
                <Empty>Esta música não está em nenhum álbum. Toque em Editar para escolher o álbum.</Empty>
              )}
              {(t.lyrics || t.notes) && (
                <Panel title={t.lyrics ? 'Letra' : 'Notas'}>
                  <p className="item-lyrics is-clamped">{t.lyrics || t.notes}</p>
                  <Button size="sm" variant="ghost" className="self-start" onClick={() => setTab('letra')}>
                    Ver {t.lyrics ? 'a letra inteira' : 'as notas'}
                  </Button>
                </Panel>
              )}
              {inLists.length > 0 && (
                <Panel title="Nas playlists">
                  <PlaylistCards lists={inLists} label={(l) => `playlist · ${count(l.trackIds.length, 'música', 'músicas')}`} />
                </Panel>
              )}
              <RemindedPanel items={reminded} />
            </>
          ) : (
            <>
              <TextNote key={`l${t.id}`} label="Letra" initial={t.lyrics ?? ''} onSave={(v) => update.mutate({ id: t.id, patch: { lyrics: v.slice(0, 20000) || null } })} />
              <TextNote key={`n${t.id}`} label="Notas" initial={t.notes ?? ''} onSave={(v) => update.mutate({ id: t.id, patch: { notes: v.slice(0, 4000) || null } })} />
            </>
          )
        }
        side={
          <Panel title="Detalhes">
            <Props
              rows={[
                { k: 'Artista', v: t.artist },
                {
                  k: 'Álbum',
                  v: album ? (
                    <button type="button" className="item-inline-link" onClick={() => open('album', album.id)}>
                      {album.title}
                    </button>
                  ) : null,
                },
                { k: 'Duração', v: fmtDuration(t.durationSec) || null },
                { k: 'Gênero', v: genres.map((g) => g.name).join(', ') },
                { k: 'Clima', v: t.moods.join(', ') },
                { k: 'Nota', v: t.rating ? fmtRating(t.rating) : null },
                { k: 'Link', v: http(t.url) ? hostLabel(t.url) : null },
              ]}
            />
          </Panel>
        }
      />
      <TrackDialog track={t} open={editing} onOpenChange={setEditing} />
    </ItemPage>
  )
}

/* ---------- Álbum ---------- */

type AlbumTab = 'musicas' | 'avaliacao' | 'notas' | 'ligacoes'

export function AlbumPage({ id, tab: initialTab }: { id: string; tab?: string }) {
  useMigrateAlbumReviews()
  const q = useCollection('music_albums')
  const albums = useAlbums()
  const tracks = useTracks()
  const lists = useMusicLinks()
  const reviews = useCollection('reviews').data ?? []
  const genreNames = useGenreNames()
  const update = useUpdate('music_albums')
  const updateTrack = useUpdate('music_tracks')
  const insertTrack = useInsert('music_tracks')
  const open = useOpenItem()
  const back = useBackToMusic('albuns')
  const reminded = useRemindedBy('album', id)
  const [tab, setTab] = useState<AlbumTab>(initialTab === 'avaliacao' ? 'avaliacao' : 'musicas')
  const [editing, setEditing] = useState(false)
  const [addingTrack, setAddingTrack] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [picking, setPicking] = useState(false)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const { playing } = useMusic()
  const a = albums.find((x) => x.id === id)
  const fromCover = useCoverColor(a?.cover)
  if (!a) return <NotFound kind="Álbum" loading={q.isLoading} back={back} />
  const mine = albumTracks(tracks, a.id)
  const inLists = lists.filter((l) => l.trackIds.some((tid) => mine.some((t) => t.id === tid)))
  const genres = genreNames(a.genreIds)
  const total = fmtTotal(mine.map((t) => t.durationSec))
  const favs = mine.filter((t) => t.favorite).length
  const review = findReview(reviews, { targetType: 'album', targetId: a.id })
  const bc = fromCover ?? hueColor(a.title)
  const write = () => setWriter(albumTarget(a, (aid, rating) => update.mutate({ id: aid, patch: { rating } })))
  const writeLabel = review ? (review.status === 'rascunho' ? 'Continuar a avaliação' : 'Editar a avaliação') : 'Escrever avaliação'
  const fav = () => update.mutate({ id: a.id, patch: { favorite: !a.favorite } })
  const reorder = (ordered: MusicTrack[]) => reorderPositions(ordered).forEach((x) => updateTrack.mutate({ id: x.id, patch: { position: x.position } }))
  const paste = (xs: PastedTrack[]) => {
    const base = Date.now()
    xs.forEach((p, i) => insertTrack.mutate({ title: p.title, artist: p.artist ?? a.artist ?? null, albumId: a.id, durationSec: p.durationSec, genreIds: [...a.genreIds], moods: [], favorite: false, position: base + i }))
  }
  const rating = review?.rating ?? a.rating
  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Álbum: ${a.title}`}>
      <MusicHero
        bc={bc}
        back={back}
        kind={['Álbum', a.year, mine.length ? count(mine.length, 'música', 'músicas') : null, total].filter(Boolean).join(' · ')}
        title={a.title}
        sub={
          <>
            {a.artist ? `de ${a.artist}` : 'sem artista'}
            {rating ? <Stars value={rating} className="stars-sm" /> : null}
          </>
        }
        media={<DiscArt src={a.cover} title={a.title} className="mu-disc" spin={playing === `album:${a.id}`} />}
        buttons={
          <>
            <HeroPlay playRef={`album:${a.id}`} url={a.url} name={a.title} />
            <button type="button" className="bk-btn" onClick={write}>
              <NotebookPen aria-hidden /> {writeLabel}
            </button>
            <HeroEdit onClick={() => setEditing(true)} />
            <FavStar className="bk-fav" on={a.favorite} label={a.title} onChange={fav} />
          </>
        }
        peek={{
          media: <Poster src={a.cover} title={a.title} className="is-square" />,
          actions: (
            <>
              <PlayActions playRef={`album:${a.id}`} url={a.url} name={a.title} onEdit={() => setEditing(true)} />
              <Button size="sm" variant="secondary" onClick={write}>
                <NotebookPen /> {writeLabel}
              </Button>
              <FavButton on={a.favorite} name={a.title} onToggle={fav} />
            </>
          ),
          info: {
            caps: <MusicCaps genres={genres} moods={a.moods} />,
            facts: [
              { k: 'Músicas', v: mine.length ? String(mine.length) : null },
              { k: 'Duração', v: total || null },
              { k: 'Ano', v: a.year ? String(a.year) : null },
              { k: 'Algumas', v: mine.slice(0, 3).map((m) => m.title).join(', ') || null },
            ],
            text: a.notes,
          },
        }}
      />
      <ItemTabs
        tabs={[
          { id: 'musicas', label: `Músicas · ${mine.length}` },
          { id: 'avaliacao', label: 'Avaliação completa' },
          { id: 'notas', label: 'Notas' },
          { id: 'ligacoes', label: 'Ligações' },
        ]}
        value={tab}
        onChange={setTab}
        label={`Partes de ${a.title}`}
      />
      <ItemBody
        main={
          <>
            {tab === 'ligacoes' && (
              <Panel title="Ligações">
                <LinksPanel me={{ type: 'album', id: a.id }} name="este álbum" />
              </Panel>
            )}
            {tab === 'musicas' && (
              <>
                <Panel title="Músicas">
                  {mine.length ? (
                    <TrackTable tracks={mine} albums={albums} lists={lists} label="Músicas" onOpen={(t) => open('musica', t.id)} onReorder={reorder} onRemove={(t) => updateTrack.mutate({ id: t.id, patch: { albumId: null } })} removeLabel="Tirar do álbum:" />
                  ) : (
                    <p className="item-empty">Nenhuma música neste álbum ainda. Cole a lista inteira de uma vez ou ponha uma por uma.</p>
                  )}
                  <div className="mu-add">
                    <Button size="sm" variant="secondary" onClick={() => setAddingTrack(true)}>
                      <Plus /> Música
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setPasting(true)}>
                      <ClipboardPaste /> Colar a lista de músicas
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
                      <ListPlus /> Escolher das minhas músicas
                    </Button>
                    {mine.length > 1 && <span className="mu-hint">arraste para mudar a ordem</span>}
                  </div>
                  {picking && <TrackPicker chosen={mine.map((t) => t.id)} onToggle={(tid) => updateTrack.mutate({ id: tid, patch: mine.some((t) => t.id === tid) ? { albumId: null } : { albumId: a.id, position: Date.now() } })} onClose={() => setPicking(false)} />}
                </Panel>
                <RemindedPanel items={reminded} />
              </>
            )}
            {tab === 'avaliacao' && <ReviewView type="album" review={review} heading="Avaliação do álbum" empty="Escreva com as perguntinhas guiadas: a primeira impressão, as músicas, como ele te fez sentir, o momento da vida e o fechamento." onWrite={write} />}
            {tab === 'notas' && <TextNote label="Notas" initial={a.notes ?? ''} onSave={(v) => update.mutate({ id: a.id, patch: { notes: v || null } })} />}
          </>
        }
        side={
          <>
            <ReviewMini review={review} onAll={review ? () => setTab('avaliacao') : undefined} onWrite={write} />
            <Panel title="Sobre o álbum">
              <Props
                rows={[
                  { k: 'Artista', v: a.artist },
                  { k: 'Ano', v: a.year ? String(a.year) : null },
                  { k: 'Gênero', v: genres.map((g) => g.name).join(', ') },
                  { k: 'Duração', v: total || null },
                  { k: 'Clima', v: a.moods.join(', ') },
                  { k: 'Favoritas', v: favs ? count(favs, 'música', 'músicas') : null },
                  { k: 'Link', v: http(a.url) ? hostLabel(a.url) : null },
                ]}
              />
            </Panel>
            {inLists.length > 0 && (
              <Panel title="Nas playlists">
                <PlaylistCards lists={inLists} label={(l) => `playlist · ${count(l.trackIds.filter((tid) => mine.some((t) => t.id === tid)).length, 'música daqui', 'músicas daqui')}`} />
              </Panel>
            )}
          </>
        }
      />
      <AlbumDialog album={a} open={editing} onOpenChange={setEditing} />
      <TrackDialog track={null} open={addingTrack} onOpenChange={setAddingTrack} albumId={a.id} />
      <PasteTracksDialog open={pasting} onOpenChange={setPasting} artist={a.artist} where={`Álbum · ${a.title}`} onAdd={paste} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}

/* ---------- Playlist ---------- */

type ListTab = 'musicas' | 'notas' | 'ligacoes'
export function PlaylistPage({ id }: { id: string }) {
  const q = useCollection('music_links')
  const lists = useMusicLinks()
  const tracks = useTracks()
  const albums = useAlbums()
  const update = useUpdate('music_links')
  const updateTrack = useUpdate('music_tracks')
  const insertTrack = useInsert('music_tracks')
  const open = useOpenItem()
  const back = useBackToMusic('playlists')
  const reminded = useRemindedBy('playlist', id)
  const notes = usePreference<{ text: string }>(`notas:playlist:${id}`, { text: '' })
  const [tab, setTab] = useState<ListTab>('musicas')
  const [editing, setEditing] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [picking, setPicking] = useState(false)
  const l = lists.find((x) => x.id === id)
  const mine = l ? playlistTracks(tracks, l) : []
  const firstCover = l?.cover ?? mine.map((t) => albums.find((a) => a.id === t.albumId)?.cover).find(Boolean)
  const fromCover = useCoverColor(firstCover)
  if (!l) return <NotFound kind="Playlist" loading={q.isLoading} back={back} />
  const total = fmtTotal(mine.map((t) => t.durationSec))
  const bc = fromCover ?? hueColor(l.name)
  const setIds = (ids: string[]) => update.mutate({ id: l.id, patch: { trackIds: ids } })
  const fav = () => update.mutate({ id: l.id, patch: { favorite: !l.favorite } })
  // colar: as que já existem entram como estão; as outras viram músicas novas (sem álbum)
  const paste = (xs: PastedTrack[]) => {
    const base = Date.now()
    const ids = [...l.trackIds]
    xs.forEach((p, i) => {
      const found = tracks.find((t) => norm(t.title) === norm(p.title) && (!p.artist || !t.artist || norm(t.artist) === norm(p.artist)))
      const tid = found?.id ?? insertTrack.mutate({ title: p.title, artist: p.artist, albumId: null, durationSec: p.durationSec, genreIds: [], moods: [], favorite: false, position: base + i })
      if (found && !found.durationSec && p.durationSec) updateTrack.mutate({ id: found.id, patch: { durationSec: p.durationSec } })
      if (!ids.includes(tid)) ids.push(tid)
    })
    setIds(ids)
  }
  const mosaic = <Mosaic list={l} tracks={mine} albums={albums} className="mu-mosaic" />
  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Playlist: ${l.name}`}>
      <MusicHero
        bc={bc}
        back={back}
        kind={['Playlist', mine.length ? count(mine.length, 'música', 'músicas') : null, total].filter(Boolean).join(' · ')}
        title={l.name}
        sub={l.moods.length ? l.moods.join(' · ') : undefined}
        media={mosaic}
        buttons={
          <>
            <HeroPlay playRef={`link:${l.id}`} url={l.url} name={l.name} />
            <HeroEdit onClick={() => setEditing(true)} />
            <FavStar className="bk-fav" on={l.favorite} label={l.name} onChange={fav} />
          </>
        }
        peek={{
          media: mosaic,
          actions: (
            <>
              <PlayActions playRef={`link:${l.id}`} url={l.url} name={l.name} onEdit={() => setEditing(true)} />
              <FavButton on={l.favorite} name={l.name} onToggle={fav} />
            </>
          ),
          info: {
            facts: [
              { k: 'Músicas', v: mine.length ? String(mine.length) : null },
              { k: 'Duração', v: total || null },
              { k: 'Algumas', v: mine.slice(0, 3).map((m) => m.title).join(', ') || null },
            ],
            text: l.description || notes.value.text || null,
          },
        }}
      />
      <ItemTabs
        tabs={[
          { id: 'musicas', label: `Músicas · ${mine.length}` },
          { id: 'notas', label: 'Notas' },
          { id: 'ligacoes', label: 'Ligações' },
        ]}
        value={tab}
        onChange={setTab}
        label={`Partes de ${l.name}`}
      />
      <ItemBody
        main={
          tab === 'ligacoes' ? (
            <Panel title="Ligações">
              <LinksPanel me={{ type: 'playlist', id: l.id }} name="esta playlist" />
            </Panel>
          ) : tab === 'musicas' ? (
            <>
              {l.description && (
                <Panel title="Sobre">
                  <p className="item-prose">{l.description}</p>
                </Panel>
              )}
              <Panel title="Músicas">
                {mine.length ? (
                  <TrackTable tracks={mine} albums={albums} label="Músicas" showAlbum onOpen={(t) => open('musica', t.id)} onReorder={(o) => setIds(o.map((t) => t.id))} onRemove={(t) => setIds(l.trackIds.filter((x) => x !== t.id))} removeLabel="Tirar da playlist:" />
                ) : (
                  <p className="item-empty">Nenhuma música nesta playlist ainda. Escolha das suas músicas ou cole a lista.</p>
                )}
                <div className="mu-add">
                  <Button size="sm" variant="secondary" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
                    <ListPlus /> Pôr músicas
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setPasting(true)}>
                    <ClipboardPaste /> Colar a lista
                  </Button>
                  {mine.length > 1 && <span className="mu-hint">arraste para mudar a ordem</span>}
                </div>
                {picking && <TrackPicker chosen={l.trackIds} onToggle={(tid) => setIds(l.trackIds.includes(tid) ? l.trackIds.filter((x) => x !== tid) : [...l.trackIds, tid])} onClose={() => setPicking(false)} />}
              </Panel>
              <RemindedPanel items={reminded} />
            </>
          ) : (
            <TextNote label="Notas" initial={notes.value.text} onSave={(text) => notes.save({ text })} />
          )
        }
        side={
          <Panel title="Detalhes">
            <Props
              rows={[
                { k: 'Músicas', v: String(mine.length) },
                { k: 'Duração', v: total || null },
                { k: 'Clima', v: l.moods.join(', ') },
                { k: 'Link', v: http(l.url) ? hostLabel(l.url) : null },
                { k: 'Favorita', v: l.favorite ? 'sim' : null },
              ]}
            />
          </Panel>
        }
      />
      <PlaylistDialog playlist={l} open={editing} onOpenChange={setEditing} />
      <PasteTracksDialog open={pasting} onOpenChange={setPasting} where={`Playlist · ${l.name}`} onAdd={paste} />
    </ItemPage>
  )
}

/** As cápsulas da paginazinha de música, álbum e playlist: os gêneros (na cor de cada um) e os climas. */
function MusicCaps({ genres, moods }: { genres: { id: string; name: string; color?: string | null }[]; moods: string[] }) {
  if (!genres.length && !moods.length) return null
  return (
    <>
      {genres.slice(0, 2).map((g, i) => (
        <Capsule key={g.id} text={g.name} fallback={g.color} className={i === 0 ? 'ph-cap is-main' : 'ph-cap'} />
      ))}
      {moods.slice(0, 3).map((m) => (
        <Capsule key={m} text={m} className="ph-cap" />
      ))}
    </>
  )
}
