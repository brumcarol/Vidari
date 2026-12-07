import { useState } from 'react'
import { Button, ColorField, Dialog, TextField, PillGroup } from '@/design-system/components'
import { DuoIcon } from '@/design-system/icons/Icon'
import { IconPicker } from '../settings/DecorPanels'

export type Category = { id: string; name: string; color: string; icon?: string }

/**
 * Criar ou editar uma categoria (Wishlist, Explorar): nome, cor e, se `withIcon`, o símbolo.
 * `onDelete` some quando a categoria não pode ser excluída (as que já vêm prontas).
 */
export function CategoryDialog({
  open,
  cat,
  eyebrow,
  withIcon = false,
  taken,
  onSave,
  onDelete,
  onClose,
}: {
  open: boolean
  cat: Category | null
  eyebrow: string
  withIcon?: boolean
  /** nomes que já existem (para não repetir) */
  taken: string[]
  onSave: (c: Omit<Category, 'id'>) => void
  onDelete?: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={cat ? `Editar categoria: ${cat.name}` : 'Nova categoria'} eyebrow={eyebrow}>
      {open && <Form key={cat?.id ?? 'nova'} cat={cat} withIcon={withIcon} taken={taken} onSave={onSave} onDelete={onDelete} onClose={onClose} />}
    </Dialog>
  )
}

function Form({ cat, withIcon, taken, onSave, onDelete, onClose }: { cat: Category | null; withIcon: boolean; taken: string[]; onSave: (c: Omit<Category, 'id'>) => void; onDelete?: () => void; onClose: () => void }) {
  const [name, setName] = useState(cat?.name ?? '')
  const [color, setColor] = useState(cat?.color ?? '#8b6bb8')
  const [icon, setIcon] = useState(cat?.icon ?? 'tag')
  const [pickIcon, setPickIcon] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome à categoria.')
    if (taken.some((t) => t.toLowerCase() === n.toLowerCase() && t.toLowerCase() !== cat?.name.toLowerCase())) return setError('Já existe uma categoria com esse nome.')
    onSave({ name: n, color, ...(withIcon ? { icon } : {}) })
    onClose()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex items-end gap-3">
        {withIcon && (
          <button type="button" className="cat-icon-btn" style={{ '--c': color } as React.CSSProperties} aria-label="Escolher o símbolo" aria-expanded={pickIcon} onClick={() => setPickIcon((v) => !v)}>
            <DuoIcon name={icon} color={color} size="lg" />
          </button>
        )}
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus={!cat} required className="flex-1" />
      </div>
      {withIcon && pickIcon && (
        <IconPicker
          value={icon}
          color={color}
          onPick={(n) => {
            setIcon(n)
            setPickIcon(false)
          }}
        />
      )}
      <ColorField label="Cor" value={color} onChange={(c) => c && setColor(c)} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {cat && onDelete && (
          <Button
            variant="ghost"
            className="mr-auto !text-[color:var(--v-status-atrasado)]"
            onClick={() => {
              if (!confirm) return setConfirm(true)
              onDelete()
              onClose()
            }}
          >
            {confirm ? 'Tocar de novo para excluir' : 'Excluir categoria'}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">{cat ? 'Salvar' : 'Criar categoria'}</Button>
      </div>
    </form>
  )
}

/** Fileira de filtros por categoria: Tudo, cada categoria com a bolinha da cor (lápis para editar) e "+ categoria". */
export function CategoryChips({ label, cats, value, onChange, onEdit, onNew, counts }: { label: string; cats: Category[]; value: string; onChange: (id: string) => void; onEdit: (c: Category) => void; onNew: () => void; counts?: Record<string, number> }) {
  return (
    <PillGroup active={value} className="cat-chips" role="group" aria-label={label}>
      <button type="button" className="chip" aria-pressed={value === 'tudo'} onClick={() => onChange('tudo')}>
        Tudo
      </button>
      {cats.map((c) => (
        <span key={c.id} className="cat-chip" style={{ '--c': c.color } as React.CSSProperties}>
          <button type="button" className="chip cat-chip-main" aria-pressed={value === c.id} onClick={() => onChange(c.id)}>
            {c.icon ? <DuoIcon name={c.icon} color={value === c.id ? '#fff' : c.color} size="sm" /> : <i className="cat-dot" aria-hidden />}
            {c.name}
            {counts?.[c.id] ? <small>{counts[c.id]}</small> : null}
          </button>
          <button type="button" className="cat-chip-edit" aria-label={`Editar a categoria ${c.name}`} title="Editar" onClick={() => onEdit(c)}>
            ✎
          </button>
        </span>
      ))}
      <button type="button" className="chip chip-dashed" onClick={onNew}>
        + categoria
      </button>
    </PillGroup>
  )
}
