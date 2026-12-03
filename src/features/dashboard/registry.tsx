import type { ComponentType } from 'react'
import type { WidgetPlacement } from './types'
import { AgendaWidget } from './widgets/AgendaWidget'
import { GoalsWidget } from './widgets/GoalsWidget'
import { HabitsWidget } from './widgets/HabitsWidget'
import { PillarsWidget } from './widgets/PillarsWidget'
import { RoutineWidget } from './widgets/RoutineWidget'
import { TaskListWidget } from './widgets/TaskListWidget'
import { UpcomingWidget } from './widgets/UpcomingWidget'

/**
 * Registro de blocos do Dashboard. Novos blocos (de páginas futuras)
 * são adicionados aqui e passam a poder ser exibidos, ocultados e reordenados.
 */
export interface WidgetDef {
  id: string
  label: string
  component: ComponentType
}

export const WIDGETS: WidgetDef[] = [
  { id: 'rotina', label: 'Rotina de hoje', component: RoutineWidget },
  { id: 'habitos', label: 'Hábitos do dia', component: HabitsWidget },
  { id: 'agenda', label: 'Agenda de hoje', component: AgendaWidget },
  { id: 'pendencias', label: 'Pendências', component: () => <TaskListWidget title="Pendências" areas={['pendencias', 'inbox']} to="/pendencias" empty="Nenhuma pendência aberta" /> },
  { id: 'casa', label: 'Tarefas da casa', component: () => <TaskListWidget title="Casa" areas={['casa']} to="/casa" empty="Nenhuma tarefa da casa" /> },
  { id: 'beleza', label: 'Cuidados de beleza', component: () => <TaskListWidget title="Cuidados de beleza" areas={['beleza']} to="/pilares/beleza" empty="Nenhum cuidado agendado" /> },
  { id: 'metas', label: 'Metas e projetos', component: GoalsWidget },
  { id: 'proximos', label: 'Próximos acontecimentos', component: UpcomingWidget },
  { id: 'pilares', label: 'Resumo dos pilares', component: PillarsWidget },
]

export const DEFAULT_LAYOUT: WidgetPlacement[] = [
  { widgetId: 'agenda', visible: true, size: 'md' },
  { widgetId: 'pendencias', visible: true, size: 'md' },
  { widgetId: 'habitos', visible: true, size: 'md' },
  { widgetId: 'rotina', visible: true, size: 'md' },
  { widgetId: 'casa', visible: true, size: 'md' },
  { widgetId: 'beleza', visible: true, size: 'md' },
  { widgetId: 'proximos', visible: true, size: 'md' },
  { widgetId: 'metas', visible: true, size: 'lg' },
  { widgetId: 'pilares', visible: true, size: 'full' },
]
