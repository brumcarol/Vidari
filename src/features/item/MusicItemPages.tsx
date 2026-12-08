import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ExternalLink, Link2, ListMusic, ListPlus, NotebookPen, Pause, Pencil, Play, Plus, Star } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { MusicAlbum, MusicLink, MusicTrack, ReviewLink } from '@/domain/entities'
import { FEELINGS } from '@/domain/review-questions'
import { fmtRating } from '@/domain/watch'
import { genreHue } from '@/domain/genres'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { embedUrl } from '../music/embed'
import { AlbumDialog, PlaylistDialog, TrackDialog, TrackPicker, useGenreNames } from '../music/MusicDialogs'
import { useMusic, type PlayRef } from '../music/store'
import { useAlbums, useMusicLinks, useTracks } from '../music/useMusicData'
import { LinkChips, LinkPicker } from '../reviews/MeLembra'
import { Poster, StarInput, Stars } from '../watch/parts'
import { Empty, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, useGoBack } from './ItemShell'
import { TextNote } from './GoalPage'
import { LinksPanel } from '../links/LinksPanel'
import { useOpenItem } from './useOpenItem'

const http = (u: string | null | undefined): u is string => !!u && /^https?:\/\//i.test(u)
const hostLabel = (u: string) => (/spotify/i.test(u) ? 'Spotify' : /youtu/i.test(u) ? 'YouTube' : /deezer/i.test(u) ? 'Deezer' : /apple/i.test(u) ? 'Apple Music' : 'Abrir link')
const hueColor = (title: string) => `oklch(0.58 0.12 ${genreHue(title)})`
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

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

/** Tocar aqui dentro (quando o link é do Spotify ou YouTube) e abrir o link lá fora. */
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

function FavButton({ on, name, onToggle }: { on: boolean; name: string; onToggle: () => void }) {
  return (
    <button type="button" className="icon-btn" aria-pressed={on} aria-label={on ? `Tirar ${name} dos favoritos` : `Favoritar ${name}`} onClick={onToggle}>
      <Star className={cn('h-4 w-4', on && 'fill-current text-brand')} />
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

function TrackRows({ tracks, albums }: { tracks: MusicTrack[]; albums: MusicAlbum[] }) {
  const open = useOpenItem()
  const { playing, play } = useMusic()
  const update = useUpdate('music_tracks')
  if (!tracks.length) return <Empty>Nenhuma música aqui ainda. Toque em Editar para pôr.</Empty>
  return (
    <ol className="item-tracks" aria-label="Músicas">
      {tracks.map((t, i) => {
        const ref: PlayRef = `track:${t.id}`
        const on = playing === ref
        const album = albums.find((a) => a.id === t.albumId)
        return (
          <li key={t.id}>
            {t.url && embedUrl(t.url) ? (
              <button type="button" className="icon-btn icon-btn-sm" aria-pressed={on} aria-label={on ? `Fechar ${t.title}` : `Tocar ${t.title}`} onClick={() => play(on ? null : ref)}>
                {on ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
            ) : (
              <span className="n">{i + 1}</span>
            )}
            <button type="button" className="t" onClick={() => open('musica', t.id)}>
              {t.title}
              {(t.artist || album) && <small> · {[t.artist, album?.title].filter(Boolean).join(' · ')}</small>}
            </button>
            <FavButton on={t.favorite} name={t.title} onToggle={() => update.mutate({ id: t.id, patch: { favorite: !t.favorite } })} />
          </li>
        )
      })}
    </ol>
  )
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

type TrackTab = 'resumo' | 'notas' | 'ligacoes'
export function TrackPage({ id }: { id: string }) {
  const q = useCollection('music_tracks')
  const tracks = useTracks()
  const albums = useAlbums()
  const lists = useMusicLinks()
  const genreNames = useGenreNames()
  const update = useUpdate('music_tracks')
  const open = useOpenItem()
  const back = useBackToMusic('musicas')
  const reminded = useRemindedBy('musica', id)
  const [tab, setTab] = useState<TrackTab>('resumo')
  const [editing, setEditing] = useState(false)
  const t = tracks.find((x) => x.id === id)
  if (!t) return <NotFound kind="Música" loading={q.isLoading} back={back} />
  const album = albums.find((a) => a.id === t.albumId) ?? null
  const inLists = lists.filter((l) => l.trackIds.includes(t.id))
  const genres = genreNames(t.genreIds)
  return (
    <ItemPage color={hueColor(album?.title ?? t.title)} label={`Música: ${t.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={['Música', album?.year].filter(Boolean).join(' · ')}
        title={t.title}
        subtitle={
          <>
            {t.artist ? `de ${t.artist}` : 'sem artista'}
            {t.rating ? (
              <>
                {' '}
                <Stars value={t.rating} />
              </>
            ) : null}
          </>
        }
        media={
          <span className="item-cover">
            {album?.cover ? <Poster src={album.cover} title={album.title} /> : <span aria-hidden>♪</span>}
          </span>
        }
        facts={[...(album ? [{ k: 'Álbum', v: album.title }] : []), ...(inLists.length ? [{ k: 'Playlists', v: String(inLists.length) }] : [])]}
        peekInfo={{
          caps: <MusicCaps genres={genres} moods={t.moods} />,
          facts: [
            { k: 'Álbum', v: album?.title },
            { k: 'Ano', v: album?.year ? String(album.year) : null },
            { k: 'Playlists', v: inLists.length ? inLists.map((l) => l.name).slice(0, 3).join(', ') : null },
          ],
          text: t.notes,
        }}
        actions={
          <>
            <PlayActions playRef={`track:${t.id}`} url={t.url} name={t.title} onEdit={() => setEditing(true)} />
            <FavButton on={t.favorite} name={t.title} onToggle={() => update.mutate({ id: t.id, patch: { favorite: !t.favorite } })} />
          </>
        }
      />
      <ItemTabs
        tabs={[
          { id: 'resumo', label: 'Resumo' },
          { id: 'notas', label: 'Letra ou nota' },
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
          ) : tab === 'resumo' ? (
            <>
              {t.notes ? (
                <Panel title="Letra ou nota">
                  <p className="item-lyrics">{t.notes}</p>
                </Panel>
              ) : (
                <Empty>Sem letra nem nota ainda. Escreva na aba “Letra ou nota”.</Empty>
              )}
              {inLists.length > 0 && (
                <Panel title="Nas playlists">
                  <PlaylistCards lists={inLists} label={(l) => `playlist · ${count(l.trackIds.length, 'música', 'músicas')}`} />
                </Panel>
              )}
              <RemindedPanel items={reminded} />
            </>
          ) : (
            <TextNote label="Letra ou nota" initial={t.notes ?? ''} onSave={(v) => update.mutate({ id: t.id, patch: { notes: v || null } })} />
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
export type AlbumReview = { phrase: string; favorite: string; felt: string; moment: string; feelings: string[]; links: ReviewLink[] }
const EMPTY_REVIEW: AlbumReview = { phrase: '', favorite: '', felt: '', moment: '', feelings: [], links: [] }
const QUESTIONS: { key: 'phrase' | 'favorite' | 'felt' | 'moment'; label: string }[] = [
  { key: 'phrase', label: 'Em uma frase: o que achou do álbum?' },
  { key: 'favorite', label: 'Qual a faixa favorita, e por quê?' },
  { key: 'felt', label: 'Como ele te fez sentir?' },
  { key: 'moment', label: 'Combina com que momento da vida?' },
]

export function AlbumPage({ id, tab: initialTab }: { id: string; tab?: string }) {
  const q = useCollection('music_albums')
  const albums = useAlbums()
  const tracks = useTracks()
  const lists = useMusicLinks()
  const genreNames = useGenreNames()
  const update = useUpdate('music_albums')
  const back = useBackToMusic('albuns')
  const reminded = useRemindedBy('album', id)
  const [tab, setTab] = useState<AlbumTab>(initialTab === 'avaliacao' ? 'avaliacao' : 'musicas')
  const [editing, setEditing] = useState(false)
  const [addingTrack, setAddingTrack] = useState(false)
  const [picking, setPicking] = useState(false)
  const updateTrack = useUpdate('music_tracks')
  const a = albums.find((x) => x.id === id)
  if (!a) return <NotFound kind="Álbum" loading={q.isLoading} back={back} />
  const mine = tracks.filter((t) => t.albumId === a.id)
  const inLists = lists.filter((l) => l.trackIds.some((tid) => mine.some((t) => t.id === tid)))
  const genres = genreNames(a.genreIds)
  return (
    <ItemPage color={hueColor(a.title)} label={`Álbum: ${a.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={['Álbum', a.year, mine.length ? count(mine.length, 'música', 'músicas') : null].filter(Boolean).join(' · ')}
        title={a.title}
        subtitle={
          <>
            {a.artist ? `de ${a.artist}` : 'sem artista'}
            {a.rating ? (
              <>
                {' '}
                <Stars value={a.rating} />
              </>
            ) : null}
          </>
        }
        media={<Poster src={a.cover} title={a.title} className="is-square" />}
        peekInfo={{
          caps: <MusicCaps genres={genres} moods={a.moods} />,
          facts: [
            { k: 'Músicas', v: mine.length ? String(mine.length) : null },
            { k: 'Ano', v: a.year ? String(a.year) : null },
            { k: 'Algumas', v: mine.slice(0, 3).map((m) => m.title).join(', ') || null },
          ],
          text: a.notes,
        }}
        actions={
          <>
            <PlayActions playRef={`album:${a.id}`} url={a.url} name={a.title} onEdit={() => setEditing(true)} />
            <Button size="sm" variant="secondary" onClick={() => setTab('avaliacao')}>
              <NotebookPen /> {a.rating ? 'Ver a avaliação' : 'Avaliar'}
            </Button>
            <FavButton on={a.favorite} name={a.title} onToggle={() => update.mutate({ id: a.id, patch: { favorite: !a.favorite } })} />
          </>
        }
      />
      <ItemTabs
        tabs={[
          { id: 'musicas', label: 'Músicas' },
          { id: 'avaliacao', label: 'Avaliação' },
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
                  <TrackRows tracks={mine} albums={albums} />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => setAddingTrack(true)}>
                      <Plus /> Nova música
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
                      <ListPlus /> Escolher das minhas músicas
                    </Button>
                  </div>
                  {picking && (
                    <div className="mt-2">
                      <TrackPicker chosen={mine.map((t) => t.id)} onToggle={(tid) => updateTrack.mutate({ id: tid, patch: { albumId: mine.some((t) => t.id === tid) ? null : a.id } })} onClose={() => setPicking(false)} />
                    </div>
                  )}
                </Panel>
                <RemindedPanel items={reminded} />
              </>
            )}
            {tab === 'avaliacao' && <AlbumReviewPanel album={a} />}
            {tab === 'notas' && <TextNote label="Notas" initial={a.notes ?? ''} onSave={(v) => update.mutate({ id: a.id, patch: { notes: v || null } })} />}
          </>
        }
        side={
          <>
            <Panel title="Detalhes">
              <Props
                rows={[
                  { k: 'Artista', v: a.artist },
                  { k: 'Ano', v: a.year ? String(a.year) : null },
                  { k: 'Gênero', v: genres.map((g) => g.name).join(', ') },
                  { k: 'Clima', v: a.moods.join(', ') },
                  { k: 'Nota', v: a.rating ? fmtRating(a.rating) : null },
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
    </ItemPage>
  )
}

/** A avaliação do álbum fica só aqui dentro (aprovado na prévia): nota, frase, perguntas, sentimentos e “me lembra”. */
function AlbumReviewPanel({ album }: { album: MusicAlbum }) {
  const update = useUpdate('music_albums')
  const pref = usePreference<AlbumReview>(`avaliacao:album:${album.id}`, EMPTY_REVIEW)
  const r = { ...EMPTY_REVIEW, ...pref.value }
  const [picking, setPicking] = useState(false)
  const save = (patch: Partial<AlbumReview>) => pref.save(patch)
  const toggleFeeling = (f: string) => save({ feelings: r.feelings.includes(f) ? r.feelings.filter((x) => x !== f) : [...r.feelings, f] })
  return (
    <>
      <Panel title="Nota">
        <StarInput value={album.rating} onChange={(v) => update.mutate({ id: album.id, patch: { rating: v } })} label="Nota do álbum" />
      </Panel>
      {/* sempre no lugar (mesmo vazia), para a página não pular quando a frase é salva */}
      <blockquote className={cn('item-quote', !r.phrase && 'is-empty')}>{r.phrase ? `“${r.phrase}”` : 'A sua frase sobre o álbum aparece aqui.'}</blockquote>
      <Panel title="Perguntas">
        <div className="flex flex-col gap-4">
          {QUESTIONS.map((qq) => (
            <ReviewAnswer key={qq.key} label={qq.label} initial={r[qq.key]} onSave={(v) => save({ [qq.key]: v })} />
          ))}
        </div>
      </Panel>
      <Panel title="Como se sentiu">
        <div className="item-chips" role="group" aria-label="Sentimentos">
          {FEELINGS.map((f) => (
            <button key={f} type="button" className="chip" aria-pressed={r.feelings.includes(f)} onClick={() => toggleFeeling(f)}>
              {f}
            </button>
          ))}
        </div>
      </Panel>
      <Panel title="Me lembra">
        <LinkChips links={r.links} onRemove={(lid) => save({ links: r.links.filter((l) => l.id !== lid) })} />
        {picking ? (
          <LinkPicker questionId="album" onAdd={(l) => (save({ links: [...r.links, l] }), setPicking(false))} onClose={() => setPicking(false)} />
        ) : (
          <Button size="sm" variant="ghost" className="self-start" onClick={() => setPicking(true)}>
            <Link2 /> Ligar algo que ele lembra
          </Button>
        )}
      </Panel>
    </>
  )
}

function ReviewAnswer({ label, initial, onSave }: { label: string; initial: string; onSave: (v: string) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <label className="item-qa">
      <span>{label}</span>
      <textarea className="item-notes is-short" placeholder="escreva aqui… (salva sozinho)" value={text ?? initial} onChange={(e) => setText(e.target.value)} onBlur={() => text !== null && onSave(text.trim())} />
    </label>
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
  const back = useBackToMusic('playlists')
  const reminded = useRemindedBy('playlist', id)
  const notes = usePreference<{ text: string }>(`notas:playlist:${id}`, { text: '' })
  const [tab, setTab] = useState<ListTab>('musicas')
  const [editing, setEditing] = useState(false)
  const l = lists.find((x) => x.id === id)
  if (!l) return <NotFound kind="Playlist" loading={q.isLoading} back={back} />
  const mine = l.trackIds.map((tid) => tracks.find((t) => t.id === tid)).filter((t): t is MusicTrack => !!t)
  return (
    <ItemPage color={hueColor(l.name)} label={`Playlist: ${l.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={['Playlist', mine.length ? count(mine.length, 'música', 'músicas') : null].filter(Boolean).join(' · ')}
        title={l.name}
        subtitle={l.moods.length ? l.moods.join(' · ') : undefined}
        media={<Poster src={l.cover} title={l.name} className="is-square" />}
        peekInfo={{
          facts: [
            { k: 'Músicas', v: mine.length ? String(mine.length) : null },
            { k: 'Algumas', v: mine.slice(0, 3).map((m) => m.title).join(', ') || null },
          ],
          text: notes.value.text || null,
        }}
        actions={
          <>
            <PlayActions playRef={`link:${l.id}`} url={l.url} name={l.name} onEdit={() => setEditing(true)} />
            <FavButton on={l.favorite} name={l.name} onToggle={() => update.mutate({ id: l.id, patch: { favorite: !l.favorite } })} />
          </>
        }
      />
      <ItemTabs
        tabs={[
          { id: 'musicas', label: 'Músicas' },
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
                <TrackRows tracks={mine} albums={albums} />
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
                { k: 'Clima', v: l.moods.join(', ') },
                { k: 'Link', v: http(l.url) ? hostLabel(l.url) : null },
                { k: 'Favorita', v: l.favorite ? 'sim' : null },
              ]}
            />
          </Panel>
        }
      />
      <PlaylistDialog playlist={l} open={editing} onOpenChange={setEditing} />
    </ItemPage>
  )
}

/** As cápsulas da paginazinha de música, álbum e playlist: os gêneros (na cor de cada um) e os climas. */
function MusicCaps({ genres, moods }: { genres: { id: string; name: string; color?: string | null }[]; moods: string[] }) {
  if (!genres.length && !moods.length) return null
  return (
    <>
      {genres.slice(0, 2).map((g, i) => (
        <span key={g.id} className={i === 0 ? 'ph-cap is-main' : 'ph-cap'} style={g.color ? ({ '--chip-bg': g.color } as React.CSSProperties) : undefined}>
          {g.name}
        </span>
      ))}
      {moods.slice(0, 3).map((m) => (
        <span key={m} className="ph-cap">
          {m}
        </span>
      ))}
    </>
  )
}
