import { useEffect } from 'react'
import { taskProductIds } from '@/domain/beauty'
import { useBeautyUses } from '@/domain/beauty-ask'
import { useBeauty } from './useBeauty'

/**
 * Grava os usos que vêm do check (opção 1A): marcar um cuidado conta 1 uso de cada produto dele; desmarcar tira.
 * Não mostra nada. Produtos descartados ou finalizados não contam.
 */
export function AutoUses() {
  const next = useBeautyUses((s) => s.queue.find((e) => e.beautyTaskId))
  const take = useBeautyUses((s) => s.take)
  const beauty = useBeauty()
  const ready = !beauty.isLoading
  useEffect(() => {
    if (!ready || !next) return
    const task = beauty.tasks.find((t) => t.id === next.beautyTaskId)
    const ids = taskProductIds(task).filter((id) => {
      const p = beauty.products.find((x) => x.id === id)
      return !!p && p.status !== 'descartado' && p.status !== 'finalizado'
    })
    if (ids.length) {
      for (let i = 0; i < Math.abs(next.delta); i++) {
        if (next.delta > 0) beauty.registerUses(ids, next.date, { routineBlockId: next.blockId }, true)
        else beauty.unregisterUses(ids, next.date, next.blockId)
      }
    }
    take(next.key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, next?.key])
  return null
}
