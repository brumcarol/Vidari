import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/design-system/components'

/** Avisa quando uma nova versão do VIDARI está disponível (PWA). */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div role="alert" className="card fixed bottom-24 right-4 z-50 flex max-w-sm items-center gap-3 shadow-lg tablet:bottom-4">
      <p className="m-0 flex-1 text-sm">Nova versão do VIDARI disponível.</p>
      <Button size="sm" variant="secondary" onClick={() => setNeedRefresh(false)}>
        Depois
      </Button>
      <Button size="sm" onClick={() => void updateServiceWorker(true)}>
        Atualizar
      </Button>
    </div>
  )
}
