import { Plus, X } from 'lucide-react'
import { Button } from '@/design-system/components'

export type NamedLink = { label: string; url: string }

/** Lista de links com nome (Goodreads, Skoob, onde comprei…): uma linha para cada, com o nome e o endereço. */
export function LinkListField({ label, value, onChange, max = 12 }: { label: string; value: NamedLink[]; onChange: (v: NamedLink[]) => void; max?: number }) {
  const set = (i: number, p: Partial<NamedLink>) => onChange(value.map((l, j) => (j === i ? { ...l, ...p } : l)))
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="field-label mb-1">{label}</legend>
      {value.map((l, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,.8fr)_minmax(0,1.4fr)_auto] items-center gap-2">
          <input className="input input-sm" aria-label={`Nome do link ${i + 1}`} placeholder="ex.: Skoob" value={l.label} maxLength={80} onChange={(e) => set(i, { label: e.target.value })} />
          <input className="input input-sm" aria-label={`Endereço do link ${i + 1}`} inputMode="url" placeholder="https://" value={l.url} maxLength={2000} onChange={(e) => set(i, { url: e.target.value })} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar o link ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <X aria-hidden />
          </button>
        </div>
      ))}
      {value.length < max && (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => onChange([...value, { label: '', url: '' }])}>
          <Plus /> Link
        </Button>
      )}
    </fieldset>
  )
}

/** Limpa a lista antes de salvar: tira as linhas vazias; sem nome, usa o site. Devolve o erro, se um endereço não for http(s). */
export function cleanLinks(v: NamedLink[]): { links: NamedLink[]; error: string | null } {
  const links: NamedLink[] = []
  for (const l of v) {
    const url = l.url.trim()
    if (!url && !l.label.trim()) continue
    if (!/^https?:\/\/\S+$/i.test(url)) return { links, error: `O link “${l.label.trim() || url}” precisa começar com https://` }
    let host = url
    try {
      host = new URL(url).hostname.replace(/^www\./, '')
    } catch {
      return { links, error: `O link “${l.label.trim() || url}” não parece um endereço.` }
    }
    links.push({ label: (l.label.trim() || host).slice(0, 80), url })
  }
  return { links, error: null }
}
