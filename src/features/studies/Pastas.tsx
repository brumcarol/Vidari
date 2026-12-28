import type { CSSProperties, ReactNode } from 'react'
import { Pencil } from 'lucide-react'

export type Pasta = { key: string; label: string; color: string; mark?: ReactNode; /** embaixo do nome */ info: string; /** as páginas que aparecem saindo da pasta */ papers: string[]; onOpen: () => void; onEdit?: () => void }

/** As divisórias como pastas coloridas (28/12): a cor e o símbolo de cada uma, com as últimas páginas aparecendo. */
export function Pastas({ items, label }: { items: Pasta[]; label: string }) {
  return (
    <ul className="pastas" aria-label={label}>
      {items.map((p) => (
        <li key={p.key}>
          <button type="button" className="pasta" style={{ '--c': p.color } as CSSProperties} onClick={p.onOpen} aria-label={`${p.label}, ${p.info}`}>
            <span className="pasta-in" aria-hidden>
              {(p.papers.length ? p.papers.slice(0, 2) : ['']).map((x, i) => (
                <i key={i} style={{ '--i': i } as CSSProperties}>
                  {x}
                </i>
              ))}
            </span>
            <span className="pasta-fr">
              {p.mark && (
                <span className="pasta-mk" aria-hidden>
                  {p.mark}
                </span>
              )}
              <b>{p.label}</b>
              <small>{p.info}</small>
            </span>
          </button>
          {p.onEdit && (
            <button type="button" className="cdz-ed" aria-label={`Personalizar ${p.label}`} title="Personalizar" onClick={p.onEdit}>
              <Pencil aria-hidden />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
