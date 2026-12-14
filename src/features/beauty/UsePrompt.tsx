import { useEffect } from 'react'
import { Dialog } from '@/design-system/components'
import { careProductIds } from '@/domain/beauty'
import { useBeautyAsk } from '@/domain/beauty-ask'
import { UsePromptForm } from './dialogs'
import { useBeauty } from './useBeauty'

/** A janelinha "Registrar o uso destes produtos?" (aberta depois do check de uma tarefa ou etapa de beleza). */
export function UsePrompt() {
  const { ask, close } = useBeautyAsk()
  const beauty = useBeauty()
  const careIds = ask ? [...new Set([...ask.careIds, ...(ask.beautyTaskId ? [beauty.tasks.find((t) => t.id === ask.beautyTaskId)?.careId] : [])].filter((x): x is string => !!x))] : []
  const used = ask ? beauty.uses.filter((u) => u.date === ask.date && u.routineBlockId === ask.blockId).map((u) => u.productId) : []
  const ids = [...new Set(careIds.flatMap((id) => careProductIds(beauty.careOf(id))))].filter((id) => {
    const p = beauty.products.find((x) => x.id === id)
    return !!p && p.status !== 'descartado' && p.status !== 'finalizado' && !used.includes(id)
  })
  const ready = !!ask && !beauty.isLoading
  // nada para perguntar (cuidado sem produto, ou os usos deste dia já registrados): fecha sem mostrar
  useEffect(() => {
    if (ready && !ids.length) close()
  }, [ready, ids.length, close])
  if (!ask || !ready || !ids.length) return null
  return (
    <Dialog open onOpenChange={(o) => !o && close()} title="Registrar o uso destes produtos?" eyebrow={careIds.map((id) => beauty.careOf(id)?.title).filter(Boolean).join(' · ')} accent="var(--v-pillar-beleza, #c23e74)">
      <UsePromptForm
        key={`${ask.blockId}-${ask.date}-${ids.join()}`}
        beauty={beauty}
        productIds={ids}
        onSkip={close}
        onConfirm={(chosen) => {
          beauty.registerUses(chosen, ask.date, { careId: careIds[0] ?? null, routineBlockId: ask.blockId })
          close()
        }}
      />
    </Dialog>
  )
}
