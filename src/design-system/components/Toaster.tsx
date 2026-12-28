import { useEffect } from 'react'
import { create } from 'zustand'
import { X } from 'lucide-react'
import { newId } from '@/lib/id'

/** Avisos rápidos com ação opcional (ex.: "Desfazer"). */
interface Toast {
  id: string
  message: string
  action?: { label: string; onClick: () => void }
  tone?: 'default' | 'error'
  duration?: number
}

const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }))

export function toast(t: Omit<Toast, 'id'>) {
  const id = newId()
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }))
  return id
}
export const dismissToast = (id: string) => useToasts.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))

export function Toaster() {
  const toasts = useToasts((s) => s.toasts)
  return (
    <div
      // no celular fica acima da barra inferior e do botão de captura rápida
      className="toasts pointer-events-none fixed inset-x-0 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 tablet:bottom-[5.5rem] tablet:items-end"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} />
      ))}
    </div>
  )
}

function ToastItem({ t }: { t: Toast }) {
  useEffect(() => {
    const timer = setTimeout(() => dismissToast(t.id), t.duration ?? 8000)
    return () => clearTimeout(timer)
  }, [t])
  return (
    <div role="status" className="pointer-events-auto flex max-w-md items-center gap-3 rounded-[var(--v-radius)] bg-ink px-4 py-2.5 text-sm text-bg shadow-lg">
      <span className="flex-1">{t.message}</span>
      {t.action && (
        <button
          type="button"
          className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-[color:color-mix(in_srgb,var(--v-brand)_45%,var(--v-bg))] underline-offset-2 hover:underline"
          onClick={() => {
            t.action!.onClick()
            dismissToast(t.id)
          }}
        >
          {t.action.label}
        </button>
      )}
      <button type="button" aria-label="Fechar aviso" className="cursor-pointer border-0 bg-transparent p-0 text-bg/70" onClick={() => dismissToast(t.id)}>
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
