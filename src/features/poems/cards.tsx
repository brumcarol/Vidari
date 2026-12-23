import { useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import type { Poem } from '@/domain/entities'
import { poemName } from '@/domain/poems'
import { useInsert } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { toneOf } from '../common/tones'
import { CoverArt, fontById, fullStyle, PoemThumb, useFont } from './look'

/** “hoje”, “ontem” ou a data (dd/mm). */
export function whenText(iso: string, now = new Date()) {
  const d = new Date(iso)
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(now) - day(d)) / 86_400_000)
  if (diff === 0) return `hoje, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
  if (diff === 1) return 'ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) })
}

export const poemHref = (id: string) => `/palavras/poemas/poema/${id}`

/** O poema numa folha, com os versos à mostra. */
export function PoemSheet({ poem, big, meta, selected, onSelect, lines = 7, as: Tag = 'li' }: { poem: Poem; big?: boolean; meta?: boolean; selected?: boolean; onSelect?: (on: boolean) => void; lines?: number; as?: 'li' | 'div' }) {
  const s = fullStyle(poem.style)
  useFont(s.font)
  return (
    <Tag className={cn('pm-leaf', big && 'is-big', selected && 'is-selected')} style={{ '--c': toneOf(poem.id) } as CSSProperties}>
      <Link to={poemHref(poem.id) as never} className="pm-leaf-link">
        <span className="pm-card-name">{poemName(poem)}</span>
        <span className="pm-leaf-text" style={{ fontFamily: fontById(s.font).stack, WebkitLineClamp: lines }}>
          {poem.body.replace(/\r\n?/g, '\n').trim() || 'Página em branco.'}
        </span>
        {meta && (
          <span className="pm-card-meta">
            {poem.status === 'rascunho' ? 'rascunho · ' : ''}
            {whenText(poem.editedAt)}
          </span>
        )}
      </Link>
      {poem.favorite && <Heart className="pm-card-fav" fill="currentColor" aria-label="Favorito" />}
      {onSelect && <input type="checkbox" className="pm-leaf-check" checked={!!selected} aria-label={`Selecionar ${poemName(poem)}`} onChange={(e) => onSelect(e.target.checked)} />}
    </Tag>
  )
}

/** O cartão do poema: a capa (ou o começo do texto num papel), o nome e quando foi editado. */
export function PoemCard({ poem, versions, selected, onSelect, extra }: { poem: Poem; versions?: number; selected?: boolean; onSelect?: (on: boolean) => void; extra?: React.ReactNode }) {
  return (
    <li className={cn('pm-card', selected && 'is-selected')}>
      <Link to={poemHref(poem.id) as never} className="pm-card-link">
        <span className="pm-card-art">{poem.cover ? <CoverArt cover={poem.cover} fallbackTitle={poem.title ?? ''} size="sm" /> : <PoemThumb body={poem.body} style={poem.style} />}</span>
        <span className="pm-card-name">{poemName(poem)}</span>
        <span className="pm-card-meta">
          {poem.status === 'rascunho' ? 'rascunho · ' : ''}
          {whenText(poem.editedAt)}
          {versions ? ` · ${versions} ${versions === 1 ? 'versão' : 'versões'}` : ''}
          {poem.archived ? ' · arquivado' : ''}
        </span>
      </Link>
      {poem.favorite && <Heart className="pm-card-fav" fill="currentColor" aria-label="Favorito" />}
      {onSelect && <input type="checkbox" className="pm-card-check" checked={!!selected} aria-label={`Selecionar ${poemName(poem)}`} onChange={(e) => onSelect(e.target.checked)} />}
      {extra}
    </li>
  )
}

/** Guardar um fragmento rápido: uma frase, um verso solto. Só o texto é preciso. */
export function QuickFragment({ autoFocus, onSaved }: { autoFocus?: boolean; onSaved?: () => void }) {
  const insert = useInsert('poem_fragments')
  const [text, setText] = useState('')
  const save = () => {
    const t = text.trim()
    if (!t) return
    insert.mutate({ text: t.slice(0, 5000), status: 'guardado', tags: [], favorite: false, poemId: null, position: Date.now() })
    setText('')
    toast({ message: 'Fragmento guardado.' })
    onSaved?.()
  }
  return (
    <form
      className="pm-quick"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <textarea
        className="pm-quick-input"
        aria-label="Novo fragmento"
        placeholder="Um verso, uma frase, uma imagem que apareceu…"
        rows={2}
        maxLength={5000}
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            save()
          }
        }}
      />
      <Button type="submit" size="sm" disabled={!text.trim()}>
        Guardar fragmento
      </Button>
    </form>
  )
}
