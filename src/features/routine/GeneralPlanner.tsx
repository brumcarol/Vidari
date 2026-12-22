import { useNavigate } from '@tanstack/react-router'
import { pillarVar } from '@/domain/pillars'
import { STUDY_COLOR } from '@/domain/studies'
import { useBeautySpace, useHouseSpace } from '../house/space'
import { WeekPlanner } from './WeekPlanner'
import { useFitWeek, useMiniWeek, usePageColor, useRoutineWeek, useSpaceWeek, useStudyWeek } from './weekSources'

/** Montar a rotina no Calendário geral: tudo junto, cada coisa na cor da sua página. O que muda aqui muda também na página de origem. */
export function GeneralPlanner() {
  const rotina = useRoutineWeek(usePageColor('rotina', '#7a4fa0'))
  const navigate = useNavigate()
  const openMini = (id: string) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'mini', id } } as never)
  const week = useMiniWeek('#5b7f95')
  const minis = { ...week, box: true, onNew: () => openMini('nova'), items: week.items.map((i) => ({ ...i, onEdit: () => openMini(i.id) })) }
  const casa = useSpaceWeek(useHouseSpace(), 'Casa', usePageColor('casa-rotina', '#3f8f5a'))
  const beleza = useSpaceWeek(useBeautySpace(), 'Beleza', usePageColor('beleza-rotina', pillarVar('beleza')))
  const estudos = useStudyWeek(usePageColor('estudos', STUDY_COLOR))
  const treinos = useFitWeek(usePageColor('saude-treinos', pillarVar('saude')))
  return (
    <WeekPlanner
      sources={[rotina, minis, casa, beleza, estudos, treinos]}
      note="Ao confirmar, cada coisa muda na sua página: a atividade na Rotina, a tarefa na Rotina da casa, o cuidado na Rotina de beleza, a sessão no Calendário de Estudos e o treino no plano de Treinos. As de todo mês continuam no “Montar a rotina” da Casa e da Beleza."
    />
  )
}
