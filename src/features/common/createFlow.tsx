import { useRef } from 'react'
import { useDialogFlow } from '@/design-system/components/Dialog'
import { toast } from '@/design-system/components/Toaster'
import { usePeek, type PeekKind } from '../item/peek'

/**
 * Os botões novos das janelas de criar (22/12, prévia aprovada): “Criar e abrir” (abre a coisa nova na paginazinha,
 * ou do jeito escolhido no olho) e “+ outro depois” (a janela fica aberta e limpa para o próximo).
 * Uso: `const flow = useCreateFlow('habito')`; no envio, `return flow.after(id, onDone)`; no rodapé, `<FlowAnother flow={flow} />` e `<AndOpenButton flow={flow} />`.
 */
export function useCreateFlow(kind?: PeekKind) {
  const ctx = useDialogFlow()
  const open = usePeek((s) => s.open)
  const andOpen = useRef(false)
  const after = (id: string | null | undefined, onDone: () => void, what = 'Criado') => {
    if (andOpen.current && kind && id) {
      andOpen.current = false
      onDone()
      return open({ tipo: kind, id })
    }
    if (ctx?.another) {
      toast({ message: `${what}. Pode cadastrar o próximo.` })
      return ctx.again()
    }
    onDone()
  }
  return { kind, ctx, andOpen, after }
}
export type CreateFlow = ReturnType<typeof useCreateFlow>

/** “+ outro depois” (fica à esquerda do rodapé). */
export function FlowAnother({ flow }: { flow: CreateFlow }) {
  if (!flow.ctx) return null
  const { another, setAnother } = flow.ctx
  return (
    <label className="form-another mr-auto">
      <input type="checkbox" checked={another} onChange={(e) => setAnother(e.target.checked)} /> criar outro depois
    </label>
  )
}

/** “Criar e abrir”: envia o formulário e abre a coisa nova. */
export function AndOpenButton({ flow }: { flow: CreateFlow }) {
  if (!flow.kind) return null
  return (
    <button type="submit" className="btn btn-secondary" onClick={() => (flow.andOpen.current = true)}>
      Criar e abrir
    </button>
  )
}
