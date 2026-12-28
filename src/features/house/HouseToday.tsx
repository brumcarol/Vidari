import { useMemo } from 'react'
import { houseItemsOn, houseLate } from '@/domain/house'
import { todayISO } from '@/lib/format'
import { useLateShown } from '../common/LateToggle'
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
