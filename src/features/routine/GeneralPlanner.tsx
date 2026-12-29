import type { ReactNode } from 'react'
import { useBeautySpace, useHouseSpace } from '../house/space'
import { useMiniBox } from './miniBox'
import { WeekPlanner } from './WeekPlanner'
import { useFitWeek, usePlanColor, useRoutineWeek, useSpaceWeek, useSpiritWeek, useStudyWeek } from './weekSources'

/** Montar a rotina no Calendário geral: tudo junto, cada coisa na cor da sua página. O que muda aqui muda também na página de origem. */
export function GeneralPlanner({ head, cards, onCards }: { head: ReactNode; cards: boolean; onCards: () => void }) {
  const rotina = useRoutineWeek(usePlanColor('rotina', '#8a5a9e'))
  const minis = { ...useMiniBox(), more: { open: cards, toggle: onCards } }
  const casa = useSpaceWeek(useHouseSpace(), 'Casa', usePlanColor('casa-rotina', '#c0703c'))
  const beleza = useSpaceWeek(useBeautySpace(), 'Beleza', usePlanColor('beleza-rotina', '#c2456f'))
  const estudos = useStudyWeek(usePlanColor('estudos', '#3f72c4'))
  const treinos = useFitWeek(usePlanColor('saude-treinos', '#4f8f6f'))
  const espiritual = useSpiritWeek(usePlanColor('espiritualidade', '#6b4c9a'))
  return (
    <WeekPlanner
      sources={[rotina, minis, casa, beleza, estudos, treinos, espiritual]}
      head={head}
    />
  )
}
