import { useRef, useState } from 'react'
import { Button, ColorField, Dialog, SelectField, TagInput, tagsFromText, tagsToText, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { MEDIA_KIND_LABELS, MEDIA_KINDS, type Genre, type MediaKind } from '@/domain/entities'
import { GENRE_QUESTIONS, topGenres } from '@/domain/genres'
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
  const [applies, setApplies] = useState<MediaKind[]>(genre?.appliesTo ?? parent?.appliesTo ?? ['filme', 'serie', 'livro'])
  const [description, setDescription] = useState(genre?.description ?? '')
  const [vibe, setVibe] = useState<string[]>(genre?.vibe ?? [])
  const [music, setMusic] = useState<string[]>(genre?.music ?? [])
  const [examples, setExamples] = useState<string[]>(tagsFromText(genre?.examples))
  const [color, setColor] = useState<string | null>(genre?.color ?? null)
  const [answers, setAnswers] = useState<Record<string, string>>(genre?.answers ?? {})
  const [refs, setRefs] = useState<string[]>(genre?.refs ?? [])
  const [error, setError] = useState<string | null>(null)
  const hasSubs = !!genre && all.some((g) => g.parentId === genre.id)
  const isSubForm = !!parentId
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
      vibe: vibe.slice(0, 40),
      music: music.slice(0, 40),
      examples: tagsToText(examples),
      color,
      answers: Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)),
      refs,
    }
    for (const r of genre?.refs ?? []) if (!refs.includes(r)) void deletePhoto(r)
    if (genre) update.mutate({ id: genre.id, patch: data })
    else insert.mutate({ ...data, favorite: false, position: Date.now() })
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus={!genre} required />
      {!hasSubs && (
        <SelectField label="É subgênero de" value={parentId} onChange={(e) => setParentId(e.target.value)} options={[{ value: '', label: 'Nenhum (é um gênero principal)' }, ...parents.map((g) => ({ value: g.id, label: g.name }))]} />
      )}
      <div className="flex flex-col gap-1.5" role="group" aria-label="Vale para">
        <span className="field-label">Vale para</span>
        <div className="flex flex-wrap gap-1.5">
          {MEDIA_KINDS.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={applies.includes(k)} onClick={() => setApplies(applies.includes(k) ? applies.filter((x) => x !== k) : [...applies, k])}>
              {MEDIA_KIND_LABELS[k]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="field-label">Cor</span>
        <ColorField label={`Cor de ${name || 'gênero'}`} value={color} onChange={setColor} allowNone noneLabel={isSubForm ? 'A cor do gênero principal' : 'Cor automática'} />
      </div>
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} placeholder="Do que se trata, com as suas palavras." />
      <TagInput label="Identidade visual e vibe" values={vibe} onChange={setVibe} max={40} maxLength={60} placeholder="ex.: velas, tweed, e Enter" />
      <TagInput label="Música que lembra" values={music} onChange={setMusic} max={40} maxLength={200} placeholder="música, álbum, artista e Enter" />
      <TagInput label="Exemplos de títulos da vibe" values={examples} onChange={setExamples} max={60} placeholder="filme, série ou livro e Enter" />
      <details className="genre-questions" open={Object.keys(answers).length > 0 || undefined}>
        <summary>Perguntas para descrever {isSubForm ? 'o subgênero' : 'o gênero'}</summary>
        <div className="flex flex-col gap-2.5 pt-2">
          {GENRE_QUESTIONS.map((q) => (
            <TextArea key={q.id} label={q.q} value={answers[q.id] ?? ''} rows={2} maxLength={2000} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
          ))}
        </div>
      </details>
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
