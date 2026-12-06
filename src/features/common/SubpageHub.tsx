import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { childrenOf, type PageDef } from '@/config/navigation'
import { Icon } from '@/design-system/icons/Icon'
import { chosenPageColor, iconOf, useGlobalTokens } from '@/design-system/theme/decor'
import { PageDecorDialog } from '../settings/DecorPanels'
import { usePageOrder } from './pageOrder'

/** Cores dos cartões quando a página ainda não tem uma escolhida: cor principal, azul, sálvia, marrom. */
export const HUB_DEFAULT_COLORS = ['var(--v-brand)', '#3f6fa8', '#3c8a5c', '#7a5338'] as const

/**
 * Os atalhos para as subpáginas: um cartão colorido para cada uma, com o símbolo, o nome e os números.
 * Padrão de toda página que tem subpáginas. A cor e o símbolo são os da subpágina (o lápis troca).
 */
export function SubpageHub({ parent, info, label }: { parent: string; info?: Record<string, ReactNode>; label: string }) {
  const tokens = useGlobalTokens()
  const [editing, setEditing] = useState<PageDef | null>(null)
  const order = usePageOrder()
  const pages = order.sorted(parent, childrenOf(parent))
  if (!pages.length) return null
  return (
    <nav className={pages.length === 1 ? 'sub-hub is-single' : 'sub-hub'} aria-label={label}>
      {pages.map((p, i) => (
        <div key={p.key} className="sub-hub-card" style={{ '--c': chosenPageColor(p, tokens) ?? HUB_DEFAULT_COLORS[i % HUB_DEFAULT_COLORS.length] } as CSSProperties}>
          <Link to={p.path} className="sub-hub-link">
            <span className="sub-hub-icon" aria-hidden>
              <Icon name={iconOf(p, tokens)} />
            </span>
            <b>{p.label}</b>
            {info?.[p.key] != null && <span className="sub-hub-info">{info[p.key]}</span>}
          </Link>
          <button type="button" className="sub-hub-edit" aria-label={`Trocar a cor e o símbolo de ${p.label}`} title="Trocar a cor e o símbolo" onClick={() => setEditing(p)}>
            <Pencil />
          </button>
        </div>
      ))}
      <PageDecorDialog
        page={editing}
        onClose={() => setEditing(null)}
        move={
          editing && pages.length > 1
            ? { first: pages[0]?.key === editing.key, last: pages.at(-1)?.key === editing.key, go: (d) => order.move(parent, pages, editing.key, d) }
            : undefined
        }
      />
    </nav>
  )
}
