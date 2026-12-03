import { createContext, useContext } from 'react'
import { useCollection } from '@/data/hooks'
import { ORNAMENTS, type OrnamentName } from './ornaments'
import { cn } from '@/lib/cn'

/** Página atual (para os ornamentos escolhidos por página). */
export const PageKeyContext = createContext<string | null>(null)
export const usePageKey = () => useContext(PageKeyContext)

export const CUSTOM_PREFIX = 'custom:'
export const NO_ORNAMENT = 'none'

/** Desenha um ornamento pelo valor salvo: id da coleção, "custom:<id>" (enviado por ela) ou "none". */
export function OrnamentView({ value, className, level = 'subtle' }: { value: string; className?: string; level?: 'subtle' | 'rich' }) {
  const custom = useCollection('custom_ornaments')
  if (!value || value === NO_ORNAMENT) return null
  if (value.startsWith(CUSTOM_PREFIX)) {
    const o = custom.data?.find((c) => c.id === value.slice(CUSTOM_PREFIX.length) && !c.deletedAt)
    return o ? <img src={o.dataUrl} alt="" aria-hidden="true" className={cn('orn object-contain', className)} draggable={false} /> : null
  }
  const C = ORNAMENTS[value as OrnamentName]
  return C ? <C level={level} className={className} /> : null
}
