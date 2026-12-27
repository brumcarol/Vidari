import { useMemo } from 'react'
import { useToggleRoutine } from '@/domain/day'
import { houseItemsOn, houseLate, lateLabel, roomLabel } from '@/domain/house'
import { todayISO } from '@/lib/format'
import { LateToggle, useLateShown } from '../common/LateToggle'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { useOpenItem } from '../item/useOpenItem'
import { HouseCheckItem, roomColor } from './HouseItem'
import { useBeautySpace, useHouseSpace, type Space } from './space'

/** O dia da Rotina da casa (ou da de beleza), para os blocos da página inicial: as tarefas de hoje e, à parte, as atrasadas. */
export function useSpaceToday(space: Space, place: string) {
  const today = todayISO()
  const [shown, setShown] = useLateShown(place, false)
  const items = useMemo(() => houseItemsOn(space.tasks, space.blocks, space.logs, today, false, space.link).sort((a, b) => a.block.position - b.block.position), [space.tasks, space.blocks, space.logs, today, space.link])
  const late = houseLate(space.tasks, space.blocks, space.logs, today, space.link).filter((l) => !items.some((i) => i.block.id === l.block.id))
  return { space, today, items, late, shown, setShown, count: items.length + late.length, done: items.filter((i) => i.done).length }
}
export const useHouseToday = () => useSpaceToday(useHouseSpace(), 'inicio-casa')
export const useBeautyDay = () => useSpaceToday(useBeautySpace(), 'inicio-beleza')

/** As tarefas do dia, na ordem dela (segurar o ⋮⋮ e arrastar), e o botão das atrasadas. */
export function HouseToday({ data }: { data: ReturnType<typeof useSpaceToday> }) {
  const { space, today, items, late, shown, setShown } = data
  const openItem = useOpenItem()
  const toggle = useToggleRoutine()
  const list = items.map((i) => ({ id: i.block.id, position: i.block.position }))
  const reorder = useDragReorder('routine_blocks', list)
  if (!items.length && !late.length) return null
  return (
    <div className="mb-2 flex flex-col gap-1.5" aria-label={`${space.w.routine} de hoje`} role="group" {...reorder.listProps}>
      {items.map((it) => (
        <HouseCheckItem
          key={it.block.id}
          kind={space.itemKind}
          task={it.task}
          color={roomColor(space.rooms, it.task)}
          done={it.done}
          times={{ done: it.times, per: it.perDay }}
          compact
          handle={<DragHandle {...reorder.handleProps(it.block.id, it.task.title)} />}
          row={reorder.rowProps(it.block.id)}
          onToggle={(v) => toggle(it.block.id, today, it.logId, v)}
          onOpen={() => openItem(space.itemKind, it.task.id)}
          meta={[it.block.startTime, it.task.roomId ? roomLabel(space.rooms.find((r) => r.id === it.task.roomId)) : null].filter(Boolean).join(' · ')}
        />
      ))}
      {!items.length && <p className="m-0 text-sm text-muted">Nada {space.w.of} para hoje.</p>}
      <LateToggle count={late.length} shown={shown} onChange={setShown} word={space.g('atrasadas', 'atrasados')} />
      {shown &&
        late.map((l) => (
          <HouseCheckItem key={l.block.id} kind={space.itemKind} task={l.task} color={roomColor(space.rooms, l.task)} done={false} late compact onToggle={(v) => toggle(l.block.id, today, null, v)} onOpen={() => openItem(space.itemKind, l.task.id)} meta={`${space.g('atrasada', 'atrasado')} · ${lateLabel(l)}`} />
        ))}
    </div>
  )
}
