import { useState, type CSSProperties, type ReactNode } from 'react'
import { Check, Heart, Pencil, Plus, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { NoteLine } from '@/domain/entities'
import { line } from '@/domain/central'
import { PageHeader } from '../common/PageHeader'
import './central.css'

/** A moldura das páginas da central: cabeçalho e a cor da página. */
export function CentralPage({ pageKey, color, children }: { pageKey: string; color: string; children: ReactNode }) {
  return (
    <>
      <PageHeader page={pageByKey(pageKey)!} />
      <div className="ce mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36" style={{ '--c': color } as CSSProperties}>
        {children}
      </div>
    </>
  )
}
export function CheckBox({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} className="ce-ck" onClick={() => onChange(!on)}>
      <Check aria-hidden strokeWidth={3} />
    </button>
  )
}
export function FavBtn({ on, name, onChange }: { on: boolean; name: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="ce-ic is-fav" aria-pressed={on} aria-label={on ? `Tirar ${name} dos favoritos` : `Favoritar ${name}`} onClick={() => onChange(!on)}>
      <Heart aria-hidden />
    </button>
  )
}
export function PencilBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="ce-ic" aria-label={label} title="Editar" onClick={onClick}>
      <Pencil aria-hidden />
    </button>
  )
}
export function XBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="ce-ic is-x" aria-label={label} onClick={onClick}>
      <X aria-hidden />
    </button>
  )
}
/** A linha de acrescentar: escreve, Enter, e já pode escrever a próxima. */
export function AddRow({ label, onAdd, max = 300 }: { label: string; onAdd: (t: string) => void; max?: number }) {
  const [v, setV] = useState('')
  return (
    <form
      className="ce-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!v.trim()) return
        onAdd(v.trim())
        setV('')
      }}
    >
      <input value={v} maxLength={max} placeholder={label} aria-label={label} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="ce-b" aria-label={`Adicionar: ${label.toLowerCase()}`}>
        <Plus aria-hidden />
      </button>
    </form>
  )
}
/** Um texto que vira campo quando ela toca nele. Vazio volta ao que era (para tirar, tem o ×). */
export function EditText({ value, onSave, className = 'ce-t', sub, max = 1000 }: { value: string; onSave: (t: string) => void; className?: string; sub?: ReactNode; max?: number }) {
  const [draft, setDraft] = useState<string | null>(null)
  if (draft === null)
    return (
      <button type="button" className={className} title="Tocar para editar" onClick={() => setDraft(value)}>
        {value}
        {sub && <small>{sub}</small>}
      </button>
    )
  const end = () => {
    if (draft.trim() && draft.trim() !== value) onSave(draft.trim())
    setDraft(null)
  }
  return <input className="ce-line" autoFocus aria-label={`Editar ${value}`} value={draft} maxLength={max} onChange={(e) => setDraft(e.target.value)} onBlur={end} onKeyDown={(e) => (e.key === 'Enter' ? end() : e.key === 'Escape' ? setDraft(null) : undefined)} />
}
/** Uma lista simples de anotações: bolinha (ou caixinha), texto que se edita no lugar, × e a linha de acrescentar. */
export function Lines({ label, items, onChange, add, checks }: { label: string; items: NoteLine[]; onChange: (v: NoteLine[]) => void; add: string; checks?: boolean }) {
  const set = (id: string, p: Partial<NoteLine>) => onChange(items.map((x) => (x.id === id ? { ...x, ...p } : x)))
  return (
    <>
      {items.length > 0 && (
        <ul className="ce-li" aria-label={label}>
          {items.map((x) => (
            <li key={x.id}>
              {checks ? <CheckBox on={!!x.done} label={x.t} onChange={(done) => set(x.id, { done })} /> : <i className="ce-dot" aria-hidden />}
              <EditText value={x.t} className={x.done ? 'ce-t is-done' : 'ce-t'} onSave={(t) => set(x.id, { t })} />
              <XBtn label={`Tirar: ${x.t}`} onClick={() => onChange(items.filter((y) => y.id !== x.id))} />
            </li>
          ))}
        </ul>
      )}
      <AddRow label={add} onAdd={(t) => onChange([...items, line(t)])} />
    </>
  )
}
