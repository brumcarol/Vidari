import { useMemo, useState } from 'react'
import { PAGES, pageByKey } from '@/config/navigation'
import { Button, Dialog } from '@/design-system/components'
import { findConflicts } from '@/design-system/theme/engine'
import type { AppearanceLayer, SaveScope } from '@/design-system/theme/types'
import { TOKEN_MAP, type TokenValues } from '@/design-system/tokens/definitions'

type Mode = 'all' | 'current' | 'one' | 'many'

/** Pergunta ONDE aplicar a alteração e protege as exceções por página. */
export function SaveAppearanceDialog({
  open, onOpenChange, changes, layers, currentPage, onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  changes: TokenValues
  layers: AppearanceLayer[]
  currentPage: string | null
  onConfirm: (scope: SaveScope, onConflict: 'keep' | 'replace') => Promise<void>
}) {
  const [mode, setMode] = useState<Mode>('all')
  const [one, setOne] = useState(currentPage ?? 'dashboard')
  const [many, setMany] = useState<string[]>(currentPage ? [currentPage] : [])
  const [onConflict, setOnConflict] = useState<'keep' | 'replace'>('keep')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const scope: SaveScope = useMemo(() => {
    if (mode === 'all') return { mode: 'global' }
    if (mode === 'current') return { mode: 'pages', pages: currentPage ? [currentPage] : [] }
    if (mode === 'one') return { mode: 'pages', pages: [one] }
    return { mode: 'pages', pages: many }
  }, [mode, currentPage, one, many])
  const conflicts = findConflicts(layers, changes, scope)
  const count = Object.keys(changes).length
  const invalid = scope.mode === 'pages' && scope.pages.length === 0

  const opt = (m: Mode, label: string, disabled = false) => (
    <label className={`flex items-center gap-2.5 py-1 text-sm ${disabled ? 'opacity-50' : ''}`}>
      <input type="radio" name="scope" checked={mode === m} disabled={disabled} onChange={() => setMode(m)} className="accent-[var(--v-brand)]" />
      {label}
    </label>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Onde aplicar?" description={`${count} ${count === 1 ? 'alteração' : 'alterações'} de aparência.`}>
      <fieldset className="m-0 border-0 p-0">
        <legend className="sr-only">Escopo</legend>
        {opt('all', 'Todas as páginas')}
        {opt('current', currentPage ? `Somente a página atual (${pageByKey(currentPage)?.label})` : 'Somente a página atual', !currentPage)}
        {opt('one', 'Uma página específica')}
        {mode === 'one' && (
          <select className="input mb-2 ml-6 w-[calc(100%-1.5rem)]" value={one} onChange={(e) => setOne(e.target.value)} aria-label="Página">
            {PAGES.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        {opt('many', 'Várias páginas')}
        {mode === 'many' && (
          <div className="mb-2 ml-6 grid max-h-48 grid-cols-2 gap-x-3 overflow-auto rounded-md border border-line p-2 text-sm">
            {PAGES.map((p) => (
              <label key={p.key} className="flex items-center gap-2 py-0.5">
                <input
                  type="checkbox"
                  checked={many.includes(p.key)}
                  onChange={(e) => setMany(e.target.checked ? [...many, p.key] : many.filter((k) => k !== p.key))}
                  className="accent-[var(--v-brand)]"
                />
                {p.label}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {conflicts.length > 0 && (
        <div className="mt-3 rounded-md border border-line bg-surface-2 p-3 text-sm">
          <p className="m-0 mb-1 font-semibold">
            {conflicts.length} {conflicts.length === 1 ? 'página tem' : 'páginas têm'} personalização própria para estes itens:
          </p>
          <ul className="m-0 mb-2 pl-4 text-muted">
            {conflicts.map((c) => (
              <li key={c.pageKey}>
                {pageByKey(c.pageKey)?.label ?? c.pageKey}: {c.keys.map((k) => TOKEN_MAP.get(k)?.label ?? k).join(', ')}
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 py-0.5">
            <input type="radio" name="conflict" checked={onConflict === 'keep'} onChange={() => setOnConflict('keep')} className="accent-[var(--v-brand)]" />
            Manter as personalizações dessas páginas
          </label>
          <label className="flex items-center gap-2 py-0.5">
            <input type="radio" name="conflict" checked={onConflict === 'replace'} onChange={() => setOnConflict('replace')} className="accent-[var(--v-brand)]" />
            Substituir também nessas páginas
          </label>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-[color:var(--v-status-atrasado)]">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button
          disabled={invalid || saving}
          onClick={async () => {
            setSaving(true)
            setError(null)
            try {
              await onConfirm(scope, onConflict)
              onOpenChange(false)
            } catch {
              setError('Não foi possível salvar. Tente novamente.')
            } finally {
              setSaving(false)
            }
          }}
        >
          {saving ? 'Salvando…' : 'Aplicar'}
        </Button>
      </div>
    </Dialog>
  )
}
