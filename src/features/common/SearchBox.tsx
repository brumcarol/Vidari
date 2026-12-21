import { useEffect, useSyncExternalStore } from 'react'
import { Search } from 'lucide-react'

// quantas buscas da página estão na tela: com uma, as tabelas Notion não mostram a busca delas (nada de 2 buscas)
let boxes = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f))
/** Já tem a busca da página na tela? */
export const usePageHasSearch = () => useSyncExternalStore(subscribe, () => boxes > 0)

/** A caixinha de busca de todas as páginas (acha qualquer coisa escrita: título, notas, direção, endereço...). */
export function SearchBox({ value, onChange, label, className = '', placeholder = 'Buscar' }: { value: string; onChange: (v: string) => void; label: string; className?: string; placeholder?: string }) {
  useEffect(() => {
    boxes++
    emit()
    return () => {
      boxes--
      emit()
    }
  }, [])
  return (
    <label className={`inspo-search ${className}`}>
      <Search className="h-4 w-4 text-muted" aria-hidden />
      <input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
