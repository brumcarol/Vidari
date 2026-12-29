import type { ReactNode } from 'react'
import { useMiniBox } from '../routine/miniBox'
import { WeekPlanner } from '../routine/WeekPlanner'
import { useSpaceWeek } from '../routine/weekSources'
import type { Space } from './space'

const TITLE = <h2 className="rw-title">Montar a rotina</h2>

/**
 * Montar a rotina (Casa e Beleza): o mesmo desenho do Montar a rotina geral, com cada tarefa na cor do cômodo ou da área.
 * Tudo é rascunho, guardado na preferência `montar-<espaço>`, até "Confirmar rotina".
 */
export function RoutinePlanner({ space, head = TITLE }: { space: Space; head?: ReactNode }) {
  const own = useSpaceWeek(space, space.key === 'casa' ? 'Casa' : 'Beleza', 'var(--v-brand)')
  const minis = useMiniBox(space.key === 'casa' ? undefined : 'beleza')
  return <WeekPlanner sources={[own, minis]} byItem head={head} />
}
