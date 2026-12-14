import { useMemo } from 'react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { NewRecord } from '@/data/collections'
import { enqueue } from '@/data/write-queue'
import type { HouseTask } from '@/domain/entities'
import { blockOfTask, routineFieldsOf } from '@/domain/house'
import { useToggleRoutine } from '@/domain/day'
import type { PlanChange } from '@/domain/plan'

const EMPTY: never[] = []

/** Tudo o que a Casa, o Catálogo e a Rotina da casa leem, mais as ações que mantêm tarefa e rotina juntas. */
export function useHouse() {
  const roomsQ = useCollection('house_rooms')
  const tasksQ = useCollection('house_tasks')
  const blocksQ = useCollection('routine_blocks')
  const logsQ = useCollection('routine_logs')
  const rooms = useMemo(() => [...(roomsQ.data ?? EMPTY)].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR')), [roomsQ.data])
  const tasks = useMemo(() => [...(tasksQ.data ?? EMPTY)].sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, 'pt-BR')), [tasksQ.data])
  const blocks = blocksQ.data ?? EMPTY
  const logs = logsQ.data ?? EMPTY

  const insertTask = useInsert('house_tasks')
  const updateTask = useUpdate('house_tasks')
  const removeTask = useRemove('house_tasks')
  const insertBlock = useInsert('routine_blocks')
  const updateBlock = useUpdate('routine_blocks')
  const removeBlock = useRemove('routine_blocks')
  const toggleRoutine = useToggleRoutine()

  const inRoutine = (t: HouseTask) => !!blockOfTask(blocks, t.id)

  /** Põe a tarefa na rotina: vira uma atividade da rotina (e aparece no Calendário). */
  const putOnRoutine = (t: HouseTask) => {
    if (inRoutine(t)) return
    insertBlock.mutate({ ...routineFieldsOf(t), spiritual: false, pillar: null, exdates: [], position: Date.now() })
  }

  /** Tira da rotina (a tarefa continua no Catálogo). */
  const takeOffRoutine = (t: HouseTask) => {
    const b = blockOfTask(blocks, t.id)
    if (b) removeBlock.mutate(b, 'Tirada da rotina')
  }

  /** Salva a tarefa e leva as mudanças para a atividade da rotina, se ela estiver lá. */
  const saveTask = (id: string | null, data: NewRecord<'house_tasks'>, onRoutine: boolean) => {
    const taskId = id ?? insertTask.mutate(data)
    if (id) updateTask.mutate({ id, patch: data })
    const full = { ...data, id: taskId } as HouseTask
    const b = blockOfTask(blocks, taskId)
    if (onRoutine && b) updateBlock.mutate({ id: b.id, patch: routineFieldsOf(full) })
    else if (onRoutine) insertBlock.mutate({ ...routineFieldsOf(full), spiritual: false, pillar: null, exdates: [], position: Date.now() })
    else if (b) removeBlock.mutate(b, 'Tirada da rotina')
    return taskId
  }

  /** Montar a rotina: grava os dias escolhidos em cada tarefa e põe (ou tira) da rotina. */
  const applyPlan = (changes: PlanChange[]) => {
    for (const c of changes) {
      const t = tasks.find((x) => x.id === c.taskId)
      if (!t) continue
      const b = blockOfTask(blocks, t.id)
      if (c.off) {
        if (b) enqueue('routine_blocks', 'remove', b.id, { ...b })
        continue
      }
      const patch = { weekdays: c.weekdays ?? t.weekdays, monthDays: c.monthDays ?? t.monthDays }
      updateTask.mutate({ id: t.id, patch })
      const full = { ...t, ...patch }
      if (b) updateBlock.mutate({ id: b.id, patch: routineFieldsOf(full) })
      else insertBlock.mutate({ ...routineFieldsOf(full), spiritual: false, pillar: null, exdates: [], position: Date.now() })
    }
  }

  /** Exclui a tarefa e a atividade da rotina ligada a ela. */
  const deleteTask = (t: HouseTask) => {
    // a atividade da rotina vai junto para a Lixeira (sem um segundo aviso)
    const b = blockOfTask(blocks, t.id)
    if (b) enqueue('routine_blocks', 'remove', b.id, { ...b })
    removeTask.mutate(t, 'Tarefa excluída')
  }

  return {
    rooms,
    tasks,
    blocks,
    logs,
    isLoading: roomsQ.isLoading || tasksQ.isLoading || blocksQ.isLoading,
    inRoutine,
    putOnRoutine,
    takeOffRoutine,
    saveTask,
    applyPlan,
    deleteTask,
    toggle: (blockId: string, date: string, logId: string | null, done: boolean) => toggleRoutine(blockId, date, logId, done),
  }
}

export type House = ReturnType<typeof useHouse>
