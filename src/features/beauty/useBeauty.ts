import { useMemo } from 'react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { NewRecord } from '@/data/collections'
import { enqueue } from '@/data/write-queue'
import type { BeautyArea, BeautyCare, BeautyProduct, BeautyTask, RoutineBlock } from '@/domain/entities'
import { beautyRoutineFields, careProductIds, currentPack, productStats, type ProductStats } from '@/domain/beauty'
import { blockOfTask } from '@/domain/house'
import { isBeautyRoutine, useToggleRoutine } from '@/domain/day'
import { nowISO } from '@/lib/id'
import { toast } from '@/design-system/components/Toaster'
import { todayISO } from '@/lib/format'

const EMPTY: never[] = []
const byPos = <T extends { position: number }>(name: (x: T) => string) => (a: T, b: T) => a.position - b.position || name(a).localeCompare(name(b), 'pt-BR')

/**
 * Tudo o que as páginas da Beleza leem, e as ações que mantêm tudo ligado sem duplicar:
 * a tarefa e a atividade da rotina dela, o cuidado e as tarefas que apontam para ele, o produto e as embalagens e usos.
 */
export function useBeauty() {
  const areasQ = useCollection('beauty_areas')
  const caresQ = useCollection('beauty_cares')
  const productsQ = useCollection('beauty_products')
  const packsQ = useCollection('beauty_packs')
  const usesQ = useCollection('beauty_uses')
  const careLogsQ = useCollection('beauty_care_logs')
  const tasksQ = useCollection('beauty_tasks')
  const blocksQ = useCollection('routine_blocks')
  const logsQ = useCollection('routine_logs')
  const looseQ = useCollection('tasks')
  const minisQ = useCollection('mini_routines')

  const areas = useMemo(() => [...(areasQ.data ?? EMPTY)].sort(byPos<BeautyArea>((a) => a.name)), [areasQ.data])
  const cares = useMemo(() => [...(caresQ.data ?? EMPTY)].sort(byPos<BeautyCare>((c) => c.title)), [caresQ.data])
  const products = useMemo(() => [...(productsQ.data ?? EMPTY)].sort(byPos<BeautyProduct>((p) => p.name)), [productsQ.data])
  const tasks = useMemo(() => [...(tasksQ.data ?? EMPTY)].sort(byPos<BeautyTask>((t) => t.title)), [tasksQ.data])
  const packs = packsQ.data ?? EMPTY
  const uses = usesQ.data ?? EMPTY
  const careLogs = careLogsQ.data ?? EMPTY
  const blocks = blocksQ.data ?? EMPTY
  const logs = logsQ.data ?? EMPTY
  const loose = useMemo(() => (looseQ.data ?? EMPTY).filter((t) => t.area === 'beleza'), [looseQ.data])
  const minis = useMemo(() => (minisQ.data ?? EMPTY).filter((m) => m.pillar === 'beleza'), [minisQ.data])
  /** as rotinas de beleza: atividades do pilar Beleza que não vieram de uma tarefa (as da Rotina com mini rotina também) */
  const routines = useMemo(() => [...blocks].filter((b) => !b.onlyDate && !b.houseTaskId && !b.beautyTaskId && b.pillar === 'beleza').sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99') || a.position - b.position), [blocks])

  const today = todayISO()
  const stats = useMemo(() => {
    const m = new Map<string, ProductStats>()
    for (const p of products) m.set(p.id, productStats(p, packs.filter((k) => k.productId === p.id), uses.filter((u) => u.productId === p.id), today))
    return m
  }, [products, packs, uses, today])

  const insertTask = useInsert('beauty_tasks')
  const updateTask = useUpdate('beauty_tasks')
  const removeTask = useRemove('beauty_tasks')
  const insertBlock = useInsert('routine_blocks')
  const updateBlock = useUpdate('routine_blocks')
  const removeBlock = useRemove('routine_blocks')
  const insertCare = useInsert('beauty_cares')
  const updateCare = useUpdate('beauty_cares')
  const removeCare = useRemove('beauty_cares')
  const insertUse = useInsert('beauty_uses')
  const insertPack = useInsert('beauty_packs')
  const updatePack = useUpdate('beauty_packs')
  const updateProduct = useUpdate('beauty_products')
  const removeArea = useRemove('beauty_areas')
  const toggleRoutine = useToggleRoutine()

  const careOf = (id: string | null | undefined) => (id ? (cares.find((c) => c.id === id) ?? null) : null)
  const blockOf = (t: BeautyTask) => blockOfTask(blocks, t.id, 'beautyTaskId')
  const newBlock = (t: BeautyTask) => insertBlock.mutate({ ...beautyRoutineFields(t, careOf(t.careId), products), spiritual: false, exdates: [], position: Date.now() })

  const putOnRoutine = (t: BeautyTask) => {
    if (!blockOf(t)) newBlock(t)
  }
  const takeOffRoutine = (t: BeautyTask) => {
    const b = blockOf(t)
    if (b) removeBlock.mutate(b, 'Tirada da rotina')
  }

  /** Salva a tarefa que se repete e leva as mudanças para a atividade da rotina dela. */
  const saveTask = (id: string | null, data: NewRecord<'beauty_tasks'>, onRoutine: boolean) => {
    const taskId = id ?? insertTask.mutate(data)
    if (id) updateTask.mutate({ id, patch: data })
    const full = { ...data, id: taskId } as BeautyTask
    const b = blockOfTask(blocks, taskId, 'beautyTaskId')
    if (onRoutine && b) updateBlock.mutate({ id: b.id, patch: beautyRoutineFields(full, careOf(full.careId), products) })
    else if (onRoutine) newBlock(full)
    else if (b) removeBlock.mutate(b, 'Tirada da rotina')
    return taskId
  }

  const deleteTask = (t: BeautyTask) => {
    const b = blockOf(t)
    if (b) enqueue('routine_blocks', 'remove', b.id, { ...b })
    removeTask.mutate(t, 'Tarefa excluída')
  }

  /** Salva o cuidado; as tarefas na rotina que apontam para ele recebem as etapas novas. */
  const saveCare = (id: string | null, data: NewRecord<'beauty_cares'>) => {
    const careId = id ?? insertCare.mutate(data)
    if (id) updateCare.mutate({ id, patch: data })
    const full = { ...data, id: careId } as BeautyCare
    for (const t of tasks.filter((x) => x.careId === careId)) {
      const b = blockOf(t)
      if (b) updateBlock.mutate({ id: b.id, patch: beautyRoutineFields(t, full, products) })
    }
    // as etapas de rotinas que usam o cuidado ficam com o nome novo
    for (const b of routines) {
      if (!b.steps?.some((s) => s.careId === careId)) continue
      updateBlock.mutate({ id: b.id, patch: { steps: b.steps.map((s) => (s.careId === careId ? { ...s, title: full.title, product: careProductNames(full) } : s)) } })
    }
    return careId
  }
  const careProductNames = (c: BeautyCare) => careProductIds(c).map((pid) => products.find((p) => p.id === pid)?.name).filter(Boolean).join(', ') || null

  const deleteCare = (c: BeautyCare) => removeCare.mutate(c, 'Cuidado excluído')

  /** Exclui a área e leva os cuidados, tarefas e produtos dela para outra área (ou para "sem área"). */
  const deleteArea = (a: BeautyArea, moveTo: string | null) => {
    const now = nowISO()
    for (const c of cares.filter((x) => x.areaId === a.id)) enqueue('beauty_cares', 'update', c.id, { areaId: moveTo, updatedAt: now })
    for (const p of products.filter((x) => x.areaId === a.id)) enqueue('beauty_products', 'update', p.id, { areaId: moveTo, updatedAt: now })
    for (const t of tasks.filter((x) => x.areaId === a.id)) enqueue('beauty_tasks', 'update', t.id, { areaId: moveTo, updatedAt: now })
    for (const t of loose.filter((x) => x.beautyAreaId === a.id)) enqueue('tasks', 'update', t.id, { beautyAreaId: moveTo, updatedAt: now })
    removeArea.mutate(a, 'Área excluída')
  }

  /**
   * Registra um uso de cada produto no dia escolhido, na embalagem em uso.
   * Se a embalagem ainda não estava aberta, o primeiro uso marca a abertura nesse dia.
   */
  const registerUses = (productIds: string[], date: string, from: { careId?: string | null; routineBlockId?: string | null } = {}) => {
    for (const pid of productIds) {
      const pack = currentPack(packs.filter((k) => k.productId === pid))
      if (pack && !pack.openedOn) updatePack.mutate({ id: pack.id, patch: { openedOn: date } })
      insertUse.mutate({ productId: pid, packId: pack?.id ?? null, date, careId: from.careId ?? null, routineBlockId: from.routineBlockId ?? null })
      const p = products.find((x) => x.id === pid)
      if (p && (p.status === 'quero' || p.status === 'pausado')) updateProduct.mutate({ id: pid, patch: { status: 'em_uso' } })
    }
    if (productIds.length) toast({ message: productIds.length === 1 ? 'Uso registrado.' : `${productIds.length} usos registrados.` })
  }

  /**
   * Embalagem nova (reposição): guarda a compra e, se ela disser, termina a anterior no dia dito.
   * O histórico das embalagens anteriores continua.
   */
  const addPack = (product: BeautyProduct, data: NewRecord<'beauty_packs'>, finishPrevOn: string | null) => {
    const prev = currentPack(packs.filter((k) => k.productId === product.id))
    if (prev && finishPrevOn) updatePack.mutate({ id: prev.id, patch: { finishedOn: finishPrevOn, openedOn: prev.openedOn ?? null } })
    insertPack.mutate({ ...data, productId: product.id })
    if (product.status !== 'em_uso') updateProduct.mutate({ id: product.id, patch: { status: 'em_uso' } })
  }

  /** Atividades da rotina da Beleza num dia (tarefas e rotinas), para o check. */
  const beautyBlocks = useMemo(() => blocks.filter((b: RoutineBlock) => !b.onlyDate && isBeautyRoutine(b)), [blocks])

  return {
    areas,
    cares,
    products,
    packs,
    uses,
    careLogs,
    tasks,
    blocks,
    logs,
    loose,
    minis,
    routines,
    beautyBlocks,
    stats,
    isLoading: areasQ.isLoading || caresQ.isLoading || productsQ.isLoading || tasksQ.isLoading || blocksQ.isLoading,
    careOf,
    blockOf,
    inRoutine: (t: BeautyTask) => !!blockOf(t),
    putOnRoutine,
    takeOffRoutine,
    saveTask,
    deleteTask,
    saveCare,
    deleteCare,
    deleteArea,
    registerUses,
    addPack,
    toggle: (blockId: string, date: string, logId: string | null, done: boolean) => toggleRoutine(blockId, date, logId, done),
  }
}

export type Beauty = ReturnType<typeof useBeauty>
