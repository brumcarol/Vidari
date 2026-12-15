import type { CSSProperties } from 'react'
import type { Ref } from '@/domain/links'
import type { Linkable } from './useLinkables'

const short = (t: string, n = 22) => (t.length > n ? `${t.slice(0, n - 1)}…` : t)

/**
 * Mapa das ligações (16/12, M12): a coisa no meio e as ligadas em volta, cada uma na cor do tipo dela.
 * Tocar numa abre. Até 16 em volta (as outras ficam na lista). Leitura por teclado: cada bolinha é um botão com o nome.
 */
export function LinkWeb({ me, items, onOpen }: { me: Linkable | null; items: { ref: Ref; o: Linkable; relation: string }[]; onOpen: (r: Ref) => void }) {
  const shown = items.slice(0, 16)
  const W = 560
  const H = 360
  const cx = W / 2
  const cy = H / 2
  const rx = W / 2 - 90
  const ry = H / 2 - 46
  const pos = shown.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / shown.length
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }
  })
  return (
    <div className="link-web" role="group" aria-label="Mapa das ligações">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {pos.map((p, i) => (
          <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={shown[i]!.o.color} strokeOpacity={0.45} strokeWidth={2} />
        ))}
      </svg>
      <span className="link-web-node is-me" style={{ left: `${(cx / W) * 100}%`, top: `${(cy / H) * 100}%`, '--c': me?.color ?? 'var(--v-brand)' } as CSSProperties}>
        <b>{short(me?.title ?? 'Esta coisa', 26)}</b>
      </span>
      {shown.map((it, i) => (
        <button
          key={`${it.ref.type}:${it.ref.id}`}
          type="button"
          className="link-web-node"
          style={{ left: `${(pos[i]!.x / W) * 100}%`, top: `${(pos[i]!.y / H) * 100}%`, '--c': it.o.color } as CSSProperties}
          title={`${it.o.title} · ${it.o.sub} · ${it.relation}`}
          onClick={() => onOpen(it.ref)}
        >
          <b>{short(it.o.title)}</b>
          <small>{it.o.sub.split(' · ')[0]}</small>
        </button>
      ))}
      {items.length > shown.length && <p className="link-web-more">+ {items.length - shown.length} na lista</p>}
    </div>
  )
}
