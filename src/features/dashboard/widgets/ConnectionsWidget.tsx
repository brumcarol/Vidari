import { useMemo, type CSSProperties } from 'react'
import { Card, EmptyState } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { addDaysISO, todayISO } from '@/lib/format'
import { useLinkables, useOpenRef } from '@/features/links/useLinkables'

const EMPTY: never[] = []

/**
 * Bloco "Conexões" (16/12, M11): o que ela ligou nos últimos 14 dias, com os dois lados. Tocar abre a coisa.
 * Começa desligado (ela põe em Personalizar), como a Caixa de entrada.
 */
export function ConnectionsWidget() {
  const links = useCollection('entity_links').data ?? EMPTY
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const from = addDaysISO(todayISO(), -13)
  const rows = useMemo(
    () =>
      links
        .filter((l) => !l.deletedAt && l.createdAt.slice(0, 10) >= from)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((l) => ({ l, a: find({ type: l.fromType, id: l.fromId }), b: find({ type: l.toType, id: l.toId }) }))
        .filter((x) => x.a && x.b)
        .slice(0, 8),
    [links, find, from],
  )
  return (
    <Card icon="orbit" title="Conexões">
      {rows.length === 0 ? (
        <EmptyState ornament="lattice" title="Nada ligado nos últimos 14 dias">
          Use “+ Ligar” em qualquer coisa: um filme, um poema, uma peça, um registro do Diário…
        </EmptyState>
      ) : (
        <ul className="conn-list" aria-label="Ligações recentes">
          {rows.map(({ l, a, b }) => (
            <li key={l.id} className="conn-row">
              <button type="button" className="conn-side" style={{ '--c': a!.color } as CSSProperties} onClick={() => openRef({ type: l.fromType, id: l.fromId })}>
                <b>{a!.title}</b>
                <small>{a!.sub.split(' · ')[0]}</small>
              </button>
              <span className="conn-rel" aria-label={`ligado por: ${l.relation}`}>
                ↔<small>{l.relation}</small>
              </span>
              <button type="button" className="conn-side" style={{ '--c': b!.color } as CSSProperties} onClick={() => openRef({ type: l.toType, id: l.toId })}>
                <b>{b!.title}</b>
                <small>{b!.sub.split(' · ')[0]}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
