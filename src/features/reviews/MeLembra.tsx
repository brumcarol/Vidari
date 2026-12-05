import { useId, useState } from 'react'
import { X } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { ReviewLink, ReviewLinkKind } from '@/domain/entities'
import { newId } from '@/lib/id'

export const LINK_KINDS: { value: ReviewLinkKind; label: string; icon: string }[] = [
  { value: 'filme', label: 'Filme', icon: '▶' },
  { value: 'serie', label: 'Série', icon: '▶' },
  { value: 'livro', label: 'Livro', icon: '❧' },
  { value: 'musica', label: 'Música', icon: '♪' },
  { value: 'album', label: 'Álbum', icon: '♫' },
  { value: 'playlist', label: 'Playlist', icon: '♫' },
  { value: 'lugar', label: 'Lugar', icon: '⌖' },
  { value: 'hobby', label: 'Hobby', icon: '✿' },
  { value: 'outro', label: 'Outro', icon: '✦' },
]
const iconOf = (k: ReviewLinkKind) => LINK_KINDS.find((x) => x.value === k)?.icon ?? '✦'
const labelOf = (k: ReviewLinkKind) => LINK_KINDS.find((x) => x.value === k)?.label ?? 'Outro'
const http = (u: string) => /^https?:\/\//i.test(u)

/** Os itens do app que dá para ligar, por tipo. */
function useLinkables() {
  const titles = useCollection('titles').data ?? []
  const books = useCollection('books').data ?? []
  const places = useCollection('places').data ?? []
  const hobbies = useCollection('hobbies').data ?? []
  const music = useCollection('music_links').data ?? []
  const tracks = useCollection('music_tracks').data ?? []
  const albums = useCollection('music_albums').data ?? []
  return (k: ReviewLinkKind): { id: string; label: string; url?: string }[] => {
    if (k === 'filme' || k === 'serie') return titles.filter((t) => t.kind === k).map((t) => ({ id: t.id, label: t.title }))
    if (k === 'livro') return books.map((b) => ({ id: b.id, label: b.title }))
    if (k === 'lugar') return places.map((p) => ({ id: p.id, label: p.name }))
    if (k === 'hobby') return hobbies.map((h) => ({ id: h.id, label: h.name }))
    if (k === 'playlist') return music.map((m) => ({ id: m.id, label: m.name, url: m.url ?? undefined }))
    if (k === 'musica') return tracks.map((t) => ({ id: t.id, label: [t.title, t.artist].filter(Boolean).join(' · '), url: t.url ?? undefined }))
    if (k === 'album') return albums.map((a) => ({ id: a.id, label: [a.title, a.artist].filter(Boolean).join(' · '), url: a.url ?? undefined }))
    return []
  }
}

/** As ligações "me lembra" já feitas, como etiquetas: tocar abre o item (ou o link); o × tira. */
export function LinkChips({ links, onRemove }: { links: ReviewLink[]; onRemove?: (id: string) => void }) {
  const navigate = useNavigate()
  if (!links.length) return null
  const open = (l: ReviewLink) => {
    if (l.refId && (l.kind === 'filme' || l.kind === 'serie')) return void navigate({ to: l.kind === 'filme' ? '/assistir/filmes' : '/assistir/series', search: { t: l.refId } })
    if (l.refId && l.kind === 'livro') return void navigate({ to: '/biblioteca/livros', search: { b: l.refId } })
    if (l.refId && l.kind === 'hobby') return void navigate({ to: '/hobbies', search: { h: l.refId } })
    if (l.refId && l.kind === 'lugar') return void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id: l.refId } } as never)
    if (l.refId && l.kind === 'musica') return void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'musica', id: l.refId } } as never)
    if (l.refId && l.kind === 'album') return void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'album', id: l.refId } } as never)
    if (l.refId && l.kind === 'playlist') return void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'playlist', id: l.refId } } as never)
    if (l.url && http(l.url)) window.open(l.url, '_blank', 'noopener,noreferrer')
  }
  return (
    <ul className="tag-list" aria-label="Me lembra">
      {links.map((l) => {
        const clickable = !!l.refId || (!!l.url && http(l.url))
        return (
          <li key={l.id} className="link-chip">
            <em aria-hidden="true">{iconOf(l.kind)}</em>
            {clickable ? (
              <button type="button" className="tag-chip-text" onClick={() => open(l)} title={`Abrir ${labelOf(l.kind).toLowerCase()}`}>
                {l.label}
              </button>
            ) : (
              <span>{l.label}</span>
            )}
            {onRemove && (
              <button type="button" className="tag-chip-x" aria-label={`Tirar ${l.label}`} onClick={() => onRemove(l.id)}>
                <X aria-hidden="true" />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Escolher o que "me lembra": o tipo, o nome (com sugestões do que já está no app) e um link opcional. */
export function LinkPicker({ questionId, onAdd, onClose }: { questionId: string; onAdd: (l: ReviewLink) => void; onClose: () => void }) {
  const id = useId()
  const items = useLinkables()
  const [kind, setKind] = useState<ReviewLinkKind>('musica')
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const options = items(kind)
  const add = () => {
    const t = label.trim().slice(0, 200)
    if (!t) return setError('Escreva o nome.')
    const u = url.trim()
    if (u && !http(u)) return setError('O link precisa começar com http:// ou https://')
    const match = options.find((o) => o.label.toLowerCase() === t.toLowerCase())
    onAdd({ id: newId().slice(0, 12), kind, label: match?.label ?? t, refId: match?.id ?? null, url: u || match?.url || null, questionId })
    setLabel('')
    setUrl('')
    setError(null)
    onClose()
  }
  return (
    <div className="link-picker" role="group" aria-label="Ligar a algo que me lembra">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="O que é">
        {LINK_KINDS.map((k) => (
          <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} className="chip" onClick={() => setKind(k.value)}>
            {k.label}
          </button>
        ))}
      </div>
      <input
        className="input"
        aria-label="Nome do que me lembra"
        placeholder={options.length ? `Escolha ou escreva (${labelOf(kind).toLowerCase()})` : `Nome (${labelOf(kind).toLowerCase()})`}
        list={options.length ? `${id}-o` : undefined}
        value={label}
        maxLength={200}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add()
          }
        }}
      />
      {options.length > 0 && (
        <datalist id={`${id}-o`}>
          {options.map((o) => (
            <option key={o.id} value={o.label} />
          ))}
        </datalist>
      )}
      {!['filme', 'serie', 'livro', 'lugar', 'hobby'].includes(kind) && <input className="input" inputMode="url" aria-label="Link (opcional)" placeholder="Link do Spotify, YouTube… (opcional)" value={url} maxLength={2000} onChange={(e) => setUrl(e.target.value)} />}
      {error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button size="sm" onClick={add}>
          Ligar
        </Button>
      </div>
    </div>
  )
}
