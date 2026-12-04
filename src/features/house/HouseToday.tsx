import { useState } from 'react'
import type { HouseTask } from '@/domain/entities'
import { houseItemsOn, houseLate, lateLabel, roomLabel } from '@/domain/house'
import { todayISO } from '@/lib/format'
import { HouseTaskDialog } from './HouseTaskDialog'
import { HouseCheckItem, roomColor } from './HouseItem'
import { useHouse } from './useHouse'

/** A Rotina da casa de hoje (com as atrasadas), para o bloco Casa do Dashboard. */
export function useHouseToday() {
  const house = useHouse()
  const today = todayISO()
  const items = houseItemsOn(house.tasks, house.blocks, house.logs, today, true)
  const late = houseLate(house.tasks, house.blocks, house.logs, today).filter((l) => !items.some((i) => i.block.id === l.block.id))
  return { house, today, items, late, count: items.length + late.length }
}

export function HouseToday({ data }: { data: ReturnType<typeof useHouseToday> }) {
  const { house, today, items, late } = data
  const [editing, setEditing] = useState<HouseTask | null>(null)
  if (!items.length && !late.length) return null
  return (
    <div className="mb-2 flex flex-col gap-1.5" aria-label="Rotina da casa de hoje" role="group">
      {items.map((it) => (
        <HouseCheckItem key={it.block.id} task={it.task} color={roomColor(house.rooms, it.task)} done={it.done} compact onToggle={(v) => house.toggle(it.block.id, today, it.logId, v)} onOpen={() => setEditing(it.task)} meta={roomLabel(house.rooms.find((r) => r.id === it.task.roomId))} />
      ))}
      {late.map((l) => (
        <HouseCheckItem key={l.block.id} task={l.task} color={roomColor(house.rooms, l.task)} done={false} late compact onToggle={(v) => house.toggle(l.block.id, today, null, v)} onOpen={() => setEditing(l.task)} meta={`atrasada · ${lateLabel(l)}`} />
      ))}
      <HouseTaskDialog house={house} task={editing} draft={null} onOpenChange={(o) => !o && setEditing(null)} />
    </div>
  )
}
