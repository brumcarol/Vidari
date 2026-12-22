import { useEffect, useState, type ReactNode } from 'react'
import { useCollection } from '@/data/hooks'

/**
 * Na primeira abertura, a página só aparece depois que as escolhas dela chegaram (visualizações, preferências e aparência):
 * sem isso ela via o jeito padrão por um instante e depois o dela (o “pisca”, 22/12). Sem internet, entra depois de 3 s do mesmo jeito.
 */
export function BootGate({ children }: { children: ReactNode }) {
  const views = useCollection('views')
  const prefs = useCollection('preferences')
  const looks = useCollection('appearance_layers')
  const [late, setLate] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setLate(true), 3000)
    return () => window.clearTimeout(id)
  }, [])
  if (!late && [views, prefs, looks].some((q) => q.isLoading)) return <div className="min-h-svh" aria-busy="true" />
  return children
}
