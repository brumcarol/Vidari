import { useEffect, useState } from 'react'
import { AlertTriangle, Check, CloudOff, Loader2 } from 'lucide-react'
import { discardFailed, retryFailed, useWriteQueue } from '@/data/write-queue'
import { cn } from '@/lib/cn'

/**
 * Indicador de salvamento sempre visível:
 * Salvando… · Salvo · Sem conexão (N aguardando) · Erro ao salvar (tentar de novo).
 */
export function SaveStatus() {
  const { queue, failed, offline, typing, lastSavedAt } = useWriteQueue()
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30_000)
    return () => clearInterval(t)
  }, [])
  const [showFailed, setShowFailed] = useState(false)

  let state: 'error' | 'offline' | 'saving' | 'saved' | 'idle' = 'idle'
  if (failed.length) state = 'error'
  else if (offline && queue.length) state = 'offline'
  else if (queue.length || typing) state = 'saving'
  else if (lastSavedAt) state = 'saved'

  if (state === 'idle') return null
  const label = {
    error: `Erro ao salvar ${failed.length === 1 ? '1 alteração' : `${failed.length} alterações`}`,
    offline: `Sem conexão · ${queue.length} ${queue.length === 1 ? 'alteração aguardando' : 'alterações aguardando'}`,
    saving: 'Salvando…',
    saved: 'Salvo',
  }[state]
  const Icon = { error: AlertTriangle, offline: CloudOff, saving: Loader2, saved: Check }[state]

  return (
    <div className="relative">
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm',
          state === 'error' && 'border-transparent bg-[color:var(--v-status-atrasado)] text-[color:var(--v-on-solid)]',
          state === 'offline' && 'border-[color:color-mix(in_srgb,var(--v-status-pendente)_50%,transparent)] bg-surface text-ink',
          (state === 'saving' || state === 'saved') && 'border-line bg-surface text-muted',
        )}
      >
        <Icon className={cn('h-3.5 w-3.5', state === 'saving' && 'animate-spin', state === 'saved' && 'text-[color:var(--v-status-concluido)]')} aria-hidden="true" />
        <span>{label}</span>
        {state === 'error' && (
          <>
            <button type="button" className="ml-1 cursor-pointer border-0 bg-transparent p-0 font-bold text-[color:var(--v-on-solid)] underline" onClick={retryFailed}>
              Tentar de novo
            </button>
            <button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-[color:var(--v-on-solid)] opacity-80 underline" onClick={() => setShowFailed((v) => !v)}>
              Detalhes
            </button>
          </>
        )}
      </div>
      {state === 'error' && showFailed && (
        <div className="card absolute right-0 top-9 z-50 w-72 text-xs shadow-lg">
          <ul className="m-0 mb-2 list-none p-0">
            {failed.map((f) => (
              <li key={f.opId} className="border-t border-line py-1.5 first:border-0">
                {f.error}
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { discardFailed(); setShowFailed(false) }}>
            Descartar estas alterações
          </button>
        </div>
      )}
    </div>
  )
}
