import { useId, useState } from 'react'
import { X } from 'lucide-react'

/**
 * Etiquetas "ingrediente": cada valor vira uma bolinha redonda; digite e aperte Enter (ou vírgula) para
 * adicionar, toque no × para tirar. Com `onOpen`, tocar na etiqueta abre a edição dela (texto, cor…).
 */
export function TagInput({ label, values, onChange, placeholder = '+ escreva e Enter', suggestions, colorOf, onOpen, max = 60, maxLength = 120, hideLabel = false }: {
  label: string
  values: string[]
  onChange: (v: string[]) => void
  placeholder?: string
  suggestions?: string[]
  colorOf?: (v: string) => string | null | undefined
  onOpen?: (v: string) => void
  max?: number
  maxLength?: number
  hideLabel?: boolean
}) {
  const id = useId()
  const [draft, setDraft] = useState('')
  const add = (raw: string) => {
    const t = raw.trim().replace(/\s+/g, ' ').slice(0, maxLength)
    setDraft('')
    if (!t || values.some((v) => v.toLowerCase() === t.toLowerCase()) || values.length >= max) return
    onChange([...values, t])
  }
  const left = (suggestions ?? []).filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()))
  return (
    <div className="tag-input">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'field-label'}>
        {label}
      </label>
      <ul className="tag-list" aria-label={label}>
        {values.map((v) => {
          const c = colorOf?.(v)
          return (
            <li key={v} className="tag-chip" style={c ? ({ '--c': c } as React.CSSProperties) : undefined}>
              {c && <i className="tag-dot" aria-hidden="true" />}
              {onOpen ? (
                <button type="button" className="tag-chip-text" onClick={() => onOpen(v)} aria-label={`Editar ${v}`}>
                  {v}
                </button>
              ) : (
                <span className="tag-chip-text">{v}</span>
              )}
              <button type="button" className="tag-chip-x" aria-label={`Tirar ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}>
                <X aria-hidden="true" />
              </button>
            </li>
          )
        })}
        <li className="tag-new">
          <input
            id={id}
            value={draft}
            placeholder={placeholder}
            maxLength={maxLength}
            list={left.length ? `${id}-s` : undefined}
            onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value.slice(0, -1)) : setDraft(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add(draft)
              } else if (e.key === 'Backspace' && !draft && values.length) onChange(values.slice(0, -1))
            }}
            onBlur={() => draft.trim() && add(draft)}
          />
          {left.length > 0 && (
            <datalist id={`${id}-s`}>
              {left.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          )}
        </li>
      </ul>
    </div>
  )
}

/** Guarda etiquetas num campo de texto antigo (separadas por vírgula). */
export const tagsFromText = (s: string | null | undefined): string[] => (s ?? '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)
export const tagsToText = (v: string[]): string | null => (v.length ? v.join(', ') : null)
