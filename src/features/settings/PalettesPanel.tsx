import { useState } from 'react'
import { Copy, ImagePlus, Palette, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { ManualPaletteDialog, type ManualTarget } from './ManualPalette'
import { PhotoPaletteDialog } from './PhotoPaletteDialog'
import { Button, Dialog, TextField, PillGroup } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { SelectField, Toggle } from '@/design-system/components/Field'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { useAppearanceLayers, useIsNight, usePaletteChoices, useSaveAppearance } from '@/design-system/theme/hooks'
import { AUTO_KEYS, autoSettings, DAY_START, NIGHT_START } from '@/design-system/theme/auto-scheme'
import { pickPalette, PRESETS, type Preset } from '@/design-system/tokens/presets'
import { THEME_GROUPS } from '@/design-system/tokens/presets-themed'
import type { TokenValues } from '@/design-system/tokens/definitions'

const SWATCH = ['color.bg', 'card.bg', 'color.brand', 'color.strong', 'color.ornament'] as const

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
  const { setMany } = useAppearanceDraft()
  const [manual, setManual] = useState<ManualTarget | null>(null)
  const mine = useCollection('palettes')
  const insert = useInsert('palettes')
  const update = useUpdate('palettes')
  const remove = useRemove('palettes')
  const [naming, setNaming] = useState<null | { mode: 'create' } | { mode: 'rename'; id: string; name: string }>(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const list = [...(mine.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  return (
    <div className="flex flex-col gap-6">
      <AutoScheme />

      <ReadyPalettes onPick={setMany} />

      <section>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h3 className="m-0 mr-auto text-sm font-semibold">Minhas paletas</h3>
          <Button size="sm" onClick={() => setManual({ mode: 'new' })}>
            <Palette /> Criar minha própria paleta
          </Button>
          <button type="button" className="chip chip-sm" onClick={() => setPhotoOpen(true)} title="Criar a partir de uma foto">
            <ImagePlus aria-hidden /> Da foto
          </button>
          <button type="button" className="chip chip-sm" onClick={() => setNaming({ mode: 'create' })} title="Criar com as cores atuais">
            <Plus aria-hidden /> Com as cores atuais
          </button>
        </div>
        <p className="mt-0 text-sm text-muted">Crie a sua escolhendo cada cor, a partir de uma foto, ou salve as cores de agora. Editar abre o editor cor por cor.</p>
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
                    onClick={() => setManual({ mode: 'edit', id: p.id, name: p.name, tokens: p.tokens })}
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
      <ManualPaletteDialog target={manual} onClose={() => setManual(null)} />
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

function PresetGrid({ presets, onPick }: { presets: Preset[]; onPick: (t: TokenValues) => void }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
      {presets.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p.tokens)} className="cursor-pointer rounded-[var(--v-radius)] border border-line bg-surface p-3 text-left text-ink hover:border-ornament">
          <Swatches tokens={p.tokens} />
          <span className="block text-sm font-semibold">{p.name}</span>
          {p.description && <span className="block text-xs text-muted">{p.description}</span>}
          {p.group && p.scheme === 'dark' && <span className="block text-xs text-muted">escura</span>}
        </button>
      ))}
    </div>
  )
}

/** Modo Automático: paleta clara de dia e escura à noite (horário de Brasília). Vale para todas as páginas. */
function AutoScheme() {
  const { layers } = useAppearanceLayers()
  const save = useSaveAppearance()
  const choices = usePaletteChoices()
  const night = useIsNight()
  const settings = autoSettings(layers.find((l) => l.scope === 'global')?.tokens ?? {})
  const set = (patch: Partial<Record<'on' | 'day' | 'night', string>>) =>
    save(Object.fromEntries(Object.entries(patch).map(([k, v]) => [AUTO_KEYS[k as keyof typeof AUTO_KEYS], v!])), { mode: 'global' }, 'keep')
  const opts = (scheme: 'light' | 'dark') => choices.filter((c) => c.scheme === scheme || c.id === (scheme === 'light' ? settings.day : settings.night)).map((c) => ({ value: c.id, label: c.mine ? `${c.name} (minha)` : c.name }))

  return (
    <section className="rounded-[var(--v-radius)] border border-line bg-surface-2 p-3">
      <h3 className="mb-1 mt-0 text-sm font-semibold">Automático</h3>
      <p className="mt-0 text-sm text-muted">
        Clara de dia ({DAY_START}h às {NIGHT_START}h) e escura à noite, no horário de Brasília. Vale para todas as páginas. Escolher outra paleta para todas as páginas desliga o automático.
      </p>
      <Toggle checked={settings.on} onChange={(on) => set({ on: on ? 'on' : 'off', day: settings.day, night: settings.night })} label={settings.on ? `Ligado: agora está na paleta ${night ? 'da noite' : 'do dia'}` : 'Desligado'} />
      {settings.on && (
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
          <SelectField label="De dia" value={settings.day} onChange={(e) => set({ day: e.target.value })} options={opts('light')} />
          <SelectField label="À noite" value={settings.night} onChange={(e) => set({ night: e.target.value })} options={opts('dark')} />
        </div>
      )}
    </section>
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
        Editando a paleta <strong>{editingPalette.name}</strong>. Ajuste as cores em “Cor livre” e nas outras abas e salve.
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

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Paletas prontas: grupos em botões, busca e 9 por vez (com "Ver mais"). */
function ReadyPalettes({ onPick }: { onPick: (t: TokenValues) => void }) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<string>('todas')
  const [limit, setLimit] = useState(9)
  const sections = [
    ...THEME_GROUPS.map((g) => ({ title: g as string, list: PRESETS.filter((p) => p.group === g) })),
    { title: 'Clássicas claras', list: PRESETS.filter((p) => !p.group && p.scheme === 'light') },
    { title: 'Clássicas escuras', list: PRESETS.filter((p) => !p.group && p.scheme === 'dark') },
  ]
  const pool = group === 'todas' ? PRESETS : group === 'escuras' ? PRESETS.filter((p) => p.scheme === 'dark') : (sections.find((x) => x.title === group)?.list ?? [])
  const list = pool.filter((p) => !q.trim() || fold(`${p.name} ${p.group ?? ''} ${p.description ?? ''}`).includes(fold(q.trim())))
  const pick = (g: string) => (setGroup(g), setLimit(9))
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="mb-1 mt-0 text-sm font-semibold">Paletas prontas · {PRESETS.length}</h3>
        <p className="m-0 text-sm text-muted">Mudam fundo, textos, menu e cards. As cores dos pilares e dos status não mudam. Toque numa e o app todo já mostra como fica.</p>
      </div>
      <div className="flex">
        <label className="inbox-search">
          <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="sr-only">Buscar paleta</span>
          <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setLimit(9))} placeholder="Buscar paleta ou tema…" maxLength={60} />
        </label>
      </div>
      <PillGroup active={group} className="chip-scroll" role="group" aria-label="Grupos de paletas">
        {['todas', ...sections.map((x) => x.title), 'escuras'].map((g) => (
          <button key={g} type="button" className="chip chip-sm" aria-pressed={group === g} onClick={() => pick(g)}>
            {g === 'todas' ? 'Todas' : g === 'escuras' ? 'Todas as escuras' : g}
          </button>
        ))}
      </PillGroup>
      {list.length === 0 ? <p className="m-0 text-sm text-muted">Nenhuma paleta com esse nome.</p> : <PresetGrid presets={list.slice(0, limit)} onPick={onPick} />}
      {list.length > limit && (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setLimit((n) => n + 18)}>
          Ver mais ({list.length - limit})
        </Button>
      )}
    </section>
  )
}
