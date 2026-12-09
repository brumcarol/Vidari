import { useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, Heart, Pause, Play, X } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import { Button, Dialog, TextArea } from '@/design-system/components'
import type { MusicAlbum, MusicLink, MusicTrack } from '@/domain/entities'
import { fmtDuration, parseTrackList, type PastedTrack } from '@/domain/tracklist'
import { genreHue } from '@/domain/genres'
import { cn } from '@/lib/cn'
import { Poster } from '../watch/parts'
import { embedUrl } from './embed'
import { moveItem } from './MusicDialogs'
import { useMusic, type PlayRef } from './store'

/** As músicas de um álbum, na ordem do encarte (a posição de cada uma). */
export const albumTracks = (tracks: MusicTrack[], albumId: string) => tracks.filter((t) => t.albumId === albumId).sort((a, b) => a.position - b.position)

/** As músicas de uma playlist, na ordem dela. */
export const playlistTracks = (tracks: MusicTrack[], l: MusicLink) => l.trackIds.map((id) => tracks.find((t) => t.id === id)).filter((t): t is MusicTrack => !!t)

/**
 * Nova ordem das músicas de um álbum sem mexer no lugar delas na aba Músicas:
 * as mesmas posições de antes, só que trocadas entre elas.
 */
export function reorderPositions(ordered: MusicTrack[]): { id: string; position: number }[] {
  const slots = ordered.map((t) => t.position).sort((a, b) => a - b)
  for (let i = 1; i < slots.length; i++) if (slots[i]! <= slots[i - 1]!) slots[i] = slots[i - 1]! + 1
  return ordered.map((t, i) => ({ id: t.id, position: slots[i]! })).filter((x, i) => ordered[i]!.position !== x.position)
}

/** A capa quadrada com o disco de vinil saindo dela (Discos e a página do álbum). */
export function DiscArt({ src, title, className, spin }: { src: string | null | undefined; title: string; className?: string; spin?: boolean }) {
  return (
    <span className={cn('disc-art', spin && 'is-spinning', className)} aria-hidden>
      <span className="disc-vinyl" style={{ '--h': genreHue(title) } as React.CSSProperties} />
      <span className="disc-cover">
        <Poster src={src} title={title} />
      </span>
    </span>
  )
}

/** A capa da playlist: a dela, se tiver; se não, um mosaico com as capas dos álbuns das músicas. */
export function Mosaic({ list, tracks, albums, className }: { list: MusicLink; tracks: MusicTrack[]; albums: MusicAlbum[]; className?: string }) {
  if (list.cover)
    return (
      <span className={cn('mosaic is-one', className)} aria-hidden>
        <Poster src={list.cover} title={list.name} />
      </span>
    )
  const covers = [...new Set(tracks.map((t) => albums.find((a) => a.id === t.albumId)).filter((a): a is MusicAlbum => !!a?.cover))].slice(0, 4)
  if (covers.length < 2)
    return (
      <span className={cn('mosaic is-one', className)} aria-hidden>
        <Poster src={covers[0]?.cover} title={list.name} />
      </span>
    )
  const four = [0, 1, 2, 3].map((i) => covers[i % covers.length]!)
  return (
    <span className={cn('mosaic', className)} aria-hidden>
      {four.map((a, i) => (
        <Poster key={i} src={a.cover} title={a.title} />
      ))}
    </span>
  )
}

/**
 * A lista de músicas da página do álbum e da playlist (prévia de 09/12): número, nome, ♥ favorita, duração,
 * tocar e “+ playlist”. Com `onReorder`, dá para arrastar ou usar ↑ ↓; com `onRemove`, tirar da lista.
 */
export function TrackTable({ tracks, albums, lists, label, showAlbum, current, onOpen, onReorder, onRemove, removeLabel }: { tracks: MusicTrack[]; albums: MusicAlbum[]; lists?: MusicLink[]; label: string; showAlbum?: boolean; current?: string; onOpen: (t: MusicTrack) => void; onReorder?: (ordered: MusicTrack[]) => void; onRemove?: (t: MusicTrack) => void; removeLabel?: string }) {
  const update = useUpdate('music_tracks')
  const updateList = useUpdate('music_links')
  const { playing, play } = useMusic()
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const move = (from: number, to: number) => onReorder?.(moveItem(tracks, from, to))
  return (
    <ol className="tl2" aria-label={label}>
      {tracks.map((t, i) => {
        const ref: PlayRef = `track:${t.id}`
        const on = playing === ref
        const canPlay = !!t.url && !!embedUrl(t.url)
        const album = albums.find((a) => a.id === t.albumId)
        const inLists = (lists ?? []).filter((l) => l.trackIds.includes(t.id))
        const others = (lists ?? []).filter((l) => !l.trackIds.includes(t.id))
        const sub = on ? 'tocando agora' : showAlbum ? [t.artist, album?.title].filter(Boolean).join(' · ') : inLists.length ? `em ${inLists.map((l) => `“${l.name}”`).join(', ')}` : ''
        return (
          <li
            key={t.id}
            className={cn('tl2-row', on && 'is-on', t.id === current && 'is-current', drag === i && 'is-dragging', over === i && drag !== null && drag !== i && 'is-over')}
            draggable={!!onReorder}
            onDragStart={(e) => {
              setDrag(i)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              if (drag === null) return
              e.preventDefault()
              setOver(i)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (drag !== null) move(drag, i)
              setDrag(null)
              setOver(null)
            }}
            onDragEnd={() => {
              setDrag(null)
              setOver(null)
            }}
          >
            {onReorder && <GripVertical className="tl2-grip" aria-hidden />}
            {canPlay ? (
              <button type="button" className="tl2-n tl2-play" aria-pressed={on} aria-label={on ? `Fechar ${t.title}` : `Tocar ${t.title}`} onClick={() => play(on ? null : ref)}>
                <span className="tl2-num">{i + 1}</span>
                {on ? <Pause aria-hidden /> : <Play aria-hidden />}
              </button>
            ) : (
              <span className="tl2-n">{i + 1}</span>
            )}
            <button type="button" className="tl2-t" onClick={() => onOpen(t)} aria-current={t.id === current || undefined}>
              <b>{t.title}</b>
              {sub && <small>{sub}</small>}
            </button>
            <button type="button" className={cn('tl2-fav', t.favorite && 'is-on')} aria-pressed={t.favorite} aria-label={t.favorite ? `Tirar ${t.title} das favoritas` : `Favoritar ${t.title}`} onClick={() => update.mutate({ id: t.id, patch: { favorite: !t.favorite } })}>
              <Heart aria-hidden fill={t.favorite ? 'currentColor' : 'none'} />
            </button>
            <span className="tl2-d">{fmtDuration(t.durationSec)}</span>
            {lists && (
              <select
                className="tl2-pl"
                aria-label={`Pôr ${t.title} numa playlist`}
                value=""
                disabled={!others.length}
                onChange={(e) => {
                  const l = others.find((x) => x.id === e.target.value)
                  if (l) updateList.mutate({ id: l.id, patch: { trackIds: [...l.trackIds, t.id] } })
                }}
              >
                <option value="">+ playlist</option>
                {others.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            )}
            {(onReorder || onRemove) && (
              <span className="tl2-tools">
                {onReorder && (
                  <>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${t.title}`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${t.title}`} disabled={i === tracks.length - 1} onClick={() => move(i, i + 1)}>
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                {onRemove && (
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`${removeLabel ?? 'Tirar'} ${t.title}`} onClick={() => onRemove(t)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** “Colar a lista de músicas”: uma por linha, com a duração se quiser. Mostra antes o que vai entrar. */
export function PasteTracksDialog({ open, onOpenChange, artist, where, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; artist?: string | null; where: string; onAdd: (xs: PastedTrack[]) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Colar a lista de músicas" eyebrow={where}>
      {open && <PasteForm artist={artist} onAdd={onAdd} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function PasteForm({ artist, onAdd, onDone }: { artist?: string | null; onAdd: (xs: PastedTrack[]) => void; onDone: () => void }) {
  const [text, setText] = useState('')
  const parsed = parseTrackList(text, artist)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!parsed.length) return
        onAdd(parsed)
        onDone()
      }}
    >
      <TextArea
        label="A lista, uma música por linha"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={30000}
        rows={8}
        autoFocus
        placeholder={'1. Nome da música 3:58\n2. Outra música - Artista 4:12'}
        hint="Pode colar do Spotify, de um site ou do encarte. O número na frente e a duração no fim são opcionais."
      />
      {parsed.length > 0 && (
        <section className="flex flex-col gap-1.5" aria-label="O que vai entrar">
          <span className="field-label">
            Vão entrar {parsed.length} {parsed.length === 1 ? 'música' : 'músicas'}
          </span>
          <ol className="paste-preview">
            {parsed.map((p, i) => (
              <li key={i}>
                <span>{p.title}</span>
                {p.artist && p.artist !== artist && <small>{p.artist}</small>}
                <small>{fmtDuration(p.durationSec)}</small>
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!parsed.length}>
          {parsed.length ? `Pôr ${parsed.length} ${parsed.length === 1 ? 'música' : 'músicas'}` : 'Pôr as músicas'}
        </Button>
      </div>
    </form>
  )
}
