import { useMemo } from 'react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { NewRecord } from '@/data/collections'
import { enqueue } from '@/data/write-queue'
import type { BeautyArea, BeautyPack, BeautyProduct, BeautyTask, RoutineBlock } from '@/domain/entities'
import { beautyRoutineFields, currentPack, productStats, type ProductStats } from '@/domain/beauty'
import { blockOfTask } from '@/domain/house'
import { useToggleRoutine } from '@/domain/day'
import { nowISO } from '@/lib/id'
import { toast } from '@/design-system/components/Toaster'
import { todayISO } from '@/lib/format'
import type { PlanChange } from '@/domain/plan'

const EMPTY: never[] = []
const byPos = <T extends { position: number }>(name: (x: T) => string) => (a: T, b: T) => a.position - b.position || name(a).localeCompare(name(b), 'pt-BR')

/**
 * Tudo o que as páginas da Beleza leem, e as ações que mantêm tudo ligado sem duplicar:
 * o cuidado e a atividade da rotina dele (como a tarefa da Casa), o produto, as embalagens e os usos.
 */
export function useBeauty() {
  const areasQ = useCollection('beauty_areas')
  const productsQ = useCollection('beauty_products')
  const packsQ = useCollection('beauty_packs')
  const usesQ = useCollection('beauty_uses')
  const tasksQ = useCollection('beauty_tasks')
  const blocksQ = useCollection('routine_blocks')
  const logsQ = useCollection('routine_logs')

  const areas = useMemo(() => [...(areasQ.data ?? EMPTY)].sort(byPos<BeautyArea>((a) => a.name)), [areasQ.data])
  const products = useMemo(() => [...(productsQ.data ?? EMPTY)].sort(byPos<BeautyProduct>((p) => p.name)), [productsQ.data])
  const tasks = useMemo(() => [...(tasksQ.data ?? EMPTY)].sort(byPos<BeautyTask>((t) => t.title)), [tasksQ.data])
  const packs = packsQ.data ?? EMPTY
  const uses = usesQ.data ?? EMPTY
  const blocks = blocksQ.data ?? EMPTY
  const logs = logsQ.data ?? EMPTY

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
  const insertUse = useInsert('beauty_uses')
  const insertPack = useInsert('beauty_packs')
  const updatePack = useUpdate('beauty_packs')
  const removePackQ = useRemove('beauty_packs')
  const updateProduct = useUpdate('beauty_products')
  const removeArea = useRemove('beauty_areas')
  const insertExpense = useInsert('fin_expenses')
  const toggleRoutine = useToggleRoutine()

  const blockOf = (t: BeautyTask) => blockOfTask(blocks, t.id, 'beautyTaskId')
  const newBlock = (t: BeautyTask) => insertBlock.mutate({ ...beautyRoutineFields(t, products), spiritual: false, exdates: [], position: Date.now() })

  const putOnRoutine = (t: BeautyTask) => {
    if (!blockOf(t)) newBlock(t)
  }
  const takeOffRoutine = (t: BeautyTask) => {
    const b = blockOf(t)
    if (b) removeBlock.mutate(b, 'Tirado da rotina')
  }

  /** Salva o cuidado e leva as mudanças para a atividade da rotina dele. */
  const saveTask = (id: string | null, data: NewRecord<'beauty_tasks'>, onRoutine: boolean) => {
    const taskId = id ?? insertTask.mutate(data)
    if (id) updateTask.mutate({ id, patch: data })
    const full = { ...data, id: taskId } as BeautyTask
    const b = blockOfTask(blocks, taskId, 'beautyTaskId')
    if (onRoutine && b) updateBlock.mutate({ id: b.id, patch: beautyRoutineFields(full, products) })
    else if (onRoutine) newBlock(full)
    else if (b) removeBlock.mutate(b, 'Tirado da rotina')
    return taskId
  }

  /** Montar a rotina: grava os dias escolhidos em cada cuidado e põe (ou tira) da rotina. */
  const applyPlan = (changes: PlanChange[]) => {
    for (const c of changes) {
      const t = tasks.find((x) => x.id === c.taskId)
      if (!t) continue
      const b = blockOf(t)
      if (c.off) {
        if (b) enqueue('routine_blocks', 'remove', b.id, { ...b })
        continue
      }
      const patch = { weekdays: c.weekdays ?? t.weekdays, monthDays: c.monthDays ?? t.monthDays }
      updateTask.mutate({ id: t.id, patch })
      const full = { ...t, ...patch }
      if (b) updateBlock.mutate({ id: b.id, patch: beautyRoutineFields(full, products) })
      else newBlock(full)
    }
  }

  const deleteTask = (t: BeautyTask) => {
    const b = blockOf(t)
    if (b) enqueue('routine_blocks', 'remove', b.id, { ...b })
    removeTask.mutate(t, 'Cuidado excluído')
  }

  /** Exclui a área; os cuidados e produtos dela vão para outra área (ou ficam em "Sem área"). */
  const deleteArea = (a: BeautyArea, moveTo: string | null) => {
    const now = nowISO()
    for (const p of products.filter((x) => x.areaId === a.id)) enqueue('beauty_products', 'update', p.id, { areaId: moveTo, updatedAt: now })
    for (const t of tasks.filter((x) => x.roomId === a.id)) enqueue('beauty_tasks', 'update', t.id, { roomId: moveTo, updatedAt: now })
    removeArea.mutate(a, 'Área excluída')
  }

  /**
   * Registra um uso de cada produto no dia, na embalagem em uso.
   * Se a embalagem ainda não estava aberta, o primeiro uso marca a abertura nesse dia.
   */
  const registerUses = (productIds: string[], date: string, from: { routineBlockId?: string | null } = {}, quiet = false) => {
    for (const pid of productIds) {
      const pack = currentPack(packs.filter((k) => k.productId === pid))
      if (pack && !pack.openedOn) updatePack.mutate({ id: pack.id, patch: { openedOn: date } })
      insertUse.mutate({ productId: pid, packId: pack?.id ?? null, date, routineBlockId: from.routineBlockId ?? null })
      const p = products.find((x) => x.id === pid)
      if (p && (p.status === 'quero' || p.status === 'pausado')) updateProduct.mutate({ id: pid, patch: { status: 'em_uso' } })
    }
    if (productIds.length && !quiet) toast({ message: productIds.length === 1 ? 'Uso registrado.' : `${productIds.length} usos registrados.` })
  }

  /** Desmarcou o check: tira o último uso de cada produto que veio dele naquele dia (sem Lixeira: é só um número). */
  const unregisterUses = (productIds: string[], date: string, routineBlockId: string) => {
    for (const pid of productIds) {
      const last = uses.filter((u) => u.productId === pid && u.date === date && u.routineBlockId === routineBlockId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      if (last) enqueue('beauty_uses', 'remove', last.id, { ...last, deletedAt: nowISO() })
    }
  }

  /**
   * Embalagem nova (reposição): guarda a compra e, se ela disser, termina a anterior no dia dito.
   * Com o valor, a compra entra em Finanças (Despesas variáveis, Beleza), ligada à embalagem para não repetir.
   */
  const addPack = (product: BeautyProduct, data: NewRecord<'beauty_packs'>, finishPrevOn: string | null) => {
    const prev = currentPack(packs.filter((k) => k.productId === product.id))
    if (prev && finishPrevOn) updatePack.mutate({ id: prev.id, patch: { finishedOn: finishPrevOn, openedOn: prev.openedOn ?? null } })
    let expenseId: string | null = null
    if (data.price && data.price > 0) {
      expenseId = insertExpense.mutate({ description: product.name, amount: data.price, date: data.boughtOn ?? todayISO(), category: 'beleza', notes: [product.brand, data.store].filter(Boolean).join(' · ') || null })
      toast({ message: 'Compra lançada em Finanças (Despesas variáveis).' })
    }
    insertPack.mutate({ ...data, productId: product.id, expenseId })
    if (product.status !== 'em_uso') updateProduct.mutate({ id: product.id, patch: { status: 'em_uso' } })
  }

  /** Exclui a embalagem; a compra dela em Finanças vai junto para a Lixeira. */
  const removePack = (k: BeautyPack) => {
    if (k.expenseId) enqueue('fin_expenses', 'remove', k.expenseId, { id: k.expenseId, deletedAt: nowISO() })
    removePackQ.mutate(k, 'Embalagem excluída')
  }

  /** Atividades da rotina ligadas aos cuidados. */
  const beautyBlocks = useMemo(() => blocks.filter((b: RoutineBlock) => !b.onlyDate && !!b.beautyTaskId), [blocks])

  return {
    areas,
    products,
    packs,
    uses,
    tasks,
    blocks,
    logs,
    beautyBlocks,
    stats,
    isLoading: areasQ.isLoading || productsQ.isLoading || tasksQ.isLoading || blocksQ.isLoading,
    blockOf,
    inRoutine: (t: BeautyTask) => !!blockOf(t),
    putOnRoutine,
    takeOffRoutine,
    saveTask,
    applyPlan,
    deleteTask,
    deleteArea,
    registerUses,
    unregisterUses,
    addPack,
    removePack,
    toggle: (blockId: string, date: string, logId: string | null, done: boolean) => toggleRoutine(blockId, date, logId, done),
  }
}

export type Beauty = ReturnType<typeof useBeauty>
