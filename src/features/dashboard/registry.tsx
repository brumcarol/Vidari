import { lazy, Suspense, type ComponentType } from 'react'
import type { WidgetSize } from './types'
import { GoalsWidget } from './widgets/GoalsWidget'
import { HabitsWidget } from './widgets/HabitsWidget'
import { MiniCalendarWidget } from './widgets/MiniCalendarWidget'
import { MusicWidget } from './widgets/MusicWidget'
import { PillarsWidget } from './widgets/PillarsWidget'
import { RoutineWidget } from './widgets/RoutineWidget'
import { TaskListWidget } from './widgets/TaskListWidget'
import { HouseToday, useHouseToday } from '@/features/house/HouseToday'
import { BeautyToday, useBeautyToday } from './widgets/BeautyToday'
import { blockLabel, genericPages, ownBlockOf, PageBlock } from './pageBlocks'
import { isPillarGroup, pageByKey } from '@/config/navigation'
import { EXTRA_BLOCKS } from './extra'

/** Casa: só o de hoje — a Rotina da casa de hoje e, embaixo, as tarefas da área Casa com prazo hoje (as atrasadas ficam na página Casa). */
function CasaWidget() {
  const house = useHouseToday()
  const todayOnly = { ...house, late: [], count: house.items.length }
  return <TaskListWidget title="Casa" icon="house" areas={['casa']} to="/casa" empty="Nada da casa para hoje" ornament="sprig" onlyToday top={<HouseToday data={todayOnly} />} topCount={todayOnly.count} />
}

/** Beleza: só o de hoje — as atividades da rotina com o pilar Beleza e as tarefas da área Beleza com prazo hoje. */
function BelezaWidget() {
  const beauty = useBeautyToday()
  return <TaskListWidget title="Beleza" icon="sparkles" areas={['beleza']} to="/pilares/beleza" empty="Nenhum cuidado para hoje" ornament="blossom" onlyToday top={<BeautyToday data={beauty} />} topCount={beauty.count} />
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
  { id: 'rotina', label: 'Rotina', width: 'half', component: RoutineWidget },
  { id: 'habitos', label: 'Hábitos', width: 'half', component: HabitsWidget },
  { id: 'pendencias', label: 'Pendências', width: 'half', component: () => <TaskListWidget title="Pendências" icon="list-todo" areas={['pendencias']} to="/pendencias" empty="Nenhuma pendência aberta" ornament="lattice" withFilters /> },
  { id: 'casa', label: 'Casa', width: 'third', component: CasaWidget },
  { id: 'beleza', label: 'Beleza', width: 'third', component: BelezaWidget },
  { id: 'metas', label: 'Metas e projetos', width: 'third', component: GoalsWidget },
  { id: 'minicalendario', label: 'Mini calendário', width: 'third', component: MiniCalendarWidget },
  { id: 'musica', label: 'Música', width: 'third', component: MusicWidget },
  { id: 'pilares', label: 'Pilares da vida', width: 'full', component: PillarsWidget },
  { id: 'refeicoes', label: 'Refeições', width: 'half', component: (() => <MealsWidget />) as ComponentType },
]

/** Conexões (M11): o código só baixa quando o bloco aparece. */
const ConnectionsLazy = lazy(() => import('./widgets/ConnectionsWidget').then((m) => ({ default: m.ConnectionsWidget })))
function ConnectionsWidget() {
  return (
    <Suspense fallback={null}>
      <ConnectionsLazy />
    </Suspense>
  )
}

/** Refeições (23/12): o código da Alimentação só baixa quando o bloco aparece. */
const MealsLazy = lazy(() => import('./widgets/MealsWidget').then((m) => ({ default: m.MealsWidget })))
function MealsWidget() {
  return (
    <Suspense fallback={null}>
      <MealsLazy />
    </Suspense>
  )
}

/** Caixa de entrada: o que ainda vai ser organizado. */
function InboxWidget() {
  return <TaskListWidget title="Caixa de entrada" icon="inbox" areas={['inbox']} to="/caixa-de-entrada" empty="Nada esperando para ser organizado" ornament="sprig" />
}

/**
 * Todos os blocos que a página principal pode mostrar: os próprios (acima) e um para cada página do menu
 * (`page:<chave>`), inclusive as que forem criadas depois. `page` é a página que o bloco abre.
 */
export interface BlockDef {
  id: string
  label: string
  /** página do bloco (cor, símbolo, Abrir, botão redondo) */
  page: string | null
  group: 'Dia a dia' | 'Pilares e casa' | 'Interesses'
  /** bloco a mais de uma página (aparece embaixo do bloco dela no Personalizar; sem número nem botão próprio) */
  extra?: boolean
  component: ComponentType<{ mode?: 'lista' | 'numero' }>
}

const OWN_GROUP: Record<string, BlockDef['group']> = { inbox: 'Dia a dia', rotina: 'Dia a dia', minicalendario: 'Dia a dia', pendencias: 'Dia a dia', habitos: 'Dia a dia', metas: 'Dia a dia', refeicoes: 'Dia a dia', casa: 'Pilares e casa', beleza: 'Pilares e casa', pilares: 'Pilares e casa', musica: 'Interesses' }
const OWN_PAGE: Record<string, string | null> = { rotina: 'rotina', habitos: 'habitos', pendencias: 'pendencias', casa: 'casa', beleza: 'beleza', metas: 'metas', minicalendario: 'calendario', musica: 'ouvir', inbox: 'inbox', refeicoes: 'alimentacao', pilares: null }

export const BLOCKS: BlockDef[] = [
  ...[...WIDGETS.map((w) => ({ id: w.id, label: w.label, component: w.component })), { id: 'inbox', label: 'Caixa de entrada', component: InboxWidget }, { id: 'conexoes', label: 'Conexões', component: ConnectionsWidget }].map((w) => ({ ...w, page: OWN_PAGE[w.id] ?? null, group: OWN_GROUP[w.id] ?? 'Dia a dia' })),
  ...genericPages().map((p) => ({
    id: `page:${p.key}`,
    label: blockLabel(p),
    page: p.key,
    group: (isPillarGroup(p.group) ? 'Pilares e casa' : p.group === 'interesses' || p.group === 'palavras' ? 'Interesses' : 'Dia a dia') as BlockDef['group'],
    component: ({ mode }: { mode?: 'lista' | 'numero' }) => <PageBlock pageKey={p.key} mode={mode} />,
  })),
  ...EXTRA_BLOCKS.map((x) => {
    const p = pageByKey(x.of)
    return { id: x.id, label: x.label, page: x.of, extra: true, group: (isPillarGroup(p?.group) ? 'Pilares e casa' : p?.group === 'interesses' || p?.group === 'palavras' ? 'Interesses' : 'Dia a dia') as BlockDef['group'], component: x.component }
  }),
]
export const blockById = (id: string) => BLOCKS.find((b) => b.id === id)
/** Os blocos que a página inicial pode mostrar (27/12): os novos e, dos antigos, só estes. Os outros continuam nos botões redondos. */
const KEPT = ['rotina', 'habitos', 'pendencias', 'casa', 'refeicoes', 'minicalendario']
export const HOME_LIST: BlockDef[] = [...EXTRA_BLOCKS.map((x) => blockById(x.id)!), ...KEPT.map((id) => blockById(id)!)]
export const homeBlock = (id: string) => HOME_LIST.find((b) => b.id === id)
/** O bloco que representa uma página (o próprio, se tiver). */
export const blockOfPage = (pageKey: string) => blockById(ownBlockOf(pageKey) ?? `page:${pageKey}`)
export const pageOfBlock = (b: BlockDef) => (b.page ? pageByKey(b.page) : undefined)
