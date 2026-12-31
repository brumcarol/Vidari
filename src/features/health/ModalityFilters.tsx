import { useState, type CSSProperties } from 'react'
import { Check, Pencil, Plus, X } from 'lucide-react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { ColorField } from '@/design-system/components/ColorField'
import { MUSCLE_NAMES } from '@/domain/exercises'
import { BASE_IDS, type Modality } from '@/domain/modalities'
import { guessMovement, movementById } from '@/domain/movement/library'
import { newId } from '@/lib/id'
import { fold } from '@/lib/search'
import { MoveStill } from './MoveStage'
import { Err, type HealthData } from './parts'
import { useModalities, useRenameModality } from './useModalities'

/** A boneca de cada cartão. */
const FACE: Record<string, string> = { '': 'yoga-guerreiro-3', Musculação: 'agachamento', Yoga: 'yoga-dancarina', Pilates: 'pilates-v', Postura: 'perdigueiro', Alongamento: 'pinca', Hatha: 'guerreiro-2', Vinyasa: 'yoga-corredora', Yin: 'yoga-pombo', Restaurativa: 'savasana', Respiração: 'respiracao' }
const Face = ({ id, name }: { id: string; name: string }) => <MoveStill m={movementById(FACE[id]) ?? guessMovement(name) ?? movementById('yoga-estrela')!} />
const COLORS = [['#c0642c', 'Terracota'], ['#8a5fb0', 'Lilás'], ['#c2577f', 'Rosa'], ['#b0703a', 'Caramelo'], ['#3f8f8f', 'Água'], ['#3f6fa8', 'Azul'], ['#2f6b57', 'Verde'], ['#a8436a', 'Vinho']].map(([hex, name]) => ({ hex: hex!, name: name! }))

export type ModalityFilter = { mod: string; type: string; parts: string[] }
export const NO_FILTER: ModalityFilter = { mod: '', type: '', parts: [] }

/**
 * Os filtros dos dois catálogos (31/12): a modalidade em cartões grandes com a boneca, os tipos dela em cartões menores e as partes do corpo em cápsulas.
 * O lápis de cada cartão edita a modalidade; “+ Modalidade” cria outra.
 */
export function ModalityFilters({ data, mods, value, onChange, count, all }: { data: HealthData; mods: Modality[]; value: ModalityFilter; onChange: (v: ModalityFilter) => void; /** a linha pequena do cartão */ count: (m: Modality) => string; all: string }) {
  const [edit, setEdit] = useState<Modality | 'nova' | null>(null)
  const [picking, setPicking] = useState(false)
  const { list, save } = useModalities()
  const mod = mods.find((m) => m.id === value.mod)
  const pick = (id: string) => onChange({ mod: id, type: '', parts: [] })
  const card = (id: string, name: string, small: string, color: string) => (
    <button type="button" className="mod" style={{ '--c': color } as CSSProperties} aria-pressed={value.mod === id} onClick={() => pick(id)}>
      <Face id={id} name={name} />
      <b>{name}</b>
      <small>{small}</small>
    </button>
  )
  const setParts = (parts: string[]) => mod && save(mod.loose ? [...list, { ...mod, id: newId(), loose: undefined, parts }] : list.map((m) => (m.id === mod.id ? { ...m, parts } : m)))
  return (
    <>
      <div className="mods" role="group" aria-label="Modalidade">
        <div className="mod-box">{card('', 'Tudo', all, '#6b4c9a')}</div>
        {mods.map((m) => (
          <div key={m.id} className="mod-box">
            {card(m.id, m.name, count(m), m.color)}
            <button type="button" className="mod-pen" aria-label={`Editar ${m.name}`} onClick={() => setEdit(m)}>
              <Pencil aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <Button size="sm" variant="secondary" className="self-start" onClick={() => setEdit('nova')}>
        <Plus /> Modalidade
      </Button>
      {!!mod?.types.length && (
        <section style={{ '--c': mod.color } as CSSProperties}>
          <p className="mod-tl">Tipo de {mod.name.toLowerCase()}</p>
          <div className="mod-types" role="group" aria-label={`Tipo de ${mod.name.toLowerCase()}`}>
            {mod.types.map((t) => (
              <button key={t.id} type="button" className="mod-type" aria-pressed={value.type === t.id} onClick={() => onChange({ ...value, type: value.type === t.id ? '' : t.id })}>
                <Face id={t.id} name={t.name} />
                <span>
                  <b>{t.name}</b>
                  {t.note && <small>{t.note}</small>}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {mod && (
        <div className="ex-mus" role="group" aria-label="Músculos">
          {mod.parts.map((p) => (
            <button key={p} type="button" aria-pressed={value.parts.includes(p)} onClick={() => onChange({ ...value, parts: value.parts.includes(p) ? value.parts.filter((x) => x !== p) : [...value.parts, p] })}>
              {p}
            </button>
          ))}
          <button type="button" className="is-edit" aria-label="Escolher músculos" title="Escolher músculos" onClick={() => setPicking(true)}>
            <Pencil aria-hidden />
          </button>
        </div>
      )}
      <Dialog open={picking && !!mod} onOpenChange={setPicking} title="Escolher músculos" eyebrow={mod?.name} accent={mod?.color}>
        <p className="m-0 mb-3 text-sm text-muted">Toque para mostrar ou esconder nos filtros de {mod?.name}.</p>
        {mod && <PartsPicker value={mod.parts} onChange={(p) => (setParts(p), onChange({ ...value, mod: mod.loose ? '' : mod.id, parts: value.parts.filter((x) => p.includes(x)) }))} />}
        <div className="mt-4 flex justify-end">
          <Button onClick={() => setPicking(false)}>Pronto</Button>
        </div>
      </Dialog>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={edit === 'nova' ? 'Nova modalidade' : `Editar ${edit?.name ?? ''}`} eyebrow="Treinos" accent={edit && edit !== 'nova' ? edit.color : undefined}>
        {edit && <ModalityForm key={edit === 'nova' ? 'nova' : edit.id} data={data} mod={edit === 'nova' ? null : edit} onDone={(id) => (setEdit(null), id !== undefined && pick(id))} />}
      </Dialog>
    </>
  )
}

function PartsPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('')
  const names = [...MUSCLE_NAMES, ...value.filter((x) => !MUSCLE_NAMES.includes(x))]
  const add = () => {
    const t = text.trim()
    if (t && !value.some((x) => fold(x) === fold(t))) onChange([...value, names.find((x) => fold(x) === fold(t)) ?? t])
    setText('')
  }
  return (
    <div className="ex-mus" role="group" aria-label="Músculos dos filtros">
      {names.map((m) => (
        <button key={m} type="button" aria-pressed={value.includes(m)} onClick={() => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m])}>
          {value.includes(m) && <Check aria-hidden />} {m}
        </button>
      ))}
      <input className="input mod-new" value={text} maxLength={40} placeholder="Outra parte" aria-label="Outra parte do corpo" onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
    </div>
  )
}

function ModalityForm({ data, mod, onDone }: { data: HealthData; mod: Modality | null; onDone: (id?: string) => void }) {
  const { list, save } = useModalities()
  const rename = useRenameModality()
  const [name, setName] = useState(mod?.name ?? '')
  const [color, setColor] = useState(mod?.color ?? '#3f6fa8')
  const [types, setTypes] = useState(mod?.types ?? [])
  const [parts, setParts] = useState(mod?.parts ?? ['Corpo todo', 'Pernas', 'Abdômen', 'Costas', 'Braços'])
  const [error, setError] = useState<string | null>(null)
  const saved = mod && !mod.loose
  const inside = mod ? [...data.exercises, ...data.sessions].filter((x) => fold(x.modality?.trim() ?? '') === fold(mod.name)).length : 0
  const setType = (id: string, patch: { name?: string; note?: string }) => setTypes(types.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome à modalidade.')
    if (list.some((m) => m.id !== mod?.id && (fold(m.name) === fold(n) || fold(m.id) === fold(n)))) return setError('Já existe uma modalidade com esse nome.')
    const next: Modality = { id: saved ? mod.id : newId(), name: n, color, types: types.map((t) => ({ ...t, name: t.name.trim(), note: t.note?.trim() || undefined })).filter((t) => t.name), parts }
    save(saved ? list.map((m) => (m.id === mod.id ? next : m)) : [...list, next])
    if (mod && mod.name !== n) rename(data, mod.name, n)
    onDone(next.id)
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus={!mod} placeholder="ex.: Dança" />
      <div className="field">
        <span className="field-label">Cor</span>
        <ColorField label="Cor da modalidade" value={color} colors={COLORS} onChange={(c) => c && setColor(c)} />
      </div>
      <div className="field">
        <span className="field-label">Tipos</span>
        <div className="mod-rows">
          {types.map((t, i) => (
            <span key={t.id}>
              <input className="input" value={t.name} maxLength={40} aria-label={`Tipo ${i + 1}`} placeholder="Nome" onChange={(e) => setType(t.id, { name: e.target.value })} />
              <input className="input" value={t.note ?? ''} maxLength={60} aria-label={`Como é o tipo ${i + 1}`} placeholder="como é, em poucas palavras" onChange={(e) => setType(t.id, { note: e.target.value })} />
              <button type="button" className="icon-btn" aria-label={`Tirar o tipo ${t.name || i + 1}`} onClick={() => setTypes(types.filter((x) => x.id !== t.id))}>
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
          <Button size="sm" variant="ghost" className="self-start" onClick={() => setTypes([...types, { id: newId(), name: '' }])}>
            <Plus /> Tipo
          </Button>
        </div>
      </div>
      <div className="field">
        <span className="field-label">Músculos e partes do corpo no filtro</span>
        <PartsPicker value={parts} onChange={setParts} />
      </div>
      <Err msg={error} />
      {saved && !BASE_IDS.includes(mod.id) && inside > 0 && <p className="m-0 text-sm text-muted">Para excluir, mude antes a modalidade {inside === 1 ? 'do item que está' : `dos ${inside} itens que estão`} nela.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {saved && !BASE_IDS.includes(mod.id) && !inside && (
          <Button variant="ghost" className="mr-auto" onClick={() => (save(list.filter((m) => m.id !== mod.id)), onDone(''))}>
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={() => onDone()}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

/** Nos formulários: em quais tipos da modalidade o exercício ou o treino entra. */
export function TypeChips({ mod, value, onChange }: { mod: Modality | undefined; value: string[]; onChange: (v: string[]) => void }) {
  if (!mod?.types.length) return null
  return (
    <div className="field">
      <span className="field-label">Tipo de {mod.name.toLowerCase()}</span>
      <div className="ex-mus" role="group" aria-label="Tipos em que entra">
        {mod.types.map((t) => (
          <button key={t.id} type="button" aria-pressed={value.includes(t.id)} onClick={() => onChange(value.includes(t.id) ? value.filter((x) => x !== t.id) : [...value, t.id])}>
            {value.includes(t.id) && <Check aria-hidden />} {t.name}
          </button>
        ))}
      </div>
    </div>
  )
}
