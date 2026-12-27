import { useState } from 'react'
import { ArrowDown, ArrowUp, Tags, X } from 'lucide-react'
import { Button, ColorField, Dialog } from '@/design-system/components'
import { DuoIcon } from '@/design-system/icons/Icon'
import { newId } from '@/lib/id'
import { IconPicker } from '../settings/DecorPanels'

/** Uma linha do editor. `locked` = já vem pronta e não pode sair; `old` = o nome de antes (para levar junto o que é dela). */
export type CatRow = { id: string; name: string; color?: string; icon?: string; locked?: boolean; old?: string }

/** O mesmo botão de categorias das Compras (28/12), para todas as páginas que têm categorias. */
export const CatsButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="icon-btn" aria-label="Editar categorias" title="Editar categorias" onClick={onClick}>
    <Tags aria-hidden className="h-4 w-4" />
  </button>
)

/** Editar categorias, no jeito das Compras: todas numa lista só, com o nome para escrever ali mesmo; tocar na bolinha abre a cor e o símbolo. */
export function CatsEditor({ page, rows: initial, hint, count, withIcon, canAdd = true, onSave, onClose }: { page: string; rows: CatRow[]; hint?: string; /** o que tem em cada uma ("3 itens") */ count?: (id: string) => string; withIcon?: boolean; canAdd?: boolean; onSave: (rows: CatRow[]) => void; onClose: () => void }) {
  const [rows, setRows] = useState<CatRow[]>(() => initial.map((r) => ({ ...r, old: r.name })))
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const upd = (id: string, p: Partial<CatRow>) => (setError(null), setRows((l) => l.map((r) => (r.id === id ? { ...r, ...p } : r))))
  const move = (i: number, d: number) =>
    setRows((l) => {
      const n = [...l]
      const [x] = n.splice(i, 1)
      n.splice(i + d, 0, x!)
      return n
    })
  const colored = initial.some((r) => r.color)
  const save = () => {
    const ok = rows.map((r) => ({ ...r, name: r.name.trim() || (r.old ?? '') })).filter((r) => r.name)
    const names = ok.map((r) => r.name.toLowerCase())
    const twice = ok.find((r, i) => names.indexOf(r.name.toLowerCase()) !== i)
    if (twice) return setError(`Já existe uma categoria “${twice.name}”.`)
    onSave(ok)
    onClose()
  }
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title="Editar categorias" eyebrow={page}>
      {hint && <p className="m-0 mb-3 text-sm text-muted">{hint}</p>}
      <ul className="bcats ced">
        {rows.map((r, i) => (
          <li key={r.id}>
            {colored && (
              <button type="button" className="ced-dot" style={{ '--c': r.color } as React.CSSProperties} aria-label={`Cor${withIcon ? ' e símbolo' : ''} de ${r.name || 'categoria nova'}`} aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                {withIcon ? <DuoIcon name={r.icon ?? 'tag'} color={r.color ?? '#8b6bb8'} size="sm" /> : <i aria-hidden />}
              </button>
            )}
            <span className="ced-name">
              <input aria-label={`Nome da categoria ${r.old ?? 'nova'}`} value={r.name} maxLength={40} placeholder="Nome da categoria" autoFocus={!r.old} onChange={(e) => upd(r.id, { name: e.target.value })} />
              {r.old && count && <small>{count(r.id)}</small>}
            </span>
            {colored && (
              <>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${r.name}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp aria-hidden className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${r.name}`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown aria-hidden className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            {!r.locked && (
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${r.name}`} title="Tirar" onClick={() => setRows((l) => l.filter((x) => x.id !== r.id))}>
                <X aria-hidden className="h-3.5 w-3.5" />
              </button>
            )}
            {open === r.id && (
              <div className="ced-more">
                <ColorField label={`Cor de ${r.name}`} value={r.color ?? null} onChange={(c) => c && upd(r.id, { color: c })} />
                {withIcon && <IconPicker value={r.icon ?? 'tag'} color={r.color ?? '#8b6bb8'} onPick={(icon) => upd(r.id, { icon })} />}
              </div>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="m-0 mt-2 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {canAdd && (
          <button type="button" className="chip" onClick={() => setRows((l) => [...l, { id: newId().slice(0, 8), name: '', color: colored || !l.length ? '#8b6bb8' : undefined, icon: withIcon ? 'tag' : undefined }])}>
            + Nova categoria
          </button>
        )}
        <span className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save}>Salvar</Button>
        </span>
      </div>
    </Dialog>
  )
}
