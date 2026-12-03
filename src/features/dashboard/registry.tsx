import type { ComponentType } from 'react'
import type { WidgetPlacement } from './types'
import { AgendaWidget } from './widgets/AgendaWidget'
import { GoalsWidget } from './widgets/GoalsWidget'
import { HabitsWidget } from './widgets/HabitsWidget'
import { MiniCalendarWidget } from './widgets/MiniCalendarWidget'
import { PillarsWidget } from './widgets/PillarsWidget'
import { RoutineWidget } from './widgets/RoutineWidget'
import { TaskListWidget } from './widgets/TaskListWidget'
import { UpcomingWidget } from './widgets/UpcomingWidget'

/**
 * Registro de blocos do Dashboard. Novos blocos (de páginas futuras)
 * são adicionados aqui e passam a poder ser exibidos, ocultados e reordenados.
 * Largura no computador (grade de 6 colunas): half = 3, third = 2, wide = 4, full = 6.
 */
export type WidgetWidth = 'half' | 'third' | 'wide' | 'full'

export interface WidgetDef {
  id: string
  label: string
  width: WidgetWidth
  component: ComponentType
}

export const WIDGETS: WidgetDef[] = [
  { id: 'rotina', label: 'Rotina de hoje', width: 'half', component: RoutineWidget },
  { id: 'habitos', label: 'Hábitos de hoje', width: 'half', component: HabitsWidget },
  { id: 'agenda', label: 'Agenda de hoje', width: 'half', component: AgendaWidget },
  { id: 'pendencias', label: 'Pendências', width: 'half', component: () => <TaskListWidget title="Pendências" areas={['pendencias']} to="/pendencias" empty="Nenhuma pendência aberta" ornament="lattice" withFilters /> },
  { id: 'casa', label: 'Casa', width: 'third', component: () => <TaskListWidget title="Casa" areas={['casa']} to="/casa" empty="Nenhuma tarefa da casa" ornament="sprig" limit={5} /> },
  { id: 'beleza', label: 'Beleza', width: 'third', component: () => <TaskListWidget title="Beleza" areas={['beleza']} to="/pilares/beleza" empty="Nenhum cuidado pendente" ornament="blossom" limit={5} /> },
  { id: 'metas', label: 'Metas e projetos', width: 'third', component: GoalsWidget },
  { id: 'minicalendario', label: 'Mini calendário', width: 'third', component: MiniCalendarWidget },
  { id: 'proximos', label: 'Próximos acontecimentos', width: 'wide', component: UpcomingWidget },
  { id: 'pilares', label: 'Resumo dos pilares', width: 'full', component: PillarsWidget },
]

/** Ordem padrão: 1ª linha rotina+hábitos · 2ª agenda+pendências · 3ª casa+beleza+metas · 4ª mini calendário+próximos. */
export const DEFAULT_LAYOUT: WidgetPlacement[] = [
  { widgetId: 'rotina', visible: true, size: 'md' },
  { widgetId: 'habitos', visible: true, size: 'md' },
  { widgetId: 'agenda', visible: true, size: 'md' },
  { widgetId: 'pendencias', visible: true, size: 'md' },
  { widgetId: 'casa', visible: true, size: 'md' },
  { widgetId: 'beleza', visible: true, size: 'md' },
  { widgetId: 'metas', visible: true, size: 'md' },
  { widgetId: 'minicalendario', visible: true, size: 'md' },
  { widgetId: 'proximos', visible: true, size: 'md' },
  // fora da nova composição; continua disponível em "Organizar blocos"
  { widgetId: 'pilares', visible: false, size: 'full' },
]
