import { useState } from 'react'
import { Card, Checkbox, EmptyState, ItemRow, Segmented } from '@/design-system/components'
import { useRoutineForDay, useToggleRoutine } from '@/domain/day'
import { formatTime, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'

type Filter = 'todas' | 'espiritual'

/** Rotina de hoje: atividades da rotina diária, com conclusão direto no Dashboard. */
export function RoutineWidget() {
  const today = todayISO()
  const { items, isLoading } = useRoutineForDay(today)
  const toggle = useToggleRoutine()
  const [filter, setFilter] = useState<Filter>('todas')
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const now = formatTime(new Date())
  const list = filter === 'espiritual' ? items.filter((i) => i.block.spiritual) : items
  const currentIdx = list.findLastIndex((i) => !!i.block.startTime && i.block.startTime <= now && !i.log?.done)
  const done = list.filter((i) => i.log?.done).length

  return (
    <Card
      icon="sunrise"
      title={list.length ? `Rotina de hoje · ${done}/${list.length}` : 'Rotina de hoje'}
      action={{ label: 'Ver rotina', to: '/calendario', search: { visao: 'dia' } }}
      tools={
        <div className="filter-seg">
          <Segmented<Filter>
            label="Filtrar rotina"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'todas', label: 'Todas' },
              { value: 'espiritual', label: 'Espiritual' },
            ]}
          />
        </div>
      }
    >
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : list.length === 0 ? (
        <EmptyState ornament={filter === 'espiritual' ? 'moon' : 'laurel'} title={filter === 'espiritual' ? 'Nenhuma atividade espiritual na rotina de hoje' : 'Nenhuma atividade na rotina de hoje'} />
      ) : (
        list.map(({ block, log }, i) => (
          <ItemRow key={block.id} pillar={block.pillar} done={!!log?.done} className={cn('is-tinted', i === currentIdx && 'font-semibold')}>
            <Checkbox checked={!!log?.done} onChange={(v) => toggle(block.id, today, log?.id ?? null, v)} label={`Concluir: ${block.title}`} />
            <span className="item-meta w-11">{block.startTime ?? ''}</span>
            <span className="item-title">
              <button type="button" className="item-open" onClick={() => setTarget({ kind: 'routine', id: block.id, date: today })}>
                {block.title}
              </button>
            </span>
            {block.spiritual && filter === 'todas' && (
              <span className="item-meta" title="Rotina espiritual">
                ✦
              </span>
            )}
            {i === currentIdx && <span className="text-xs text-strong">agora</span>}
          </ItemRow>
        ))
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </Card>
  )
}
