import { useState } from 'react'
import { X } from 'lucide-react'
import { Button, PillGroup } from '@/design-system/components'
import type { ReviewLink, ReviewLinkKind } from '@/domain/entities'
import { newId } from '@/lib/id'
import { fold } from '@/lib/search'
import { useLinkables, useOpenRef, type Linkable } from '../links/useLinkables'
import { Photo } from '../explore/PhotoField'
import { usePeek } from '../item/peek'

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

/** As ligações "me lembra" já feitas, como etiquetas: tocar abre o item (ou o link); o × tira. */
export function LinkChips({ links, onRemove }: { links: ReviewLink[]; onRemove?: (id: string) => void }) {
  const peek = usePeek((s) => s.open)
  const openRef = useOpenRef()
  if (!links.length) return null
  // tocar abre a paginazinha da coisa; dentro dela, “Abrir página” leva para a página grande
  const open = (l: ReviewLink) => {
    if (l.refId && l.refType) return openRef({ type: l.refType, id: l.refId })
    if (l.refId && (l.kind === 'filme' || l.kind === 'serie')) return peek({ tipo: 'titulo', id: l.refId })
    if (l.refId && (l.kind === 'livro' || l.kind === 'hobby')) return peek({ tipo: l.kind, id: l.refId })
    if (l.refId && (l.kind === 'lugar' || l.kind === 'musica' || l.kind === 'album' || l.kind === 'playlist')) return peek({ tipo: l.kind, id: l.refId })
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

const KIND_OF: Partial<Record<string, ReviewLinkKind>> = { livro: 'livro', musica: 'musica', album: 'album', playlist: 'playlist', lugar: 'lugar', hobby: 'hobby' }
const kindOf = (o: Linkable): ReviewLinkKind => (o.type === 'titulo' ? (o.sub.startsWith('Série') ? 'serie' : 'filme') : (KIND_OF[o.type] ?? 'outro'))

/** Escolher o que "me lembra" entre tudo o que já está no app: buscar, tocar e pronto. O que não está entra só pelo nome, com um link se quiser. */
export function LinkPicker({ questionId, onAdd, onClose }: { questionId: string; onAdd: (l: ReviewLink) => void; onClose: () => void }) {
  const all = useLinkables().all
  const [kind, setKind] = useState<ReviewLinkKind | 'tudo'>('tudo')
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const t = label.trim()
  const words = fold(t).split(/\s+/).filter(Boolean)
  const found = all.filter((o) => (kind === 'tudo' || kindOf(o) === kind) && words.every((w) => fold(`${o.title} ${o.sub}`).includes(w)))
  const link = (o: Linkable) => {
    onAdd({ id: newId().slice(0, 12), kind: kindOf(o), label: o.title.slice(0, 200), refId: o.id, refType: o.type, url: o.url ?? null, questionId })
    onClose()
  }
  const add = () => {
    if (!t) return setError('Escreva o nome.')
    const u = url.trim()
    if (u && !http(u)) return setError('O link precisa começar com http:// ou https://')
    const same = found.find((o) => fold(o.title) === fold(t))
    if (same && !u) return link(same)
    onAdd({ id: newId().slice(0, 12), kind: kind === 'tudo' ? 'outro' : kind, label: t.slice(0, 200), refId: null, url: u || null, questionId })
    onClose()
  }
  return (
    <div className="link-picker" role="group" aria-label="Ligar a algo que me lembra">
      <input
        className="lp-find"
        aria-label="Nome do que me lembra"
        placeholder="Buscar no app: livro, música, lugar, poema…"
        value={label}
        maxLength={200}
        autoFocus
        onChange={(e) => (setLabel(e.target.value), setError(null))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (found[0] && t) link(found[0])
            else add()
          }
        }}
      />
      <PillGroup active={kind} className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="O que é">
        {[{ value: 'tudo' as const, label: 'Tudo' }, ...LINK_KINDS].map((k) => (
          <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} className="chip" onClick={() => setKind(k.value)}>
            {k.label}
          </button>
        ))}
      </PillGroup>
      {found.length > 0 ? (
        <ul className="lp-list" aria-label="O que já está no app">
          {found.slice(0, 40).map((o) => (
            <li key={`${o.type}:${o.id}`}>
              <button type="button" onClick={() => link(o)}>
                {o.image ? <Photo src={o.image} alt="" className="lp-img" /> : <i style={{ background: o.color }} aria-hidden>{iconOf(kindOf(o))}</i>}
                <span>
                  <b>{o.title}</b>
                  <small>{o.sub}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{t ? 'Nada com esse nome no app.' : 'Nada deste tipo no app ainda.'}</p>
      )}
      {t && (
        <div className="lp-free">
          <small>Não está no app? Ligue só pelo nome:</small>
          <input className="lp-find" inputMode="url" aria-label="Link (opcional)" placeholder="link (opcional)" value={url} maxLength={2000} onChange={(e) => setUrl(e.target.value)} />
          <Button size="sm" onClick={add}>
            Ligar
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <Button size="sm" variant="secondary" className="self-end" onClick={onClose}>
        Cancelar
      </Button>
    </div>
  )
}
