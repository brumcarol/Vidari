import { useState } from 'react'
import { Copy, Eye, ImagePlus, Palette, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { FavStar } from '../common/FavStar'
import { usePreference } from '../prefs/usePreference'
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

/**
 * 22/12: ★ e lixeira em todas as paletas. Fica numa preferência (sem SQL): as favoritas e as prontas escondidas
 * (a lixeira de uma pronta só esconde; volta em “Escondidas”). As próprias continuam indo para a Lixeira de verdade.
 */
type Marks = { fav: string[]; hidden: string[] }
function usePaletteMarks() {
  const pref = usePreference<Marks>('paletas-marcas', { fav: [], hidden: [] })
  const { fav, hidden } = pref.value
  const toggle = (list: 'fav' | 'hidden', id: string, on: boolean) => pref.save({ [list]: on ? [...new Set([...pref.value[list], id])] : pref.value[list].filter((x) => x !== id) } as Partial<Marks>)
  return { isFav: (id: string) => fav.includes(id), isHidden: (id: string) => hidden.includes(id), setFav: (id: string, on: boolean) => toggle('fav', id, on), setHidden: (id: string, on: boolean) => toggle('hidden', id, on), favCount: fav.length, hiddenCount: hidden.length }
}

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
export function PalettesPanel({ current, onManual }: { current: TokenValues; onManual: (id: string) => void }) {
  const { setMany } = useAppearanceDraft()
  const mine = useCollection('palettes')
  const insert = useInsert('palettes')
  const update = useUpdate('palettes')
  const remove = useRemove('palettes')
  const [naming, setNaming] = useState<null | { mode: 'create' } | { mode: 'rename'; id: string; name: string }>(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const marks = usePaletteMarks()
  const list = [...(mine.data ?? [])].sort((a, b) => Number(marks.isFav(`minha:${b.id}`)) - Number(marks.isFav(`minha:${a.id}`)) || a.name.localeCompare(b.name, 'pt-BR'))

  return (
    <div className="flex flex-col gap-6">
      <ReadyPalettes onPick={setMany} marks={marks} mine={list} />

      <section>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h3 className="m-0 mr-auto text-sm font-semibold">Minhas paletas</h3>
          <Button size="sm" onClick={() => onManual('nova')}>
            <Palette /> Criar minha paleta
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
              <li key={p.id} className="rounded-[var(--block-r)] border border-line bg-surface p-3">
                <button type="button" onClick={() => setMany(p.tokens)} className="block w-full cursor-pointer border-0 bg-transparent p-0 text-left text-ink" aria-label={`Ver a paleta ${p.name} na prévia`}>
                  <Swatches tokens={p.tokens} />
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                </button>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <FavStar on={marks.isFav(`minha:${p.id}`)} label={p.name} onChange={(on) => marks.setFav(`minha:${p.id}`, on)} />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onManual(p.id)}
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

type PaletteCard = { id: string; name: string; tokens: TokenValues; description?: string; dark?: boolean; mine?: boolean }

function PresetGrid({ presets, onPick, marks }: { presets: PaletteCard[]; onPick: (t: TokenValues) => void; marks: ReturnType<typeof usePaletteMarks> }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
      {presets.map((p) => {
        const hidden = marks.isHidden(p.id)
        return (
          <div key={p.id} className="pal-card rounded-[var(--block-r)] border border-line bg-surface p-3 text-ink hover:border-ornament">
            <button type="button" onClick={() => onPick(p.tokens)} className="block w-full cursor-pointer border-0 bg-transparent p-0 text-left text-ink">
              <Swatches tokens={p.tokens} />
              <span className="block text-sm font-semibold">{p.name}</span>
              {p.description && <span className="block text-xs text-muted">{p.description}</span>}
              {(p.dark || p.mine) && <span className="block text-xs text-muted">{[p.mine && 'minha', p.dark && 'escura'].filter(Boolean).join(' · ')}</span>}
            </button>
            <div className="pal-tools">
              <FavStar on={marks.isFav(p.id)} label={p.name} onChange={(on) => marks.setFav(p.id, on)} />
              {!p.mine &&
                (hidden ? (
                  <button type="button" className="icon-btn" aria-label={`Mostrar ${p.name} de novo`} title="Mostrar de novo" onClick={() => marks.setHidden(p.id, false)}>
                    <Eye aria-hidden />
                  </button>
                ) : (
                  <button type="button" className="icon-btn" aria-label={`Esconder ${p.name}`} title="Tirar da lista (volta em Escondidas)" onClick={() => (marks.setHidden(p.id, true), toast({ message: `“${p.name}” foi para Escondidas.` }))}>
                    <Trash2 aria-hidden />
                  </button>
                ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Modo Automático: paleta clara de dia e escura à noite (horário de Brasília). Vale para todas as páginas. */
export function AutoScheme() {
  const { layers } = useAppearanceLayers()
  const save = useSaveAppearance()
  const choices = usePaletteChoices()
  const night = useIsNight()
  const settings = autoSettings(layers.find((l) => l.scope === 'global')?.tokens ?? {})
  const set = (patch: Partial<Record<'on' | 'day' | 'night', string>>) =>
    save(Object.fromEntries(Object.entries(patch).map(([k, v]) => [AUTO_KEYS[k as keyof typeof AUTO_KEYS], v!])), { mode: 'global' }, 'keep')
  const opts = (scheme: 'light' | 'dark') => choices.filter((c) => c.scheme === scheme || c.id === (scheme === 'light' ? settings.day : settings.night)).map((c) => ({ value: c.id, label: c.mine ? `${c.name} (minha)` : c.name }))

  return (
    <section aria-label="Automático">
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

/** As seis de fora: as dela e as favoritas primeiro; depois, algumas prontas bem diferentes entre si. */
const FIRST = ['lavanda-e-ameixa', 'salvia', 'linho-e-vinho', 'noite-de-lua-escura', 'cacau', 'azul-porcelana']
export function QuickPalettes({ current }: { current: TokenValues }) {
  const { setMany } = useAppearanceDraft()
  const marks = usePaletteMarks()
  const mine = useCollection('palettes').data ?? []
  const light = PRESETS.filter((p) => !marks.isHidden(p.id))
  const pool: PaletteCard[] = [...mine.map((p) => ({ id: `minha:${p.id}`, name: p.name, tokens: p.tokens, mine: true })), ...light]
  const same = (t: TokenValues) => ['color.bg', 'color.brand', 'color.ink'].every((k) => t[k]?.toLowerCase() === current[k]?.toLowerCase())
  const rank = (p: PaletteCard) => (marks.isFav(p.id) ? 0 : p.mine ? 1 : FIRST.includes(p.id) ? 2 + FIRST.indexOf(p.id) / 10 : 3)
  const sorted = [...pool].sort((a, b) => rank(a) - rank(b)).slice(0, 6)
  const using = pool.find((p) => same(p.tokens))
  const list = using && !sorted.includes(using) ? [using, ...sorted.slice(0, 5)] : sorted
  return (
    <ul className="ap-pals" aria-label="Paletas">
      {list.map((p) => (
        <li key={p.id}>
          <button type="button" aria-pressed={p === using} onClick={() => setMany(p.tokens)}>
            <span aria-hidden>
              {['color.bg', 'card.bg', 'color.brand', 'color.ink'].map((k) => (
                <i key={k} style={{ background: p.tokens[k] }} />
              ))}
            </span>
            {p.name}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Paletas prontas: grupos em botões, busca e 9 por vez (com "Ver mais"). */
function ReadyPalettes({ onPick, marks, mine }: { onPick: (t: TokenValues) => void; marks: ReturnType<typeof usePaletteMarks>; mine: { id: string; name: string; tokens: TokenValues }[] }) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<string>('todas')
  const [limit, setLimit] = useState(9)
  const card = (p: Preset): PaletteCard => ({ id: p.id, name: p.name, tokens: p.tokens, description: p.description, dark: !!p.group && p.scheme === 'dark' })
  const shown = PRESETS.filter((p) => !marks.isHidden(p.id))
  const sections = [
    ...THEME_GROUPS.map((g) => ({ title: g as string, list: shown.filter((p) => p.group === g) })),
    { title: 'Clássicas claras', list: shown.filter((p) => !p.group && p.scheme === 'light') },
    { title: 'Clássicas escuras', list: shown.filter((p) => !p.group && p.scheme === 'dark') },
  ]
  const favs: PaletteCard[] = [...PRESETS.filter((p) => marks.isFav(p.id)).map(card), ...mine.filter((p) => marks.isFav(`minha:${p.id}`)).map((p) => ({ id: `minha:${p.id}`, name: p.name, tokens: p.tokens, mine: true }))]
  const pool: PaletteCard[] =
    group === 'favoritas' ? favs : group === 'escondidas' ? PRESETS.filter((p) => marks.isHidden(p.id)).map(card) : (group === 'todas' ? shown : group === 'escuras' ? shown.filter((p) => p.scheme === 'dark') : (sections.find((x) => x.title === group)?.list ?? [])).map(card)
  const list = pool.filter((p) => !q.trim() || fold(`${p.name} ${p.description ?? ''} ${PRESETS.find((x) => x.id === p.id)?.group ?? ''}`).includes(fold(q.trim())))
  const pick = (g: string) => (setGroup(g), setLimit(9))
  const pills = ['todas', 'favoritas', ...sections.map((x) => x.title), 'escuras', ...(marks.hiddenCount ? ['escondidas'] : [])]
  const pillLabel = (g: string) => (g === 'todas' ? 'Todas' : g === 'escuras' ? 'Todas as escuras' : g === 'favoritas' ? `♥ ${favs.length}` : g === 'escondidas' ? `Escondidas ${marks.hiddenCount}` : g)
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="mb-1 mt-0 text-sm font-semibold">Paletas prontas · {shown.length}</h3>
        <p className="m-0 text-sm text-muted">Mudam fundo, textos, menu e cards. As cores dos pilares e dos status não mudam. Toque numa e o app todo já mostra como fica. A ★ guarda nas Favoritas; a lixeira tira da lista (volta em Escondidas).</p>
      </div>
      <div className="flex">
        <label className="inbox-search">
          <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="sr-only">Buscar paleta</span>
          <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setLimit(9))} placeholder="Buscar paleta ou tema…" maxLength={60} />
        </label>
      </div>
      <PillGroup active={group} className="chip-scroll" role="group" aria-label="Grupos de paletas">
        {pills.map((g) => (
          <button key={g} type="button" className="chip chip-sm" aria-pressed={group === g} aria-label={g === 'favoritas' ? `Só as favoritas: ${favs.length}` : undefined} onClick={() => pick(g)}>
            {pillLabel(g)}
          </button>
        ))}
      </PillGroup>
      {list.length === 0 ? (
        <p className="m-0 text-sm text-muted">{group === 'favoritas' && !q ? 'Nenhuma favorita ainda: toque no ♥ de uma paleta.' : 'Nenhuma paleta com esse nome.'}</p>
      ) : (
        <PresetGrid presets={list.slice(0, limit)} onPick={onPick} marks={marks} />
      )}
      {list.length > limit && (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setLimit((n) => n + 18)}>
          Ver mais ({list.length - limit})
        </Button>
      )}
    </section>
  )
}
