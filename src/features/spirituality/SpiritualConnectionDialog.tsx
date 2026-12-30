import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField, PillGroup } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { BUILTIN_SPIRITUAL_TYPES, type SpiritualConnection } from '@/domain/entities'
import { packMoment, unpackMoment, type MomentMore } from '@/domain/connection'
import { DraftPages, PageLinks, useLinkTo } from '../spirit/PageLinks'
import { MomentFields } from './MomentFields'
import { formatTime, todayISO } from '@/lib/format'

const NEW_TYPE = '__novo__'
const DURATIONS = [5, 10, 15, 30, 60]

/**
 * Registro de conexão espiritual. Grava em `spiritual_connections`, que é o
 * histórico da área de Espiritualidade (a mesma tabela que a página vai usar).
 */
export function SpiritualConnectionDialog({ open, edit, onOpenChange }: { open: boolean; /** um momento já guardado, para mudar ou excluir */ edit?: SpiritualConnection | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={edit ? 'Momento de conexão' : 'Registrar conexão espiritual'} description="Pode ser uma oração, uma leitura, um ritual ou só um momento de conexão.">
      {open && <MomentForm key={edit?.id ?? 'novo'} edit={edit ?? null} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

/** `onDone(true)` quando guardou. */
export function MomentForm({ edit, onDone }: { edit: SpiritualConnection | null; onDone: (saved?: boolean) => void }) {
  const old = unpackMoment(edit?.extraNotes)
  const update = useUpdate('spiritual_connections')
  const remove = useRemove('spiritual_connections')
  const customData = useCollection('spiritual_types').data
  const insert = useInsert('spiritual_connections')
  const insertType = useInsert('spiritual_types')
  const types = useMemo(() => [...BUILTIN_SPIRITUAL_TYPES, ...(customData ?? []).map((t) => t.name).filter((n) => !(BUILTIN_SPIRITUAL_TYPES as readonly string[]).includes(n)).sort((a, b) => a.localeCompare(b, 'pt-BR'))], [customData])

  const [type, setType] = useState<string>(edit?.type ?? BUILTIN_SPIRITUAL_TYPES[0])
  const [newType, setNewType] = useState('')
  const [title, setTitle] = useState(edit?.title ?? '')
  const [notes, setNotes] = useState(edit?.notes ?? '')
  const [date, setDate] = useState(edit?.date ?? todayISO())
  const [time, setTime] = useState(edit ? (edit.time ?? '') : formatTime(new Date()))
  const [duration, setDuration] = useState(edit?.durationMinutes ? String(edit.durationMinutes) : '')
  const [extra, setExtra] = useState(old.notes)
  const [more, setMore] = useState<MomentMore>({ antes: old.antes, depois: old.depois, usei: old.usei, intencao: old.intencao })
  const [leaves, setLeaves] = useState<string[]>([])
  const link = useLinkTo()
  const [error, setError] = useState<string | null>(null)

  const addType = () => {
    const name = newType.trim()
    if (!name) return
    if (!types.some((t) => t.toLowerCase() === name.toLowerCase())) insertType.mutate({ name })
    setType(types.find((t) => t.toLowerCase() === name.toLowerCase()) ?? name)
    setNewType('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (type === NEW_TYPE) return setError('Adicione o novo tipo ou escolha um da lista.')
    const minutes = duration.trim() === '' ? null : Number(duration)
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440)) return setError('Informe a duração em minutos (de 0 a 1440).')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Informe uma data válida.')
    const row = {
      type,
      title: title.trim() || null,
      notes: notes.trim() || null,
      date,
      time: /^\d{2}:\d{2}$/.test(time) ? time : null,
      durationMinutes: minutes,
      extraNotes: packMoment(more, extra),
    }
    if (edit) update.mutate({ id: edit.id, patch: row })
    else link({ type: 'conexao', id: insert.mutate(row) }, leaves)
    toast({ message: edit ? 'Momento guardado.' : 'Conexão espiritual registrada.' })
    onDone(true)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <SelectField label="Tipo de conexão" value={type} onChange={(e) => setType(e.target.value)} options={[...types.map((t) => ({ value: t, label: t })), { value: NEW_TYPE, label: '+ Adicionar novo tipo…' }]} />
      {type === NEW_TYPE && (
        <div className="flex items-end gap-2">
          <TextField label="Nome do novo tipo" className="flex-1" value={newType} maxLength={80} onChange={(e) => setNewType(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addType())} autoFocus />
          <Button type="button" variant="secondary" onClick={addType} disabled={!newType.trim()}>
            <Plus /> Adicionar
          </Button>
        </div>
      )}
      <TextField label="Nome ou título (opcional)" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} placeholder={type !== NEW_TYPE ? type : ''} />
      <TextArea label="Descrição ou anotações (opcional)" value={notes} maxLength={20000} onChange={(e) => setNotes(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      <div>
        <TextField label="Duração (minutos)" type="number" inputMode="numeric" min={0} max={1440} value={duration} onChange={(e) => setDuration(e.target.value)} />
        <PillGroup active={duration} className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Durações rápidas">
          {DURATIONS.map((d) => (
            <button key={d} type="button" onClick={() => setDuration(String(d))} className="chip" aria-pressed={duration === String(d)}>
              {d} min
            </button>
          ))}
        </PillGroup>
      </div>
      <MomentFields value={more} onChange={setMore} />
      <TextArea label="Observações adicionais (opcional)" value={extra} maxLength={20000} onChange={(e) => setExtra(e.target.value)} rows={2} />
      <div className="flex flex-col gap-1.5">
        <span className="field-label">Páginas do Livro das Sombras</span>
        {edit ? <PageLinks me={{ type: 'conexao', id: edit.id }} want="folha" /> : <DraftPages picked={leaves} onChange={setLeaves} />}
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {edit && (
          <Button type="button" variant="ghost" className="mr-auto" onClick={() => (remove.mutate(edit, 'Momento na Lixeira'), onDone())}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={() => onDone()}>
          Cancelar
        </Button>
        <Button type="submit">{edit ? 'Salvar' : 'Registrar'}</Button>
      </div>
    </form>
  )
}
