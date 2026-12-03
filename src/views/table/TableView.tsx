import { PillarTag, StatusBadge } from '@/design-system/components'
import type { PillarKey } from '@/domain/pillars'
import type { DisplayStatus } from '@/domain/statuses'
import type { FieldDef, ViewRenderProps } from '../registry'
import { runView } from '../engine'

function Cell({ field, value }: { field: FieldDef; value: unknown }) {
  if (value == null || value === '') return <span className="text-muted">—</span>
  if (field.kind === 'pillar') return <PillarTag pillar={value as PillarKey} />
  if (field.kind === 'status') return <StatusBadge status={value as DisplayStatus} />
  if (field.kind === 'boolean') return <span>{value ? 'Sim' : 'Não'}</span>
  return <span>{String(value)}</span>
}

/** Visualização em tabela: base mínima para validar o sistema. */
export function TableView({ items, source, config }: ViewRenderProps) {
  const fields = config.visibleFields?.length ? source.fields.filter((f) => config.visibleFields!.includes(f.key)) : source.fields
  const rows = runView(items, config).flatMap((g) => g.items)
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {fields.map((f) => (
              <th key={f.key} className="border-b border-line px-2 py-2 text-left text-xs font-semibold text-muted">
                {f.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={String(r.id ?? i)}>
              {fields.map((f) => (
                <td key={f.key} className="border-b border-line px-2 py-2">
                  <Cell field={f} value={r[f.key]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
