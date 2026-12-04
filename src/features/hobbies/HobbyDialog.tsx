import { useRef, useState } from 'react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { HOBBY_STATUSES, type Hobby, type HobbyStatus } from '@/domain/entities'
import { categoriesOf, HOBBY_STATUS_LABELS, hobbyStatusPatch } from '@/domain/hobbies'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { todayISO } from '@/lib/format'
import { PosterField } from '../watch/parts'

/** Criar ou editar as informações de um hobby. */
export function HobbyDialog({ hobby, open, onOpenChange, onCreated }: { hobby: Hobby | null; open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={hobby ? `Editar ${hobby.name}` : 'Novo hobby'} eyebrow="Hobbies">
      {open && <Form key={hobby?.id ?? 'novo'} hobby={hobby} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function Form({ hobby, onDone, onCreated }: { hobby: Hobby | null; onDone: () => void; onCreated?: (id: string) => void }) {
  const all = useCollection('hobbies').data ?? []
  const insert = useInsert('hobbies')
  const update = useUpdate('hobbies')
  const remove = useRemove('hobbies')
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(hobby?.name ?? '')
  const [category, setCategory] = useState(hobby?.category ?? '')
  const [status, setStatus] = useState<HobbyStatus>(hobby?.status ?? 'quero')
  const [pillar, setPillar] = useState<string>(hobby?.pillar ?? '')
  const [cover, setCover] = useState<string | null>(hobby?.cover ?? null)
  const [description, setDescription] = useState(hobby?.description ?? '')
  const [materials, setMaterials] = useState(hobby?.materials ?? '')
  const [startedOn, setStartedOn] = useState(hobby?.startedOn ?? '')
  const [error, setError] = useState<string | null>(null)

  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome ao hobby.')
    const dates = hobbyStatusPatch({ startedOn: startedOn || null }, status, todayISO())
    const data = {
      name: n,
      category: category.trim() || null,
      status,
      pillar: (pillar || null) as PillarKey | null,
      cover,
      description: description.trim() || null,
      materials: materials.trim() || null,
      startedOn: dates.startedOn ?? (startedOn || null),
    }
    // a capa enviada aqui é só dela; uma foto da galeria escolhida como capa não é apagada
    if (hobby?.cover && hobby.cover !== cover && !hobby.photos.some((p) => p.ref === hobby.cover)) void deletePhoto(hobby.cover)
    if (hobby) update.mutate({ id: hobby.id, patch: data })
    else onCreated?.(insert.mutate({ ...data, links: [], photos: [], journal: [], lastPracticed: null, rating: null, position: Date.now() }))
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome do hobby" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus={!hobby} required placeholder="ex.: Desenho" />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={80} list="hobby-categories" placeholder="ex.: Arte · aquarela" />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as HobbyStatus)} options={HOBBY_STATUSES.map((s) => ({ value: s, label: HOBBY_STATUS_LABELS[s] }))} />
        <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={[{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]} />
        <TextField label="Comecei em" type="date" value={startedOn} onChange={(e) => setStartedOn(e.target.value)} />
      </div>
      <datalist id="hobby-categories">
        {categoriesOf(all).map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} placeholder="O que é, do que você gosta nele…" />
      <TextArea label="Materiais" value={materials} onChange={(e) => setMaterials(e.target.value)} maxLength={4000} placeholder="ex.: bloco A5 300 g · aquarela 24 cores · pincéis 2, 6 e 10" />
      <PosterField label="Foto de capa" value={cover} onChange={setCover} folder="hobbies" onUploaded={(r) => uploaded.current.push(r)} />
      <p className="m-0 -mt-1 text-xs text-muted">Opcional. Sem capa, o card mostra a foto mais nova do que você fez.</p>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {hobby && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(hobby, 'Hobby excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit">{hobby ? 'Salvar' : 'Criar hobby'}</Button>
      </div>
    </form>
  )
}
