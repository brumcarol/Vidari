import { useState, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import type { StudyGroup, StudyTopic } from '@/domain/entities'
import { CONTINENT_SHAPES } from '@/domain/continent-shapes'
import { GalleryImg, isGalleryIcon } from '@/data/iconGallery'
import { GalleryPicker } from '../common/IconGallery'

/**
 * Ícones de Estudos (pedido de 21/12): cada tópico e subtópico pode ter um emoji; o país usa a bandeira;
 * o continente, o desenho do contorno dele. O emoji do tópico fica no `info.icon` (sem mudar o banco).
 */

/** O contorno do continente (o ícone 🌍 de sempre vira o desenho). */
export function ContinentShape({ k, color, className }: { k: string; color?: string | null; className?: string }) {
  const d = CONTINENT_SHAPES[k]
  if (!d) return null
  return (
    <svg viewBox="0 0 100 100" className={className ?? 'continent-shape'} aria-hidden style={{ color: color ?? 'currentColor' }}>
      <path d={d} fill="currentColor" />
    </svg>
  )
}

const continentKey = (g: StudyGroup) => (g.kind === 'continente' && g.builtinKey?.startsWith('paises:') && (!g.icon || g.icon === '🌍') ? g.builtinKey.slice(7) : null)

/** O ícone de um grupo (idioma: bandeira; continente: o desenho; categoria: o emoji). `undefined` = sem ícone (ou nome de ícone do desenho). */
export function groupGlyph(g: StudyGroup, className?: string): ReactNode {
  const k = continentKey(g)
  if (k && CONTINENT_SHAPES[k]) return <ContinentShape k={k} color={g.color} className={className} />
  const m = (g.meta.flag as string | undefined) ?? g.icon ?? ''
  if (isGalleryIcon(g.icon)) return <GalleryImg value={g.icon} className="es-glyph-img" />
  return m && !/^[a-z-]+$/.test(m) ? m : undefined
}

/** O ícone de um tópico: o emoji ou a imagem da galeria escolhidos; no país, a bandeira. */
export function topicGlyph(t: StudyTopic): ReactNode | undefined {
  const v = t.info.icon || (t.kind === 'pais' ? t.info.flag : undefined) || undefined
  return isGalleryIcon(v) ? <GalleryImg value={v} className="es-glyph-img" /> : v
}

/** Mostra um valor de ícone de Estudos (emoji ou imagem da galeria). */
export const glyphOf = (v: string | null | undefined): ReactNode => (isGalleryIcon(v) ? <GalleryImg value={v} className="es-glyph-img" /> : v || null)

const EMOJIS = [
  '📘', '📗', '📕', '📙', '📓', '📝', '✏️', '🖋️', '📚', '🔖', '🗂️', '📎',
  '💡', '🧠', '🔍', '🎯', '⭐', '✨', '❤️', '🌱', '🌸', '🌙', '☀️', '🔥',
  '🗣️', '💬', '🎧', '🎵', '🎨', '🎭', '🎬', '📷', '🖼️', '✍️', '📜', '🏛️',
  '🔬', '🧪', '🧬', '🔭', '🪐', '🌍', '🗺️', '🧭', '⛰️', '🌊', '🌿', '🍃',
  '🧘', '💪', '🍎', '🍳', '☕', '🍷', '💰', '📈', '🧮', '💻', '⚙️', '🏠',
  '🐾', '🦋', '🌷', '🕊️', '⚖️', '🙏', '♟️', '🧩', '🎲', '⏳', '🗓️', '✅',
  '🕯️', '🔮', '🌕', '🧿', '🪄', '🛁', '🌹', '💎', '🃏', '🫙', '🪶', '🐈‍⬛',
]

/** Escolher o emoji de um tópico: a grade, colar qualquer emoji e “Sem ícone”. */
export function IconPicker({ value, onPick, children, label }: { value?: string; onPick: (v: string | null) => void; children: ReactNode; label: string }) {
  const [open, setOpen] = useState(false)
  const [own, setOwn] = useState('')
  const [tab, setTab] = useState<'emoji' | 'img'>(isGalleryIcon(value) ? 'img' : 'emoji')
  const pick = (v: string | null) => {
    onPick(v)
    setOpen(false)
    setOwn('')
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="chip-menu es-icon-pop" align="start" sideOffset={8} collisionPadding={12} aria-label={label}>
          <div className="gal-tabs" role="group" aria-label="Tipo de ícone">
            <button type="button" className="chip chip-sm" aria-pressed={tab === 'emoji'} onClick={() => setTab('emoji')}>
              Emojis
            </button>
            <button type="button" className="chip chip-sm" aria-pressed={tab === 'img'} onClick={() => setTab('img')}>
              Minhas imagens
            </button>
          </div>
          {tab === 'img' && <GalleryPicker selected={value} onPick={(v) => pick(v)} />}
          {tab === 'emoji' && (
          <>
          <div className="es-icon-grid" role="listbox" aria-label="Emojis">
            {EMOJIS.map((e) => (
              <button key={e} type="button" role="option" aria-selected={value === e} className="es-icon-opt" aria-label={`Usar ${e}`} onClick={() => pick(e)}>
                {e}
              </button>
            ))}
          </div>
          <form
            className="es-icon-own"
            onSubmit={(ev) => {
              ev.preventDefault()
              const v = [...own.trim()].slice(0, 4).join('')
              if (v) pick(v)
            }}
          >
            <input value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Ou cole um emoji" aria-label="Outro emoji" maxLength={16} />
            <button type="submit" className="btn btn-secondary">
              Usar
            </button>
          </form>
          </>
          )}
          {value && (
            <button type="button" className="es-link es-icon-clear" onClick={() => pick(null)}>
              Sem ícone
            </button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
