import { useRef, useState } from 'react'
import { Button, Dialog, SelectField, TagInput, TextArea, TextField } from '@/design-system/components'
import { peopleOf, peopleToText, peopleUsed } from '@/domain/watch'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { TITLE_STATUSES, type Season, type Title, type TitleKind, type TitleStatus } from '@/domain/entities'
import { platformsOf, statusLabel, statusPatch, TITLE_KIND_LABELS } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { GenrePicker, PosterField } from './parts'
import { FlowAnother, useCreateFlow } from '../common/createFlow'

/** Criar ou editar as informações de um filme ou série. */
export function TitleDialog({ kind, title, open, onOpenChange, onCreated }: { kind: TitleKind; title: Title | null; open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const L = TITLE_KIND_LABELS[kind]
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title ? `Editar ${title.title}` : L.novo} eyebrow={`Assistir › ${L.many}`}>
      {open && <Form key={title?.id ?? 'novo'} kind={kind} title={title} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

/** Temporadas novas: N temporadas com E episódios cada. */
export function makeSeasons(count: number, episodes: number, from = 1): Season[] {
  return Array.from({ length: count }, (_, i) => ({ id: newId().slice(0, 8), number: from + i, episodes: Array.from({ length: episodes }, (_, j) => ({ id: newId().slice(0, 8), number: j + 1, watched: false })) }))
}

const num = (s: string) => (s.trim() && Number.isFinite(Number(s)) ? Math.round(Number(s)) : null)

function Form({ kind, title, onDone, onCreated }: { kind: TitleKind; title: Title | null; onDone: () => void; onCreated?: (id: string) => void }) {
  const flow = useCreateFlow()
  const titles = useCollection('titles').data ?? []
  const franchises = useCollection('franchises').data ?? []
  const insert = useInsert('titles')
  const update = useUpdate('titles')
  // o pôster que foi para o Arquivo visual (M8) continua lá: não apaga o arquivo
  const visualRefs = useCollection('visual_refs').data
  const remove = useRemove('titles')
  const insertFranchise = useInsert('franchises')
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(title?.title ?? '')
  const [original, setOriginal] = useState(title?.originalTitle ?? '')
  const [year, setYear] = useState(title?.year ? String(title.year) : '')
  const [status, setStatus] = useState<TitleStatus>(title?.status ?? 'quero')
  const [platform, setPlatform] = useState(title?.platform ?? '')
  const [minutes, setMinutes] = useState(title?.minutes ? String(title.minutes) : '')
  const [seasonCount, setSeasonCount] = useState('1')
  const [epCount, setEpCount] = useState('8')
  const [genreIds, setGenreIds] = useState<string[]>(title?.genreIds ?? [])
  const [poster, setPoster] = useState<string | null>(title?.poster ?? null)
  const [synopsis, setSynopsis] = useState(title?.synopsis ?? '')
  const [creators, setCreators] = useState<string[]>(peopleOf(title?.creators))
  const [cast, setCast] = useState<string[]>(peopleOf(title?.castList))
  const [startedOn, setStartedOn] = useState(title?.startedOn ?? '')
  const [finishedOn, setFinishedOn] = useState(title?.finishedOn ?? '')
  const [withWhom, setWithWhom] = useState<string[]>(peopleOf(title?.watchedWith))
  const [franchiseId, setFranchiseId] = useState(title?.franchiseId ?? '')
  const [newFranchise, setNewFranchise] = useState('')
  const [order, setOrder] = useState(title?.franchiseOrder ? String(title.franchiseOrder) : '')
  const [error, setError] = useState<string | null>(null)

  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError(`Dê um nome ${kind === 'serie' ? 'à série' : 'ao filme'}.`)
    const y = num(year)
    if (y !== null && (y < 1870 || y > 2200)) return setError('O ano precisa estar entre 1870 e 2200.')
    const m = num(minutes)
    if (m !== null && (m < 0 || m > 1500)) return setError('A duração precisa estar entre 0 e 1500 minutos.')
    let fid: string | null = franchiseId === 'nova' ? null : franchiseId || null
    if (kind === 'filme' && franchiseId === 'nova') {
      const fn = newFranchise.trim()
      if (!fn) return setError('Dê um nome à franquia nova.')
      fid = insertFranchise.mutate({ name: fn, position: Date.now() })
    }
    const today = todayISO()
    const dates = statusPatch({ startedOn: startedOn || null, finishedOn: finishedOn || null }, status, today)
    const data = {
      title: n,
      originalTitle: original.trim() || null,
      year: y,
      platform: platform.trim() || null,
      minutes: kind === 'filme' ? m : (title?.minutes ?? null),
      genreIds,
      poster,
      synopsis: synopsis.trim() || null,
      creators: peopleToText(creators, 1000),
      castList: peopleToText(cast, 2000),
      startedOn: dates.startedOn ?? (startedOn || null),
      finishedOn: dates.finishedOn ?? (finishedOn || null),
      watchedWith: peopleToText(withWhom, 200),
      franchiseId: kind === 'filme' ? fid : null,
      franchiseOrder: kind === 'filme' && fid ? num(order) : null,
      status,
    }
    if (title?.poster && title.poster !== poster && !(visualRefs ?? []).some((r) => !r.deletedAt && r.image === title.poster)) void deletePhoto(title.poster)
    if (title) update.mutate({ id: title.id, patch: data })
    else {
      const sc = Math.min(Math.max(num(seasonCount) ?? 0, 0), 50)
      const ec = Math.min(Math.max(num(epCount) ?? 0, 0), 200)
      const id = insert.mutate({ ...data, kind, rating: null, seasons: kind === 'serie' ? makeSeasons(sc, ec) : [], characters: [], soundtrack: [], favorites: [], position: Date.now() })
      if (flow.ctx?.another) return flow.after(id, onDone, 'Criado')
      onCreated?.(id)
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label={kind === 'serie' ? 'Nome da série' : 'Nome do filme'} value={name} onChange={(e) => setName(e.target.value)} maxLength={300} autoFocus={!title} required />
      <TextField label="Título original" value={original} onChange={(e) => setOriginal(e.target.value)} maxLength={300} hint="Opcional, se for diferente." />
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
        <TextField label="Ano" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as TitleStatus)} options={TITLE_STATUSES.map((s) => ({ value: s, label: statusLabel(s, kind) }))} />
        <TextField label="Onde assistir" value={platform} onChange={(e) => setPlatform(e.target.value)} maxLength={80} list="title-platforms" placeholder="ex.: Netflix" />
      </div>
      <datalist id="title-platforms">
        {platformsOf(titles).map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      {kind === 'filme' ? (
        <TextField label="Duração (minutos)" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, '').slice(0, 4))} />
      ) : (
        !title && (
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Temporadas" inputMode="numeric" value={seasonCount} onChange={(e) => setSeasonCount(e.target.value.replace(/\D/g, '').slice(0, 2))} hint="Dá para mudar depois." />
            <TextField label="Episódios por temporada" inputMode="numeric" value={epCount} onChange={(e) => setEpCount(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          </div>
        )
      )}
      <GenrePicker kind={kind} value={genreIds} onChange={setGenreIds} />
      <PosterField label="Pôster" value={poster} onChange={setPoster} folder="posteres" onUploaded={(r) => uploaded.current.push(r)} />
      <TextArea label="Sinopse" value={synopsis} onChange={(e) => setSynopsis(e.target.value)} maxLength={6000} />
      <TagInput label={kind === 'serie' ? 'Criação' : 'Direção e roteiro'} values={creators} onChange={setCreators} suggestions={peopleUsed(titles, 'creators')} placeholder="+ nome e Enter" />
      <TagInput label="Elenco principal" values={cast} onChange={setCast} suggestions={peopleUsed(titles, 'castList')} placeholder="+ nome e Enter" />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Comecei" type="date" value={startedOn} onChange={(e) => setStartedOn(e.target.value)} />
        <TextField label="Terminei" type="date" value={finishedOn} onChange={(e) => setFinishedOn(e.target.value)} />
      </div>
      <TagInput label="Vi com" values={withWhom} onChange={setWithWhom} suggestions={peopleUsed(titles, 'watchedWith')} placeholder="ex.: sozinha e Enter" />
      {kind === 'filme' && (
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-[2fr_1fr]">
          <SelectField
            label="Faz parte de uma franquia?"
            value={franchiseId}
            onChange={(e) => setFranchiseId(e.target.value)}
            options={[{ value: '', label: 'Não' }, ...franchises.map((f) => ({ value: f.id, label: f.name })), { value: 'nova', label: '+ Franquia nova…' }]}
          />
          {franchiseId && <TextField label="Ordem na franquia" inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="ex.: 2" />}
          {franchiseId === 'nova' && <TextField label="Nome da franquia" value={newFranchise} onChange={(e) => setNewFranchise(e.target.value)} maxLength={200} />}
        </div>
      )}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {title && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(title, kind === 'serie' ? 'Série excluída' : 'Filme excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!title && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit">{title ? 'Salvar' : kind === 'serie' ? 'Criar série' : 'Criar filme'}</Button>
      </div>
    </form>
  )
}
