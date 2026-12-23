import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Pencil } from 'lucide-react'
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

/** O menu “Categoria: Todas ▾”: escolher a categoria; “Editar categorias…” deixa tocar numa para editar; “+ Nova categoria”. */
export function CategoryMenu({ cats, value, onChange, onEdit, onNew, counts, select, manage }: { /** só para editar e criar (as categorias já aparecem como botões na página) */ manage?: boolean; /** o botão igual ao “Todos os pilares” */ select?: boolean; cats: Category[]; value: string; onChange: (id: string) => void; onEdit: (c: Category) => void; onNew: () => void; counts: Record<string, number> }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(!!manage)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  const current = cats.find((c) => c.id === value)
  const pick = (c: Category | null) => {
    if (editing && c) onEdit(c)
    else onChange(c?.id ?? 'tudo')
    setOpen(false)
    setEditing(!!manage)
  }
  return (
    <div className="card-menu wish-cat-menu" ref={ref}>
      {manage ? (
        <button type="button" className="select-sm is-menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          Editar categorias <ChevronDown aria-hidden className="h-3.5 w-3.5" />
        </button>
      ) : select ? (
        <button type="button" className="select-sm is-menu" aria-expanded={open} aria-label={`Categoria: ${current?.name ?? 'todas'}`} onClick={() => setOpen(!open)}>
          {current && <i className="cat-dot" style={{ '--c': current.color } as React.CSSProperties} aria-hidden />}
          {current?.name ?? 'Todas as categorias'} <ChevronDown aria-hidden className="h-3.5 w-3.5" />
        </button>
      ) : (
        <button type="button" className="chip chip-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          {current && <i className="cat-dot" style={{ '--c': current.color } as React.CSSProperties} aria-hidden />}
          Categoria: <b>{current?.name ?? 'Todas'}</b> <ChevronDown aria-hidden className="h-3.5 w-3.5" />
        </button>
      )}
      {open && (
        <div className="card-menu-pop wish-cat-pop" style={{ left: 0, right: 'auto' }}>
          <PillGroup active={editing ? '' : value} className="flex w-full flex-col gap-0.5" role="group" aria-label="Categorias">
            {!editing && (
              <button type="button" className="wish-cat-opt" aria-pressed={value === 'tudo'} onClick={() => pick(null)}>
                Todas
              </button>
            )}
            {cats.map((c) => (
              <button key={c.id} type="button" className="wish-cat-opt" style={{ '--c': c.color } as React.CSSProperties} aria-pressed={!editing && value === c.id} onClick={() => pick(c)} aria-label={editing ? `Editar a categoria ${c.name}` : undefined}>
                <i className="cat-dot" aria-hidden /> {c.name}
                {editing ? <Pencil aria-hidden className="ml-auto h-3.5 w-3.5" /> : counts[c.id] ? <small className="ml-auto text-muted">{counts[c.id]}</small> : null}
              </button>
            ))}
          </PillGroup>
          <hr className="wish-cat-sep" />
          {!manage && (
            <button type="button" className="card-menu-item" aria-pressed={editing} onClick={() => setEditing(!editing)}>
              {editing ? 'Pronto' : '✎ Editar categorias…'}
            </button>
          )}
          <button
            type="button"
            className="card-menu-item"
            onClick={() => {
              setOpen(false)
              onNew()
            }}
          >
            + Nova categoria
          </button>
        </div>
      )}
    </div>
  )
}
