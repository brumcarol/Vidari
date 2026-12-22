import { useRef, useState } from 'react'
import { Button, Dialog, FormHead, FormMore, FormSection, SelectField, TagInput, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { HOBBY_STATUSES, type Hobby, type HobbyStatus } from '@/domain/entities'
import { categoryTree, HOBBY_STATUS_LABELS, hobbyStatusPatch, materialsOf, materialsToText, splitCategory } from '@/domain/hobbies'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { todayISO } from '@/lib/format'
import { PosterField } from '../watch/parts'
import { HobbyIconField } from './HobbyIcon'
import { FlowAnother, useCreateFlow } from '../common/createFlow'

/** Criar ou editar as informações de um hobby. */
export function HobbyDialog({ hobby, open, onOpenChange, onCreated }: { hobby: Hobby | null; open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={hobby ? `Editar ${hobby.name}` : 'Novo hobby'} eyebrow="Hobbies">
      {open && <Form key={hobby?.id ?? 'novo'} hobby={hobby} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function Form({ hobby, onDone, onCreated }: { hobby: Hobby | null; onDone: () => void; onCreated?: (id: string) => void }) {
  const flow = useCreateFlow()
  const all = useCollection('hobbies').data ?? []
  const tree = categoryTree(all)
  const insert = useInsert('hobbies')
  const update = useUpdate('hobbies')
  const remove = useRemove('hobbies')
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(hobby?.name ?? '')
  const [category, setCategory] = useState(splitCategory(hobby?.category).cat)
  const [subcat, setSubcat] = useState(splitCategory(hobby?.category).sub)
  const [status, setStatus] = useState<HobbyStatus>(hobby?.status ?? 'quero')
  const [pillar, setPillar] = useState<string>(hobby?.pillar ?? '')
  const [cover, setCover] = useState<string | null>(hobby?.cover ?? null)
  const [icon, setIcon] = useState<string | null>(hobby?.icon ?? null)
  const [iconBg, setIconBg] = useState<string | null>(hobby?.iconBg ?? null)
  const [description, setDescription] = useState(hobby?.description ?? '')
  const [materials, setMaterials] = useState<string[]>(materialsOf(hobby?.materials))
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
      category: [category.trim(), subcat.trim()].filter(Boolean).join(' · ') || null,
      status,
      pillar: (pillar || null) as PillarKey | null,
      cover,
      icon,
      iconBg,
      description: description.trim() || null,
      materials: materialsToText(materials),
      startedOn: dates.startedOn ?? (startedOn || null),
    }
    // a capa enviada aqui é só dela; uma foto da galeria escolhida como capa não é apagada
    if (hobby?.cover && hobby.cover !== cover && !hobby.photos.some((p) => p.ref === hobby.cover)) void deletePhoto(hobby.cover)
    // o ícone enviado fica na galeria de ícones (22/12): trocar não apaga o arquivo
    if (hobby) update.mutate({ id: hobby.id, patch: data })
    else {
      const id = insert.mutate({ ...data, links: [], photos: [], journal: [], lastPracticed: null, rating: null, position: Date.now() })
      if (flow.ctx?.another) return flow.after(id, onDone, 'Hobby criado')
      onCreated?.(id)
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <FormHead>
        <TextField label="Nome do hobby" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus={!hobby} required placeholder="ex.: Desenho" />
      </FormHead>
      <FormSection title="Ícone">
        <HobbyIconField name={name} pillar={(pillar || null) as PillarKey | null} icon={icon} bg={iconBg} onIcon={setIcon} onBg={setIconBg} />
      </FormSection>
      <FormSection title="O básico">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={40} list="hobby-categories" placeholder="ex.: Arte" />
          <TextField label="Subcategoria" value={subcat} onChange={(e) => setSubcat(e.target.value)} maxLength={39} list="hobby-subcategories" placeholder="ex.: aquarela" disabled={!category.trim()} />
          <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as HobbyStatus)} options={HOBBY_STATUSES.map((s) => ({ value: s, label: HOBBY_STATUS_LABELS[s] }))} />
          <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={[{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]} />
          <TextField label="Comecei em" type="date" value={startedOn} onChange={(e) => setStartedOn(e.target.value)} />
        </div>
      </FormSection>
      <datalist id="hobby-categories">
        {tree.map((c) => (
          <option key={c.cat} value={c.cat} />
        ))}
      </datalist>
      <datalist id="hobby-subcategories">
        {(tree.find((c) => c.cat === category.trim())?.subs ?? []).map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <FormSection title="Sobre">
        <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} placeholder="O que é, do que você gosta nele…" />
        <TagInput label="Materiais" values={materials} onChange={setMaterials} max={80} maxLength={200} placeholder="ex.: bloco A5 300 g e Enter" />
      </FormSection>
      <FormMore title="Foto de capa (opcional)" open={!!hobby?.cover}>
        <PosterField label="Foto de capa" value={cover} onChange={setCover} folder="hobbies" onUploaded={(r) => uploaded.current.push(r)} />
        <p className="m-0 -mt-1 text-xs text-muted">Aparece no topo da página do hobby. O cartão mostra o ícone.</p>
      </FormMore>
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
        {!hobby && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit">{hobby ? 'Salvar' : 'Criar hobby'}</Button>
      </div>
    </form>
  )
}
