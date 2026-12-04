import type { ComponentType } from 'react'
import type { WidgetPlacement, WidgetSize } from './types'
import { AgendaWidget } from './widgets/AgendaWidget'
import { GoalsWidget } from './widgets/GoalsWidget'
import { HabitsWidget } from './widgets/HabitsWidget'
import { MiniCalendarWidget } from './widgets/MiniCalendarWidget'
import { PillarsWidget } from './widgets/PillarsWidget'
import { RoutineWidget } from './widgets/RoutineWidget'
import { TaskListWidget } from './widgets/TaskListWidget'
import { HouseToday, useHouseToday } from '@/features/house/HouseToday'

/** Casa: a Rotina da casa de hoje e, embaixo, as tarefas soltas da área Casa. */
function CasaWidget() {
  const house = useHouseToday()
  return <TaskListWidget title="Casa" icon="house" areas={['casa']} to="/casa" empty="Nada da casa para hoje" ornament="sprig" limit={5} top={<HouseToday data={house} />} topCount={house.count} />
}

/**
 * Registro de blocos do Dashboard. Novos blocos (de páginas futuras)
 * são adicionados aqui e passam a poder ser exibidos, ocultados e reordenados.
 * `width` é a largura padrão; a usuária pode mudar a de cada bloco em "Organizar blocos".
 */
export type WidgetWidth = WidgetSize

export interface WidgetDef {
  id: string
  label: string
  width: WidgetWidth
  component: ComponentType
}

export const WIDGETS: WidgetDef[] = [
  { id: 'rotina', label: 'Rotina de hoje', width: 'half', component: RoutineWidget },
  { id: 'habitos', label: 'Hábitos de hoje', width: 'half', component: HabitsWidget },
  { id: 'agenda', label: 'Agenda', width: 'half', component: AgendaWidget },
  { id: 'pendencias', label: 'Pendências', width: 'half', component: () => <TaskListWidget title="Pendências" icon="list-todo" areas={['pendencias']} to="/pendencias" empty="Nenhuma pendência aberta" ornament="lattice" withFilters /> },
  { id: 'casa', label: 'Casa', width: 'third', component: CasaWidget },
  { id: 'beleza', label: 'Beleza', width: 'third', component: () => <TaskListWidget title="Beleza" icon="sparkles" areas={['beleza']} to="/pilares/beleza" empty="Nenhum cuidado pendente" ornament="blossom" limit={5} /> },
  { id: 'metas', label: 'Metas e projetos', width: 'third', component: GoalsWidget },
  { id: 'minicalendario', label: 'Mini calendário', width: 'third', component: MiniCalendarWidget },
  { id: 'pilares', label: 'Pilares da vida', width: 'full', component: PillarsWidget },
]

/** Ordem padrão: 1ª linha rotina+hábitos · 2ª agenda+pendências · 3ª casa+beleza+metas · 4ª mini calendário. */
export const DEFAULT_LAYOUT: WidgetPlacement[] = WIDGETS.map((w) => ({
  widgetId: w.id,
  visible: true,
  size: w.width,
}))
