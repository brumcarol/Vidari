import { useRef, useState } from 'react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { MEDIA_KIND_LABELS, MEDIA_KINDS, type Genre, type MediaKind } from '@/domain/entities'
import { topGenres } from '@/domain/genres'
import { PhotoField } from '../explore/PhotoField'

export type GenreDraft = { parentId: string | null }

/** Criar ou editar um gênero ou subgênero. */
export function GenreDialog({ genre, draft, onOpenChange }: { genre: Genre | null; draft: GenreDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!genre || !!draft
  const isSub = genre ? !!genre.parentId : !!draft?.parentId
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={genre ? genre.name : isSub ? 'Novo subgênero' : 'Novo gênero'} eyebrow="Gêneros">
      {open && <Form key={genre?.id ?? 'novo'} genre={genre} parentId={genre?.parentId ?? draft?.parentId ?? null} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ genre, parentId: initialParent, onDone }: { genre: Genre | null; parentId: string | null; onDone: () => void }) {
  const all = useCollection('genres').data ?? []
  const insert = useInsert('genres')
  const update = useUpdate('genres')
  const remove = useRemove('genres')
  const parent = all.find((g) => g.id === initialParent) ?? null
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(genre?.name ?? '')
  const [parentId, setParentId] = useState(initialParent ?? '')
  const [applies, setApplies] = useState<MediaKind[]>(genre?.appliesTo ?? parent?.appliesTo ?? [...MEDIA_KINDS])
  const [description, setDescription] = useState(genre?.description ?? '')
  const [vibe, setVibe] = useState((genre?.vibe ?? []).join(', '))
  const [examples, setExamples] = useState(genre?.examples ?? '')
  const [refs, setRefs] = useState<string[]>(genre?.refs ?? [])
  const [error, setError] = useState<string | null>(null)
  const hasSubs = !!genre && all.some((g) => g.parentId === genre.id)
  const parents = topGenres(all).filter((g) => g.id !== genre?.id)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome.')
    if (!applies.length) return setError('Escolha pelo menos onde ele vale: filmes, séries ou livros.')
    const data = {
      name: n,
      parentId: parentId || null,
      appliesTo: applies,
      description: description.trim() || null,
      vibe: [...new Set(vibe.split(',').map((v) => v.trim()).filter(Boolean))].slice(0, 40),
      examples: examples.trim() || null,
      refs,
    }
    for (const r of genre?.refs ?? []) if (!refs.includes(r)) void deletePhoto(r)
    if (genre) update.mutate({ id: genre.id, patch: data })
    else insert.mutate({ ...data, answers: {}, music: [], favorite: false, position: Date.now() })
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus={!genre} required />
      {!hasSubs && (
        <SelectField label="É subgênero de" value={parentId} onChange={(e) => setParentId(e.target.value)} options={[{ value: '', label: 'Nenhum (é um gênero principal)' }, ...parents.map((g) => ({ value: g.id, label: g.name }))]} />
      )}
      <fieldset className="m-0 flex flex-wrap items-center gap-3 border-0 p-0">
        <legend className="field-label mb-1">Vale para</legend>
        {MEDIA_KINDS.map((k) => (
          <label key={k} className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={applies.includes(k)} onChange={(e) => setApplies(e.target.checked ? [...applies, k] : applies.filter((x) => x !== k))} /> {MEDIA_KIND_LABELS[k]}
          </label>
        ))}
      </fieldset>
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} placeholder="Do que se trata, com as suas palavras." />
      <TextField label="A vibe" value={vibe} onChange={(e) => setVibe(e.target.value)} hint="Palavras separadas por vírgula, ex.: narrador não confiável, reviravolta, clima frio" />
      <TextArea label="Exemplos de títulos da vibe" value={examples} onChange={(e) => setExamples(e.target.value)} maxLength={4000} placeholder="Filmes, séries e livros, mesmo os que você ainda não viu." />
      <PhotoField label="Referências visuais" value={refs} onChange={setRefs} folder="generos" onUploaded={(r) => uploaded.current.push(r)} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {genre && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(genre, hasSubs ? 'Gênero excluído (os subgêneros também saem da lista)' : 'Gênero excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            for (const r of uploaded.current) void deletePhoto(r)
            onDone()
          }}
        >
          Cancelar
        </Button>
        <Button type="submit">{genre ? 'Salvar' : 'Criar'}</Button>
      </div>
    </form>
  )
}
