import { useState } from 'react'
import { Checkbox, ItemRow } from '@/design-system/components'
import { isBeautyRoutine, useRoutineForDay, useToggleRoutine } from '@/domain/day'
import { todayISO, formatHM } from '@/lib/format'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'

/** As atividades da rotina com o pilar Beleza que caem hoje (elas ficam só no bloco Beleza, não na Rotina geral). */
export function useBeautyToday() {
  const today = todayISO()
  const { items } = useRoutineForDay(today)
  const list = items.filter((i) => isBeautyRoutine(i.block))
  return { today, items: list, count: list.length }
}

export function BeautyToday({ data }: { data: ReturnType<typeof useBeautyToday> }) {
  const toggle = useToggleRoutine()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  if (!data.items.length) return null
  return (
    <div className="mb-2 flex flex-col gap-1.5" role="group" aria-label="Rotina de beleza de hoje">
      {data.items.map(({ block, log }) => (
        <ItemRow key={block.id} pillar="beleza" done={!!log?.done} className="is-tinted">
          <Checkbox checked={!!log?.done} onChange={(v) => toggle(block.id, data.today, log?.id ?? null, v)} label={`Concluir: ${block.title}`} />
          <span className="item-title min-w-0">
            <button type="button" className="item-open" onClick={() => setTarget({ kind: 'routine', id: block.id, date: data.today })}>
              {block.title}
            </button>
            {block.startTime && <span className="block text-xs font-normal text-muted">{formatHM(block.startTime)}</span>}
          </span>
        </ItemRow>
      ))}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </div>
  )
}
