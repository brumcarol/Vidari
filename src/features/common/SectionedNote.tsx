import { useRef, useState } from 'react'
import { usePreference } from '../prefs/usePreference'
import { Panel } from '../item/ItemShell'
import { Plus, Trash2 } from 'lucide-react'
import { joinSections, splitSections, type TextSection } from '@/domain/sections'
import { cn } from '@/lib/cn'

/**
 * Notas com seções (como os cadernos dos países): chips para pular de seção e “+ Seção”.
 * Guarda tudo no mesmo texto de antes (cada seção começa com “## Título”); salva quando você sai do campo.
 */
export function SectionedNote({ label, initial, onSave, maxLength = 20000, placeholder = 'Escreva aqui… (salva quando você sai do campo)' }: { label: string; initial: string; onSave: (v: string) => void; maxLength?: number; placeholder?: string }) {
  const [draft, setDraft] = useState<TextSection[] | null>(null)
  const [active, setActive] = useState(0)
  const titleRef = useRef<HTMLInputElement>(null)
  const list = draft ?? splitSections(initial)
  const idx = Math.min(active, list.length - 1)
  const cur = list[idx] ?? { title: '', body: '' }
  const many = list.length > 1 || !!cur.title

  const change = (next: TextSection[]) => setDraft(next)
  const patch = (p: Partial<TextSection>) => change(list.map((s, i) => (i === idx ? { ...s, ...p } : s)))
  const save = (next = list) => {
    if (draft === null && next === list) return
    const text = joinSections(next).slice(0, maxLength)
    if (text !== initial.trim()) onSave(text)
  }
  const add = () => {
    const next = [...list, { title: 'Nova seção', body: '' }]
    change(next)
    setActive(next.length - 1)
    save(next)
    requestAnimationFrame(() => titleRef.current?.select())
  }
  const remove = () => {
    if (cur.body.trim() && !confirm(`Apagar a seção “${cur.title || 'Geral'}” e o texto dela?`)) return
    const next = list.filter((_, i) => i !== idx)
    const safe = next.length ? next : [{ title: '', body: '' }]
    change(safe)
    setActive(Math.max(0, idx - 1))
    save(safe)
  }

  return (
    <div className="snote">
      <div className="snote-bar" role="group" aria-label="Seções destas notas">
        {many &&
          list.map((s, i) => (
            <button key={i} type="button" className={cn('es-chip', i === idx && 'is-on')} aria-pressed={i === idx} onClick={() => setActive(i)}>
              {s.title || 'Geral'}
            </button>
          ))}
        <button type="button" className="es-chip is-add" onClick={add}>
          <Plus className="h-3.5 w-3.5" /> Seção
        </button>
      </div>
      {cur.title && (
        <div className="snote-head">
          <input ref={titleRef} className="snote-title" aria-label="Nome da seção" value={cur.title} maxLength={80} onChange={(e) => patch({ title: e.target.value })} onBlur={() => save()} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Apagar a seção ${cur.title}`} onClick={remove}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
      <textarea className="item-notes" aria-label={cur.title ? `${label}: ${cur.title}` : label} placeholder={placeholder} value={cur.body} onChange={(e) => patch({ body: e.target.value })} onBlur={() => save()} />
    </div>
  )
}

/** Notas com seções guardadas numa preferência própria (para coisas que não têm campo de notas no banco: livro, filme, série, hobby). */
export function PrefNotes({ prefKey, label = 'Notas' }: { prefKey: string; label?: string }) {
  const pref = usePreference<{ text: string }>(prefKey, { text: '' })
  return (
    <Panel title={label}>
      <SectionedNote label={label} initial={pref.value.text} onSave={(text) => pref.save({ text })} />
    </Panel>
  )
}
