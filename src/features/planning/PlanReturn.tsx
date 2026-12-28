import { useNavigate, useRouterState } from '@tanstack/react-router'
import { ArrowLeft, X } from 'lucide-react'
import { usePlanBack } from './data-back'

/** Saiu de uma etapa do Planejamento para uma página: a volta para o mesmo lugar fica à mão. */
export function PlanReturn() {
  const { back, set } = usePlanBack()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  if (!back || path === '/planejamento' || path === '/') return null
  return (
    <div className="pl-return">
      <button type="button" onClick={() => void navigate({ to: '/planejamento', search: back.search } as never)}>
        <ArrowLeft aria-hidden /> Voltar ao planejamento<span>, {back.label}</span>
      </button>
      <button type="button" aria-label="Fechar a volta ao planejamento" onClick={() => set(null)}>
        <X aria-hidden />
      </button>
    </div>
  )
}
