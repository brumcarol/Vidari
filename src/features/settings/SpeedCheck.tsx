import { useState, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Card } from '@/design-system/components'
import { SPEED_SECONDS, speedState, speedSubscribe, startSpeedCheck } from '@/lib/speedcheck'

const useSpeed = () => useSyncExternalStore(speedSubscribe, speedState)

/** Cartão em Sistema › Dados e conta: começar a medição e copiar o resultado. */
export function SpeedCheckCard() {
  const qc = useQueryClient()
  const s = useSpeed()
  const [copied, setCopied] = useState(false)
  return (
    <Card title="Medir lentidão">
      <p className="mt-0 text-sm text-muted">
        Se o app estiver travando: toque em “Começar”, e por {SPEED_SECONDS} segundos use o app do jeito que trava (role as páginas, abra outras). Depois volte aqui e copie o
        resultado. Ele tem só números e o nome das páginas, nada do que você escreveu.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={s.running} onClick={() => startSpeedCheck(qc)}>
          {s.running ? `Medindo… ${s.left} s` : 'Começar'}
        </Button>
        {s.result && !s.running && (
          <Button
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
    </Card>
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
