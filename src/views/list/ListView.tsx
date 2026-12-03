import { ItemRow, PillarTag, StatusBadge } from '@/design-system/components'
import type { PillarKey } from '@/domain/pillars'
import type { DisplayStatus } from '@/domain/statuses'
import type { ViewRenderProps } from '../registry'
import { runView } from '../engine'

/** Visualização em lista: base mínima para validar o sistema. Será refinada com as páginas. */
export function ListView({ items, source, config, onOpenItem }: ViewRenderProps) {
  const groups = runView(items, config)
  const pillarField = source.fields.find((f) => f.kind === 'pillar')?.key
  const statusField = source.fields.find((f) => f.kind === 'status')?.key
  return (
    <div>
      {groups.map((g) => (
        <section key={g.key} className="mb-3">
          {g.key && <h3 className="mb-1 text-sm font-semibold text-ornament">{g.key}</h3>}
          {g.items.map((it, i) => (
            <ItemRow key={String(it.id ?? i)} pillar={pillarField ? (it[pillarField] as PillarKey | null) : null}>
              <button type="button" className="item-title cursor-pointer border-0 bg-transparent p-0 text-left text-ink" onClick={() => onOpenItem?.(it)}>
                {String(it[source.titleField] ?? '')}
              </button>
              {pillarField && it[pillarField] ? <PillarTag pillar={it[pillarField] as PillarKey} className="hidden tablet:inline-flex" /> : null}
              {statusField && it[statusField] ? <StatusBadge status={it[statusField] as DisplayStatus} /> : null}
            </ItemRow>
          ))}
        </section>
      ))}
    </div>
  )
}
