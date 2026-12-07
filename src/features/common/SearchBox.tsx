import { Search } from 'lucide-react'

/** A caixinha de busca de todas as páginas (acha qualquer coisa escrita: título, notas, direção, endereço...). */
export function SearchBox({ value, onChange, label, className = '' }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <label className={`inspo-search ${className}`}>
      <Search className="h-4 w-4 text-muted" aria-hidden />
      <input type="search" aria-label={label} placeholder="Buscar" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
