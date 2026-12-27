import { useState, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/design-system/components'
import { speedState, speedSubscribe, startSpeedCheck } from '@/lib/speedcheck'

const useSpeed = () => useSyncExternalStore(speedSubscribe, speedState)

/** Em Configurações › Sobre o aplicativo: começar a medição e copiar o resultado. */
export function SpeedCheck() {
  const qc = useQueryClient()
  const s = useSpeed()
  const [copied, setCopied] = useState(false)
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" disabled={s.running} onClick={() => startSpeedCheck(qc)}>
          {s.running ? `Medindo… ${s.left} s` : 'Começar'}
        </Button>
        {s.result && !s.running && (
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(s.result!)
                setCopied(true)
              } catch {
                setCopied(false)
              }
            }}
          >
            {copied ? 'Copiado' : 'Copiar resultado'}
          </Button>
        )}
      </div>
      {s.result && !s.running && (
        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-surface-2 p-3 text-xs" aria-label="Resultado da medição">
          {s.result}
        </pre>
      )}
    </>
  )
}

/** Pílula no topo enquanto mede, em qualquer página. */
export function SpeedCheckBadge() {
  const s = useSpeed()
  if (!s.running) return null
  return (
    <div className="speed-badge" role="status">
      Medindo a lentidão… {s.left} s
    </div>
  )
}
