import { useRegisterSW } from 'virtual:pwa-register/react'
import { X } from 'lucide-react'

/** Avisa quando uma nova versão do VIDARI está disponível (PWA): pílula pequena no topo, no meio (escolha de 06/12/2026). */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return <UpdatePill onUpdate={() => void updateServiceWorker(true)} onLater={() => setNeedRefresh(false)} />
}

export function UpdatePill({ onUpdate, onLater }: { onUpdate: () => void; onLater: () => void }) {
  return (
    <div role="alert" className="update-pill">
      <span className="update-pill-dot" aria-hidden="true" />
      <span className="update-pill-text">Versão nova pronta</span>
      <button type="button" className="update-pill-go" onClick={onUpdate}>
        Atualizar
      </button>
      <button type="button" className="update-pill-x" onClick={onLater} aria-label="Depois" title="Depois">
        <X aria-hidden="true" />
      </button>
    </div>
  )
}
