import { useNavigate } from '@tanstack/react-router'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useAppearanceDraftState } from '@/design-system/theme/hooks'
import { useAppearanceDraft } from '@/design-system/theme/store'

/** “Ver nas páginas”: enquanto ela passeia pelo app com a prévia, esta barra fica embaixo para voltar, desfazer ou salvar. */
export function AppearanceTourBar() {
  const touring = useAppearanceDraft((s) => s.touring)
  return touring ? <TourBar /> : null
}

function TourBar() {
  const navigate = useNavigate()
  const { count, draftPage, commit, reset } = useAppearanceDraftState()
  const back = () => {
    useAppearanceDraft.getState().setTouring(false)
    void navigate({ to: '/sistema', search: { aba: 'aparencia', ...(draftPage ? { pagina: draftPage } : {}) } })
  }
  return (
    <div className="appearance-tour" role="region" aria-label="Prévia da aparência">
      <span>
        Prévia · <b>{count} {count === 1 ? 'mudança' : 'mudanças'}</b>
      </span>
      <Button size="sm" variant="ghost" onClick={back}>
        ‹ Voltar à Aparência
      </Button>
      <Button size="sm" variant="secondary" onClick={() => (reset(), useAppearanceDraft.getState().setDraftPage(null))}>
        Desfazer
      </Button>
      <Button
        size="sm"
        onClick={() => {
          commit()
          useAppearanceDraft.getState().setDraftPage(null)
          toast({ message: 'Aparência salva.' })
        }}
      >
        Salvar
      </Button>
    </div>
  )
}
