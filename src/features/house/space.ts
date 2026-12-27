import { useMemo } from 'react'
import type { BeautyTask, HouseRoom, HouseTask, RoutineBlock, RoutineLog } from '@/domain/entities'
import type { CalendarData } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { AREA_ICONS, SUGGESTED_AREAS, taskProductIds } from '@/domain/beauty'
import { blockOfTask, ROOM_ICONS, SUGGESTED_ROOMS, type LinkKey } from '@/domain/house'
import type { PlanChange } from '@/domain/plan'
import { useBeauty } from '../beauty/useBeauty'
import { useHouse } from './useHouse'

/**
 * Casa e Beleza usam as mesmas telas (Catálogo e Rotina, com Montar a rotina): o "espaço" diz de onde vêm os dados,
 * as palavras (cômodo/tarefa × área/cuidado) e para onde cada coisa leva. As regras são as de domain/house.ts.
 */
export type SpaceKey = 'casa' | 'beleza'
export type SpaceTask = HouseTask | BeautyTask

export interface SpaceWords {
  room: string
  rooms: string
  Room: string
  noRoom: string
  task: string
  tasks: string
  Task: string
  /** "Nova tarefa" / "Novo cuidado" */
  newTask: string
  /** "tarefa da casa" / "cuidado de beleza" */
  taskOf: string
  catalog: string
  routine: string
  /** "da casa" / "de beleza" */
  of: string
  /** a tarefa é feminina (feita, atrasada) */
  fem: boolean
  /** os cômodos/as áreas: "Todos"/"Todas" */
  allRooms: string
  firstTitle: string
  firstHint: string
}

const CASA: SpaceWords = {
  room: 'cômodo',
  rooms: 'cômodos',
  Room: 'Cômodo',
  noRoom: 'Sem cômodo',
  task: 'tarefa',
  tasks: 'tarefas',
  Task: 'Tarefa',
  newTask: 'Nova tarefa',
  taskOf: 'tarefa da casa',
  catalog: 'Catálogo de cômodos',
  routine: 'Rotina da casa',
  of: 'da casa',
  fem: true,
  allRooms: 'Todos',
  firstTitle: 'Quais cômodos tem a sua casa?',
  firstHint: 'Toque nos que quer criar. Depois dá para mudar o nome, o ícone e criar outros.',
}

const BELEZA: SpaceWords = {
  room: 'área',
  rooms: 'áreas',
  Room: 'Área',
  noRoom: 'Sem área',
  task: 'cuidado',
  tasks: 'cuidados',
  Task: 'Cuidado',
  newTask: 'Novo cuidado',
  taskOf: 'cuidado de beleza',
  catalog: 'Catálogo de beleza',
  routine: 'Rotina de beleza',
  of: 'de beleza',
  fem: false,
  allRooms: 'Todas',
  firstTitle: 'Quais áreas de beleza você cuida?',
  firstHint: 'Toque nas que quer criar. Depois dá para mudar o nome, o ícone e criar outras.',
}

export interface Space {
  key: SpaceKey
  w: SpaceWords
  /** feminino/masculino conforme a tarefa: g('feita', 'feito') */
  g: (fem: string, masc: string) => string
  link: LinkKey
  roomsCollection: 'house_rooms' | 'beauty_areas'
  tasksCollection: 'house_tasks' | 'beauty_tasks'
  /** o tipo da paginazinha (useOpenItem) */
  itemKind: 'casa' | 'beleza'
  pages: { catalog: 'casa-catalogo' | 'beleza-catalogo'; routine: 'casa-rotina' | 'beleza-rotina' }
  /** `plan`: Montar a rotina em página própria (sem ela, fica como botão na Rotina) */
  paths: { catalog: string; routine: string; plan?: string }
  /** chave das visualizações (usePageViews) */
  viewsArea: 'house' | 'beauty'
  suggested: { name: string; icon: string }[]
  icons: string[]
  rooms: HouseRoom[]
  tasks: SpaceTask[]
  blocks: RoutineBlock[]
  logs: RoutineLog[]
  isLoading: boolean
  blockOf: (t: SpaceTask) => RoutineBlock | null
  inRoutine: (t: SpaceTask) => boolean
  putOnRoutine: (t: SpaceTask) => void
  takeOffRoutine: (t: SpaceTask) => void
  deleteTask: (t: SpaceTask) => void
  applyPlan: (changes: PlanChange[]) => void
  toggle: (blockId: string, date: string, logId: string | null, done: boolean) => void
  /** os nomes dos produtos (chips no cartão) */
  productsOf: (t: SpaceTask) => string[]
}

/** Troca "feita/atrasada" dos selos pela forma masculina quando a tarefa é um cuidado. */
export const genderize = (space: Pick<Space, 'w'>, label: string) => (space.w.fem ? label : label.replace(/\bfeita\b/g, 'feito').replace(/\batrasada\b/g, 'atrasado').replace(/\bfeitas\b/g, 'feitos').replace(/\batrasadas\b/g, 'atrasados'))

export function useHouseSpace(): Space {
  const house = useHouse()
  return {
    key: 'casa',
    w: CASA,
    g: (f) => f,
    link: 'houseTaskId',
    roomsCollection: 'house_rooms',
    tasksCollection: 'house_tasks',
    itemKind: 'casa',
    pages: { catalog: 'casa-catalogo', routine: 'casa-rotina' },
    paths: { catalog: '/casa/catalogo', routine: '/casa/rotina', plan: '/casa/montar-a-rotina' },
    viewsArea: 'house',
    suggested: SUGGESTED_ROOMS,
    icons: ROOM_ICONS,
    rooms: house.rooms,
    tasks: house.tasks,
    blocks: house.blocks,
    logs: house.logs,
    isLoading: house.isLoading,
    blockOf: (t) => blockOfTask(house.blocks, t.id),
    inRoutine: (t) => house.inRoutine(t as HouseTask),
    putOnRoutine: (t) => house.putOnRoutine(t as HouseTask),
    takeOffRoutine: (t) => house.takeOffRoutine(t as HouseTask),
    deleteTask: (t) => house.deleteTask(t as HouseTask),
    applyPlan: house.applyPlan,
    toggle: house.toggle,
    productsOf: (t) => (t as HouseTask).products ?? [],
  }
}

export function useBeautySpace(): Space & { beauty: ReturnType<typeof useBeauty> } {
  const beauty = useBeauty()
  return {
    beauty,
    key: 'beleza',
    w: BELEZA,
    g: (_f, m) => m,
    link: 'beautyTaskId',
    roomsCollection: 'beauty_areas',
    tasksCollection: 'beauty_tasks',
    itemKind: 'beleza',
    pages: { catalog: 'beleza-catalogo', routine: 'beleza-rotina' },
    paths: { catalog: '/pilares/beleza/catalogo', routine: '/pilares/beleza/rotina' },
    viewsArea: 'beauty',
    suggested: SUGGESTED_AREAS,
    icons: AREA_ICONS,
    rooms: beauty.areas,
    tasks: beauty.tasks,
    blocks: beauty.blocks,
    logs: beauty.logs,
    isLoading: beauty.isLoading,
    blockOf: (t) => beauty.blockOf(t as BeautyTask),
    inRoutine: (t) => beauty.inRoutine(t as BeautyTask),
    putOnRoutine: (t) => beauty.putOnRoutine(t as BeautyTask),
    takeOffRoutine: (t) => beauty.takeOffRoutine(t as BeautyTask),
    deleteTask: (t) => beauty.deleteTask(t as BeautyTask),
    applyPlan: beauty.applyPlan,
    toggle: beauty.toggle,
    productsOf: (t) =>
      taskProductIds(t as BeautyTask)
        .map((id) => beauty.products.find((p) => p.id === id)?.name)
        .filter((n): n is string => !!n),
  }
}

/** Os dados do espaço no formato das visualizações do app (Calendário, Agenda, Corrente…). Nunca cópias. */
export function useSpaceViewData(key: SpaceKey): CalendarData {
  const { data } = useCalendarData()
  return useMemo(() => {
    const routine = data.routine.filter((b) => (key === 'casa' ? !!b.houseTaskId : !!b.beautyTaskId))
    const ids = new Set(routine.map((b) => b.id))
    const tasks = data.tasks.filter((t) => t.area === key)
    const tids = new Set(tasks.map((t) => t.id))
    return {
      events: [],
      eventLogs: [],
      tasks,
      taskLogs: data.taskLogs.filter((l) => tids.has(l.taskId)),
      routine,
      routineLogs: data.routineLogs.filter((l) => ids.has(l.routineBlockId)),
      habits: [],
      habitLogs: [],
      houseTasks: data.houseTasks,
      houseRooms: data.houseRooms,
    }
  }, [data, key])
}
