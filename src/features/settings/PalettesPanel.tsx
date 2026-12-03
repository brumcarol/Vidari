import { useState } from 'react'
import { Copy, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { PhotoPaletteDialog } from './PhotoPaletteDialog'
import { Button, Dialog, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { pickPalette, PRESETS } from '@/design-system/tokens/presets'
import type { TokenValues } from '@/design-system/tokens/definitions'

const SWATCH = ['color.bg', 'menu.bg', 'color.brand', 'color.strong', 'color.ornament'] as const

function Swatches({ tokens }: { tokens: TokenValues }) {
  return (
    <span className="mb-2 flex h-8 overflow-hidden rounded" aria-hidden="true">
      {SWATCH.map((k) => (
        <span key={k} className="flex-1" style={{ background: tokens[k] }} />
      ))}
    </span>
  )
}

/**
 * Paletas prontas + paletas próprias. Escolher uma paleta só muda o rascunho
 * (prévia); para gravar, a usuária usa "Aplicar…" e escolhe onde aplicar.
 */
export function PalettesPanel({ current }: { current: TokenValues }) {
  const { setMany, setEditingPalette } = useAppearanceDraft()
  const mine = useCollection('palettes')
  const insert = useInsert('palettes')
  const update = useUpdate('palettes')
  const remove = useRemove('palettes')
  const [naming, setNaming] = useState<null | { mode: 'create' } | { mode: 'rename'; id: string; name: string }>(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const list = [...(mine.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h3 className="mb-1 mt-0 text-sm font-semibold">Paletas prontas</h3>
        <p className="mt-0 text-sm text-muted">Mudam fundo, textos, menu e cards. As cores dos pilares e dos status não mudam. Clique para ver na prévia.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => setMany(p.tokens)} className="cursor-pointer rounded-[var(--v-radius)] border border-line bg-surface p-3 text-left text-ink hover:border-ornament">
              <Swatches tokens={p.tokens} />
              <span className="block text-sm font-semibold">{p.name}</span>
              <span className="block text-xs text-muted">{p.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h3 className="m-0 mr-auto text-sm font-semibold">Minhas paletas</h3>
          <Button size="sm" variant="secondary" onClick={() => setPhotoOpen(true)}>
            <ImagePlus /> Criar a partir de uma foto
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setNaming({ mode: 'create' })}>
            <Plus /> Criar com as cores atuais
          </Button>
        </div>
        <p className="mt-0 text-sm text-muted">Ajuste as cores nas abas Cores gerais, Menu e Cards e salve como uma paleta sua para usar quando quiser.</p>
        {list.length === 0 ? (
          <p className="text-sm text-muted">Você ainda não criou paletas.</p>
        ) : (
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-3 p-0">
            {list.map((p) => (
              <li key={p.id} className="rounded-[var(--v-radius)] border border-line bg-surface p-3">
                <button type="button" onClick={() => setMany(p.tokens)} className="block w-full cursor-pointer border-0 bg-transparent p-0 text-left text-ink" aria-label={`Ver a paleta ${p.name} na prévia`}>
                  <Swatches tokens={p.tokens} />
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                </button>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setMany(p.tokens)
                      setEditingPalette({ id: p.id, name: p.name })
                    }}
                    aria-label={`Editar ${p.name}`}
                  >
                    <Pencil /> Editar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => insert.mutate({ name: `${p.name} (cópia)`.slice(0, 80), tokens: p.tokens })} aria-label={`Duplicar ${p.name}`}>
                    <Copy /> Duplicar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove.mutate(p, `Paleta “${p.name}”`)} aria-label={`Excluir ${p.name}`}>
                    <Trash2 /> Excluir
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PhotoPaletteDialog open={photoOpen} onOpenChange={setPhotoOpen} />
      <NameDialog
        state={naming}
        onClose={() => setNaming(null)}
        onSave={(name) => {
          if (naming?.mode === 'rename') update.mutate({ id: naming.id, patch: { name } })
          else {
            insert.mutate({ name, tokens: pickPalette(current) })
            toast({ message: `Paleta “${name}” criada.` })
          }
          setNaming(null)
        }}
      />
    </div>
  )
}

function NameDialog({ state, onClose, onSave }: { state: null | { mode: 'create' } | { mode: 'rename'; name: string }; onClose: () => void; onSave: (name: string) => void }) {
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()} title={state?.mode === 'rename' ? 'Renomear paleta' : 'Nova paleta'} description={state?.mode === 'create' ? 'A paleta guarda as cores que estão na prévia agora (fundo, textos, menu e cards).' : undefined}>
      {state && <NameForm initial={state.mode === 'rename' ? state.name : ''} onCancel={onClose} onSave={onSave} />}
    </Dialog>
  )
}

function NameForm({ initial, onCancel, onSave }: { initial: string; onCancel: () => void; onSave: (n: string) => void }) {
  const [name, setName] = useState(initial)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onSave(name.trim())
      }}
      className="flex flex-col gap-3"
    >
      <TextField label="Nome da paleta" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus required />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!name.trim()}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

/** Faixa mostrada enquanto uma paleta própria está sendo editada. */
export function EditingPaletteBar({ current }: { current: TokenValues }) {
  const editingPalette = useAppearanceDraft((s) => s.editingPalette)
  return editingPalette ? <EditingBar key={editingPalette.id} current={current} editingPalette={editingPalette} /> : null
}

function EditingBar({ current, editingPalette }: { current: TokenValues; editingPalette: { id: string; name: string } }) {
  const setEditingPalette = useAppearanceDraft((s) => s.setEditingPalette)
  const update = useUpdate('palettes')
  const [name, setName] = useState(editingPalette.name)
  return (
    <div role="status" className="card flex flex-wrap items-end gap-3 border-brand">
      <p className="m-0 basis-full text-sm">
        Editando a paleta <strong>{editingPalette.name}</strong>. Ajuste as cores nas abas Cores gerais, Menu e Cards e salve.
      </p>
      <TextField label="Nome" className="min-w-48 flex-1" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      <Button variant="secondary" onClick={() => setEditingPalette(null)}>
        Parar de editar
      </Button>
      <Button
        onClick={() => {
          const finalName = (name || editingPalette.name).trim()
          update.mutate({ id: editingPalette.id, patch: { name: finalName, tokens: pickPalette(current) } })
          toast({ message: `Paleta “${finalName}” atualizada.` })
          setEditingPalette(null)
        }}
      >
        Salvar paleta
      </Button>
    </div>
  )
}
