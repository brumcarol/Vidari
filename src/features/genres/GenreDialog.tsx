import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { useRef, useState } from 'react'
import { Button, ColorField, Dialog, SelectField, tagsFromText, tagsToText, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { MEDIA_KIND_LABELS, MEDIA_KINDS, type Genre, type MediaKind } from '@/domain/entities'
import { isMusicGenre, topGenres } from '@/domain/genres'
import { cleanLinks, LinkListField, type NamedLink } from '../common/LinkListField'
import { PhotoField } from '../explore/PhotoField'
import { PickNames } from './PickNames'

/** De que tipo é o gênero: de filmes, séries e livros, ou de música. Os dois não se misturam. */
export type GenreType = 'midia' | 'musica'
export type GenreDraft = { parentId: string | null; type?: GenreType }
const SCREEN_KINDS = MEDIA_KINDS.filter((k) => k !== 'musica')

/** Criar ou editar um gênero ou subgênero. */
export function GenreDialog({ genre, draft, onOpenChange }: { genre: Genre | null; draft: GenreDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!genre || !!draft
  const isSub = genre ? !!genre.parentId : !!draft?.parentId
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={genre ? genre.name : isSub ? 'Novo subgênero' : 'Novo gênero'} eyebrow="Gêneros">
      {open && <Form key={genre?.id ?? 'novo'} genre={genre} parentId={genre?.parentId ?? draft?.parentId ?? null} type={draft?.type} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ genre, parentId: initialParent, type: initialType, onDone }: { genre: Genre | null; parentId: string | null; type?: GenreType; onDone: () => void }) {
  const flow = useCreateFlow('genero')
  const all = useCollection('genres').data ?? []
  const insert = useInsert('genres')
  const update = useUpdate('genres')
  const remove = useRemove('genres')
  const parent = all.find((g) => g.id === initialParent) ?? null
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(genre?.name ?? '')
  const [parentId, setParentId] = useState(initialParent ?? '')
  const base = genre ?? parent
  const [type, setType] = useState<GenreType>(base ? (isMusicGenre(base) ? 'musica' : 'midia') : (initialType ?? 'midia'))
  const startApplies = (genre?.appliesTo ?? parent?.appliesTo ?? []).filter((k) => k !== 'musica')
  const [applies, setApplies] = useState<MediaKind[]>(startApplies.length ? startApplies : ['filme', 'serie', 'livro'])
  const [links, setLinks] = useState<NamedLink[]>(genre?.links ?? [])
  const [music, setMusic] = useState<string[]>(genre?.music ?? [])
  const [examples, setExamples] = useState<string[]>(tagsFromText(genre?.examples))
  const [color, setColor] = useState<string | null>(genre?.color ?? null)
  const [refs, setRefs] = useState<string[]>(genre?.refs ?? [])
  const [error, setError] = useState<string | null>(null)
  const hasSubs = !!genre && all.some((g) => g.parentId === genre.id)
  const isSubForm = !!parentId
  const parents = topGenres(all).filter((g) => g.id !== genre?.id && (isMusicGenre(g) ? 'musica' : 'midia') === type)
  const isMusic = type === 'musica'
  const pickParent = (id: string) => {
    setParentId(id)
    const p = all.find((g) => g.id === id)
    if (p && !isMusicGenre(p)) {
      const a = p.appliesTo.filter((k) => k !== 'musica')
      if (a.length) setApplies(a)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome.')
    if (!isMusic && !applies.length) return setError('Escolha pelo menos onde ele vale: filmes, séries ou livros.')
    const ln = cleanLinks(links)
    if (ln.error) return setError(ln.error)
    const data = {
      name: n,
      parentId: parentId || null,
      appliesTo: isMusic ? (['musica'] as MediaKind[]) : applies,
      links: ln.links,
      music: isMusic ? [] : music.slice(0, 40),
      examples: tagsToText(examples),
      color,
      refs,
    }
    for (const r of genre?.refs ?? []) if (!refs.includes(r)) void deletePhoto(r)
    if (genre) update.mutate({ id: genre.id, patch: data })
    else return flow.after(insert.mutate({ ...data, description: null, about: null, answers: {}, vibe: [], favorite: false, position: Date.now() }), onDone, 'Gênero criado')
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus={!genre} required />
      {!hasSubs && !isSubForm && (
        <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Tipo de gênero">
          <span className="field-label">Tipo</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['midia', 'Filmes, séries e livros'],
                ['musica', 'Música'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" role="radio" className="chip" aria-checked={type === v} aria-pressed={type === v} onClick={() => setType(v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      )}
      {!hasSubs && (
        <SelectField
          label="É subgênero de"
          value={parentId}
          onChange={(e) => pickParent(e.target.value)}
          options={[{ value: '', label: 'Nenhum (é um gênero principal)' }, ...parents.map((g) => ({ value: g.id, label: g.name }))]}
        />
      )}
      {!isMusic && (
        <div className="flex flex-col gap-1.5" role="group" aria-label="Vale para">
          <span className="field-label">Vale para</span>
          <div className="flex flex-wrap gap-1.5">
            {SCREEN_KINDS.map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={applies.includes(k)} onClick={() => setApplies(applies.includes(k) ? applies.filter((x) => x !== k) : [...applies, k])}>
                {MEDIA_KIND_LABELS[k]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="field-label">Cor</span>
        <ColorField label={`Cor de ${name || 'gênero'}`} value={color} onChange={setColor} allowNone noneLabel={isSubForm ? 'A cor do gênero principal' : 'Cor automática'} />
      </div>
      {!isMusic && <PickNames label="Música que lembra" kind="musica" value={music} onChange={setMusic} max={40} />}
      <PickNames label={isMusic ? 'Exemplos de músicas e álbuns' : 'Exemplos de títulos'} kind={isMusic ? 'musica' : 'midia'} value={examples} onChange={setExamples} max={60} />
      <p className="m-0 text-sm text-muted">A descrição, o sobre e as perguntas você escreve na própria página {isSubForm ? 'do subgênero' : 'do gênero'}.</p>
      <PhotoField label="Fotos e referências visuais" value={refs} onChange={setRefs} folder="generos" onUploaded={(r) => uploaded.current.push(r)} />
      <LinkListField label="Referências (links para ler, ver ou ouvir mais)" value={links} onChange={setLinks} max={50} />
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
        {!genre && <FlowAnother flow={flow} />}
        <Button
          variant="secondary"
          onClick={() => {
            for (const r of uploaded.current) void deletePhoto(r)
            onDone()
          }}
        >
          Cancelar
        </Button>
        {!genre && <AndOpenButton flow={flow} />}
        <Button type="submit">{genre ? 'Salvar' : 'Criar'}</Button>
      </div>
    </form>
  )
}
