import type { CSSProperties } from 'react'
import { Shirt } from 'lucide-react'
import type { LookElement, WardrobeItem, WardrobeLook } from '@/domain/entities'
import { optColor, roleOf, type Options, type Role } from '@/domain/wardrobe'
import { inkOn } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'

/** A foto de um elemento: a atual da peça; se a peça saiu do acervo, a que ficou guardada no look. */
export function ElementPhoto({ el, item, o, className }: { el: LookElement; item: WardrobeItem | undefined; o: Options; className?: string }) {
  const hex = item?.colors[0] ? optColor(o, item.colors[0]) : null
  const fallback = (
    <span className={cn('gr-el-empty', className)} style={hex ? ({ background: hex, color: inkOn(hex) } as CSSProperties) : undefined}>
      <Shirt aria-hidden />
      <small>{el.label}</small>
    </span>
  )
  const src = item?.photos[0] ?? el.photo
  if (!src) return fallback
  return <Photo src={src} alt={el.label ?? 'Peça'} className={cn('gr-el-img', className)} fallback={fallback} />
}

/** O look desenhado (miniatura ou grande): cada peça no lugar, tamanho e giro guardados. */
export function LookCanvas({ look, itemById, o, className, label }: { look: Pick<WardrobeLook, 'elements' | 'name'>; itemById: Map<string, WardrobeItem>; o: Options; className?: string; label?: string }) {
  return (
    <div className={cn('gr-canvas', className)} role="img" aria-label={label ?? `Look ${look.name}`}>
      {look.elements.length === 0 && <span className="gr-canvas-empty">sem peças</span>}
      {look.elements.map((el, i) => (
        <span key={el.id} className="gr-el" style={{ left: `${el.x}%`, top: `${el.y}%`, width: `${el.w}%`, height: `${el.h}%`, zIndex: i + 1, transform: el.rot ? `rotate(${el.rot}deg)` : undefined }}>
          <ElementPhoto el={el} item={el.itemId ? itemById.get(el.itemId) : undefined} o={o} />
        </span>
      ))}
    </div>
  )
}

/** Onde cada parte entra quando o look é montado pela combinação (dá para mexer depois no editor). */
const SLOTS: Record<Role, { x: number; y: number; w: number; h: number }> = {
  cima: { x: 22, y: 4, w: 46, h: 36 },
  inteira: { x: 20, y: 4, w: 50, h: 62 },
  baixo: { x: 24, y: 38, w: 42, h: 40 },
  camada: { x: 58, y: 6, w: 40, h: 40 },
  sapato: { x: 30, y: 78, w: 34, h: 20 },
  bolsa: { x: 66, y: 50, w: 30, h: 26 },
  acessorio: { x: 2, y: 8, w: 22, h: 20 },
  outro: { x: 2, y: 56, w: 22, h: 22 },
}
let seq = 0
export const elId = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`

/** Um elemento novo para a peça (posição pelo tipo dela; peças do mesmo tipo vão se deslocando). */
export function elementFor(item: WardrobeItem, o: Options, taken: LookElement[], title: string): LookElement {
  const s = SLOTS[roleOf(item, o)]
  const same = taken.filter((e) => Math.abs(e.x - s.x) < 6 && Math.abs(e.y - s.y) < 6).length
  return { id: elId(), itemId: item.id, photo: item.photos[0] ?? null, label: title, x: Math.min(100 - s.w, s.x + same * 5), y: Math.min(100 - s.h, s.y + same * 5), w: s.w, h: s.h, rot: 0 }
}
