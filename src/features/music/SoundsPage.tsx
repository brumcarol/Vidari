import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Plus, RotateCcw } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, PillGroup } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { AMBIENT_SOUNDS, SOUND_GROUP_COLORS, SOUND_GROUPS } from './ambient'
import { useItemViews } from '../catalog/useItemViews'
import { MyOrderScope } from '../common/MyOrder'
import { FREQ_CATEGORIES, FREQ_COLORS, needsHeadphones, type FreqCategory, type Frequency } from './frequencies'
import { IntentView, MixCoversView, MixerView, MixMoodsView, RulerView, SoundShelvesView, type MixActions } from './SoundViews'
import { MixDialog } from './MixDialog'
import { MIX_MOODS, mixMood, type Mix, type ShownMix } from './mixes'
import { CustomSoundDialog, FrequencyDialog } from './MusicDialogs'
import { useSoundInfos } from './MusicPanel'
import { FreqBoard, MixingDesk, MixScenes, SoundsBoard } from './SoundBoards'
import { useMusic } from './store'
import { FavFilter } from '../common/FavFilter'
import { useCustomSounds, useFrequencies, useMixes, useMixPrefs, type CustomSound } from './useMusicData'

export const SOUND_TABS = [
  { key: 'sons', label: 'Sons' },
  { key: 'ambientes', label: 'Ambientes' },
  { key: 'frequencias', label: 'Frequências' },
] as const
export type SoundTab = (typeof SOUND_TABS)[number]['key']
export type SoundSearch = { aba?: SoundTab }
export const validateSoundSearch = (s: Record<string, unknown>): SoundSearch => ({ aba: SOUND_TABS.some((t) => t.key === s.aba) ? (s.aba as SoundTab) : undefined })

/** Contagens das abas de Sons (também usadas no resumo de Ouvir). */
export function useSoundCounts(): Record<SoundTab, number> {
  const own = useCustomSounds().value.sounds
  const { ready, own: mixes } = useMixes()
  return { sons: AMBIENT_SOUNDS.length + own.length, ambientes: ready.length + mixes.length, frequencias: useFrequencies().length }
}

/** Ouvir › Sons: os sons de ambiente, os ambientes (misturas) e as frequências. */
export function SoundsPage() {
  const page = pageByKey('sons')!
  const search = useSearch({ strict: false }) as SoundSearch
  const navigate = useNavigate()
  const tab = search.aba ?? 'sons'
  const counts = useSoundCounts()
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <PillGroup active={tab} className="view-tabs music-tabs self-start" role="tablist" aria-label="Partes de Sons">
          {SOUND_TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="view-tab" onClick={() => void navigate({ to: page.path, search: t.key === 'sons' ? {} : { aba: t.key } })}>
              {t.label}
              <span className="text-muted"> · {counts[t.key]}</span>
            </button>
          ))}
        </PillGroup>
        <div className="grid gap-5">
          <div className="flex min-w-0 flex-col gap-4">
            {tab === 'sons' && <SoundsTab />}
            {tab === 'ambientes' && <MixesTab />}
            {tab === 'frequencias' && <FrequenciesTab />}
          </div>
        </div>
      </div>
    </>
  )
}

function SoundsTab() {
  const own = useCustomSounds().value.sounds
  const [editing, setEditing] = useState<CustomSound | null>(null)
  const [creating, setCreating] = useState(false)
  const iv = useItemViews('sons-v2', 'Cartões', 'os sons em cartões, por grupo, com a intensidade e a nota', ['board', 'mixer', 'shelves', 'list'], [{ id: 'mixer', after: true }, { id: 'shelves', after: true }], false, 'sons-v3')
  const infos = useSoundInfos()
  const { sounds, toggleSound } = useMusic()
  const groupLabel = (g: string) => SOUND_GROUPS.find((x) => x.key === g)?.label ?? 'Meus sons'
  return (
    <section className={cn('flex flex-col gap-4', iv.view !== 'board' && 'card')} aria-label="Sons">
      {iv.view === 'board' && <MixingDesk />}
      <div className="flex flex-wrap items-center gap-2">
        {iv.tabs}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {iv.menu}
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> Meu som
          </Button>
        </div>
      </div>
      {iv.view === 'mixer' ? (
        <MixerView />
      ) : iv.view === 'shelves' ? (
        <SoundShelvesView />
      ) : iv.own ? (
        <SoundsBoard onEdit={setEditing} />
      ) : (
        iv.foreign(
          infos.map((x) => {
            const c = SOUND_GROUP_COLORS[x.group]
            const on = sounds.includes(x.key)
            return { key: x.key, title: `${x.glyph} ${x.label}`, color: c, status: { label: on ? 'tocando' : 'parado' }, facts: [{ label: 'Grupo', value: groupLabel(x.group) }], group: { key: x.group, label: groupLabel(x.group), color: c }, done: on, onToggle: () => toggleSound(x.key), onOpen: () => toggleSound(x.key) }
          }),
        )
      )}
      {own.length > 0 && iv.view !== 'board' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-muted">Editar os seus:</span>
          {own.map((s) => (
            <button key={s.id} type="button" className="chip chip-sm" onClick={() => setEditing(s)}>
              {s.glyph} {s.name}
            </button>
          ))}
        </div>
      )}
      <p className="m-0 text-xs text-muted">Gravações reais do Freesound, livres para uso (créditos em /sons/CREDITOS.txt). Os ruídos são gerados pelo app.</p>
      <CustomSoundDialog sound={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <CustomSoundDialog sound={null} open={creating} onOpenChange={setCreating} />
    </section>
  )
}

type MixFilter = 'todos' | 'meus' | 'prontos'

/** Ambientes: tocar, favoritar, editar (até os prontos) e excluir; os tirados podem voltar. */
function MixesTab() {
  const { ready, own, hiddenReady, trash } = useMixes()
  const { value, save } = useMixPrefs()
  const infos = useSoundInfos()
  const freqs = useFrequencies()
  const { mixId, playMix, stopAll } = useMusic()
  const [filter, setFilter] = useState<MixFilter>('todos')
  const [onlyFav, setOnlyFav] = useState(false)
  const [editing, setEditing] = useState<ShownMix | null>(null)
  const [creating, setCreating] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)
  const iv = useItemViews('ambientes', 'Cartões', 'cada ambiente uma cena, separados por clima', ['board', 'mixcovers', 'bymood', 'list'], [{ id: 'mixcovers', after: true }, { id: 'bymood', after: true }], false, 'ambientes-v2')
  const all = [...own, ...ready]
  const list = iv.order.apply(all.filter((m) => (!onlyFav || m.favorite) && (filter === 'meus' ? m.own : filter === 'prontos' ? !m.own : true)), (m) => m.id)
  const favs = new Set(value.favorites ?? [])
  const toggleFav = (id: string) => save({ favorites: favs.has(id) ? [...favs].filter((x) => x !== id) : [...favs, id] })
  const remove = (m: ShownMix) => {
    if (mixId === m.id) stopAll()
    if (m.own) save({ mixes: value.mixes.filter((x) => x.id !== m.id), trash: [...(value.trash ?? []), value.mixes.find((x) => x.id === m.id)!] })
    else save({ hidden: [...(value.hidden ?? []), m.id] })
    setConfirm(null)
  }
  const confirmed = confirm ? (all.find((m) => m.id === confirm) ?? null) : null
  const actions: MixActions = { playingId: mixId, onPlay: (m) => (mixId === m.id ? stopAll() : playMix(m)), onEdit: setEditing, onDelete: (m) => setConfirm(m.id), onFav: toggleFav }
  const describe = (m: Mix) => {
    const names = Object.keys(m.sounds).map((k) => infos.find((i) => i.key === k)?.label ?? k)
    const tones = m.tones.map((t) => freqs.find((f) => f.id === t)?.name).filter(Boolean)
    return [...names, ...tones].join(' · ')
  }
  return (
    <>
      <section className={cn('flex flex-col gap-4', iv.view !== 'board' && 'card')} aria-label="Ambientes prontos">
        <div className="flex flex-wrap items-center gap-2">
          {iv.tabs}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {iv.menu}
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Ambiente
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PillGroup active={filter} className="chip-scroll" role="group" aria-label="Mostrar ambientes">
            {(
              [
                ['todos', 'Todos'],
                ['meus', 'Meus'],
                ['prontos', 'Prontos'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" className="chip chip-sm" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                {l}
              </button>
            ))}
          </PillGroup>
          <FavFilter on={onlyFav} onChange={setOnlyFav} />
        </div>
        <p className="m-0 text-xs text-muted">Misturas de gravações reais (não são gravações daquele lugar) e às vezes uma frequência. Dá para editar todos, até os prontos: a sua versão fica guardada e você pode voltar ao original.</p>
        {list.length === 0 && <p className="m-0 text-sm text-muted">{onlyFav ? 'Toque no ♥ de um ambiente para ele aparecer aqui.' : 'Nenhum ambiente aqui ainda.'}</p>}
        {confirmed && (
          <div className="mix-confirm" role="alertdialog" aria-label={`Excluir ${confirmed.name}?`}>
            <span>{confirmed.own ? `Excluir “${confirmed.name}”? Ele fica em “Tirados” e dá para trazer de volta.` : `Tirar “${confirmed.name}” da lista? Dá para trazer de volta em “Tirados”.`}</span>
            <span className="flex gap-1.5">
              <Button size="sm" onClick={() => remove(confirmed)}>
                Excluir
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirm(null)}>
                Cancelar
              </Button>
            </span>
          </div>
        )}
        {iv.view === 'mixcovers' ? (
          <MixCoversView list={list} actions={actions} />
        ) : iv.view === 'bymood' ? (
          <MixMoodsView list={list} actions={actions} />
        ) : !iv.own ? (
          iv.foreign(
            list.map((m) => {
              const mood = MIX_MOODS.find((x) => x.key === mixMood(m))!
              const on = mixId === m.id
              return { key: m.id, title: `${m.glyph ?? '★'} ${m.name}`, color: 'var(--v-brand)', status: { label: on ? 'tocando' : m.own ? 'meu' : 'pronto' }, facts: [{ label: 'Clima', value: mood.label }, { label: 'Sons', value: describe(m) }], note: m.note ?? null, group: { key: mood.key, label: mood.label, color: 'var(--v-brand)' }, done: on, onToggle: () => actions.onPlay(m), onOpen: () => actions.onPlay(m), onEdit: () => setEditing(m) }
            }),
          )
        ) : (
          <MyOrderScope order={iv.order}>
            <MixScenes list={list} actions={actions} describe={describe} />
          </MyOrderScope>
        )}
      </section>
      {(hiddenReady.length > 0 || trash.length > 0) && (
        <section className="card flex flex-col gap-2" aria-label="Ambientes tirados">
          <span className="lab">Tirados</span>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {hiddenReady.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="flex-1">
                  {m.glyph} {m.name} <span className="text-xs text-muted">· pronto</span>
                </span>
                <Button size="sm" variant="secondary" onClick={() => save({ hidden: (value.hidden ?? []).filter((x) => x !== m.id) })}>
                  <RotateCcw /> Trazer de volta
                </Button>
              </li>
            ))}
            {trash.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="flex-1">
                  {m.glyph} {m.name} <span className="text-xs text-muted">· seu</span>
                </span>
                <Button size="sm" variant="secondary" onClick={() => save({ mixes: [...value.mixes, m], trash: trash.filter((x) => x.id !== m.id) })}>
                  <RotateCcw /> Trazer de volta
                </Button>
                <Button size="sm" variant="ghost" onClick={() => save({ trash: trash.filter((x) => x.id !== m.id) })}>
                  Apagar de vez
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <MixDialog mix={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <MixDialog mix={null} open={creating} onOpenChange={setCreating} />
    </>
  )
}

function FrequenciesTab() {
  const [editing, setEditing] = useState<Frequency | null>(null)
  const [creating, setCreating] = useState<FreqCategory | 'nova' | null>(null)
  const iv = useItemViews('frequencias', 'Cartões', 'a onda, o número e para que serve, por intenção', ['board', 'ruler', 'byintent', 'list'], [{ id: 'ruler', after: true }, { id: 'byintent', after: true }], false, 'frequencias-v2')
  const all = useFrequencies()
  const { tones, toggleTone } = useMusic()
  return (
    <section className={cn('flex min-w-0 flex-col gap-4', iv.view !== 'board' && 'card')} aria-label="Frequências (página)">
      <div className="flex flex-wrap items-center gap-2">
        {iv.tabs}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {iv.menu}
          <Button size="sm" onClick={() => setCreating('nova')}>
            <Plus /> Frequência
          </Button>
        </div>
      </div>
      <p className="m-0 text-xs text-muted">
        Os tons são gerados pelo próprio app (não precisa de internet). As ondas binaurais (marcadas “fone”) só funcionam com fone. O “para quê” de cada uma vem da tradição de uso, não é comprovado: você pode trocar o texto. Comece com o volume baixo.
      </p>
      {iv.view === 'ruler' ? (
        <RulerView onEdit={setEditing} />
      ) : iv.view === 'byintent' ? (
        <IntentView onEdit={setEditing} />
      ) : iv.own ? (
        <FreqBoard onEdit={setEditing} onCreate={setCreating} />
      ) : (
        iv.foreign(
          all.map((f) => {
            const c = FREQ_COLORS[f.category]
            const cat = FREQ_CATEGORIES.find((x) => x.key === f.category)?.label ?? 'Minhas'
            const on = tones.includes(f.id)
            return { key: f.id, title: f.name, color: c, status: { label: on ? 'tocando' : needsHeadphones(f) ? 'fone' : 'tom' }, facts: [{ label: 'Para quê', value: cat }, { label: 'Hz', value: String(f.beat ?? f.hz).replace('.', ',') }], note: f.purpose, group: { key: f.category, label: cat, color: c }, done: on, onToggle: () => toggleTone(f.id), onOpen: () => toggleTone(f.id), onEdit: () => setEditing(f) }
          }),
        )
      )}
      <FrequencyDialog freq={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <FrequencyDialog freq={null} group={creating && creating !== 'nova' ? creating : undefined} open={!!creating} onOpenChange={(o) => !o && setCreating(null)} />
    </section>
  )
}
