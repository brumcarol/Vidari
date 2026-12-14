import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Archive, Copy, FolderPlus, PenLine, Tag, Tags, Trash2, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Poem } from '@/domain/entities'
import { firstLine, inRange, matchesPoem, poemName, sortPoems, type DateRange, type PoemSort } from '@/domain/poems'
import { useUpdate } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { Button, Dialog, EmptyState, Segmented, TagInput } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { FavStar } from '../common/FavStar'
import { usePoemActions, usePoemPrefs, usePoemsData } from './data'
import { PoemCard, poemHref, whenText } from './cards'
import { useMeta } from './PoemPage'

const RANGES: { value: DateRange; label: string }[] = [
  { value: 'tudo', label: 'Qualquer data' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: 'ano', label: 'Este ano' },
]
const SORTS: { value: PoemSort; label: string }[] = [
  { value: 'editado', label: 'Editados por último' },
  { value: 'criado', label: 'Criados por último' },
  { value: 'titulo', label: 'Título (A–Z)' },
]

/** Caderno de Poemas › Biblioteca: todos os poemas, com busca no texto inteiro, filtros e ações em vários de uma vez. */
export function PoemLibraryPage() {
  const page = pageByKey('poemas-biblioteca')!
  const data = usePoemsData()
  const prefs = usePoemPrefs()
  const actions = usePoemActions()
  const meta = useMeta(data.poems)
  const [q, setQ] = useState('')
  const [range, setRange] = useState<DateRange>('tudo')
  const [cat, setCat] = useState('')
  const [tag, setTag] = useState('')
  const [col, setCol] = useState('')
  const [fav, setFav] = useState(false)
  const [archived, setArchived] = useState(false)
  const [sort, setSort] = useState<PoemSort>('editado')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [bulk, setBulk] = useState<'colecao' | 'etiquetas' | 'categoria' | null>(null)
  const view = prefs.value.view

  const list = useMemo(() => {
    const c = data.collections.find((x) => x.id === col)
    return sortPoems(
      data.poems.filter(
        (p) =>
          p.archived === archived &&
          (!fav || p.favorite) &&
          (!cat || (p.category ?? '').trim().toLowerCase() === cat.toLowerCase()) &&
          (!tag || p.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) &&
          (!c || c.poemIds.includes(p.id)) &&
          inRange(p.editedAt, range) &&
          matchesPoem(p, q),
      ),
      sort,
    )
  }, [data.poems, data.collections, archived, fav, cat, tag, col, range, q, sort])
  const versionsOf = (id: string) => data.versions.filter((v) => v.poemId === id).length
  const chosen = data.poems.filter((p) => sel.has(p.id))
  const pick = (id: string, on: boolean) => {
    const n = new Set(sel)
    if (on) n.add(id)
    else n.delete(id)
    setSel(n)
  }
  const filtered = !!(q || range !== 'tudo' || cat || tag || col || fav)
  const clear = () => (setQ(''), setRange('tudo'), setCat(''), setTag(''), setCol(''), setFav(false))
  const archivedCount = data.poems.filter((p) => p.archived).length

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <Link to={'/palavras/poemas/poema/novo' as never} search={{ modo: 'escrever' } as never} className="btn btn-primary">
            <PenLine aria-hidden /> Escrever
          </Link>
          <Segmented label="Mostrar como" value={view} onChange={(v) => prefs.save({ view: v })} options={[{ value: 'grade', label: 'Grade' }, { value: 'lista', label: 'Lista' }]} />
          <SearchBox value={q} onChange={setQ} label="Buscar no título e no texto" className="ml-auto" />
        </div>
        <div className="filter-bar" role="group" aria-label="Filtrar os poemas">
          <select className="input input-sm" aria-label="Quando" value={range} onChange={(e) => setRange(e.target.value as DateRange)}>
            {RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          {meta.categories.length > 0 && (
            <select className="input input-sm" aria-label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Toda categoria</option>
              {meta.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          {meta.tags.length > 0 && (
            <select className="input input-sm" aria-label="Etiqueta" value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">Toda etiqueta</option>
              {meta.tags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}
          {data.collections.length > 0 && (
            <select className="input input-sm" aria-label="Coleção" value={col} onChange={(e) => setCol(e.target.value)}>
              <option value="">Toda coleção</option>
              {data.collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <FavFilter on={fav} onChange={setFav} />
          <select className="input input-sm" aria-label="Ordem" value={sort} onChange={(e) => setSort(e.target.value as PoemSort)}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <button type="button" className="chip" aria-pressed={archived} onClick={() => (setArchived(!archived), setSel(new Set()))}>
            Arquivados{archivedCount ? ` (${archivedCount})` : ''}
          </button>
          {filtered && (
            <button type="button" className="pm-linkbtn" onClick={clear}>
              limpar filtros
            </button>
          )}
        </div>

        {sel.size > 0 && (
          <div className="pm-bulk" role="toolbar" aria-label="Ações nos poemas selecionados">
            <b>
              {sel.size} {sel.size === 1 ? 'selecionado' : 'selecionados'}
            </b>
            <Button size="sm" variant="secondary" onClick={() => setBulk('colecao')}>
              <FolderPlus /> Pôr em coleção
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setBulk('etiquetas')}>
              <Tags /> Etiquetas
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setBulk('categoria')}>
              <Tag /> Categoria
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                for (const p of chosen) actions.duplicate(p)
                setSel(new Set())
              }}
            >
              <Copy /> Duplicar
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                for (const p of chosen) actions.update.mutate({ id: p.id, patch: { archived: !archived } })
                toast({ message: archived ? 'Voltaram para a Biblioteca.' : `${chosen.length} ${chosen.length === 1 ? 'poema arquivado' : 'poemas arquivados'}.` })
                setSel(new Set())
              }}
            >
              <Archive /> {archived ? 'Desarquivar' : 'Arquivar'}
            </Button>
            <Button size="sm" variant="danger" onClick={() => actions.removeWithConfirm(chosen) && setSel(new Set())}>
              <Trash2 /> Excluir…
            </Button>
            <span className="ml-auto flex gap-2">
              {sel.size < list.length && (
                <button type="button" className="pm-linkbtn" onClick={() => setSel(new Set(list.map((p) => p.id)))}>
                  selecionar todos ({list.length})
                </button>
              )}
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Limpar a seleção" onClick={() => setSel(new Set())}>
                <X aria-hidden />
              </button>
            </span>
          </div>
        )}

        {data.loading && !data.poems.length ? (
          <p className="text-sm text-muted">Carregando os poemas…</p>
        ) : data.error && !data.poems.length ? (
          <p role="alert" className="card m-0 p-4 text-sm">
            Não deu para carregar os poemas agora. Confira a internet e tente de novo.
          </p>
        ) : !list.length ? (
          <div className="card">
            {filtered ? (
              <EmptyState title="Nenhum poema com esses filtros.">
                <button type="button" className="pm-linkbtn" onClick={clear}>
                  Limpar os filtros
                </button>
              </EmptyState>
            ) : archived ? (
              <EmptyState title="Nenhum poema arquivado.">Arquivar tira o poema da Biblioteca sem apagar.</EmptyState>
            ) : (
              <EmptyState title="A Biblioteca está vazia.">Escreva o primeiro poema: só o texto é preciso.</EmptyState>
            )}
          </div>
        ) : view === 'grade' ? (
          <ul className="pm-grid" aria-label="Poemas">
            {list.map((p) => (
              <PoemCard key={p.id} poem={p} versions={versionsOf(p.id)} selected={sel.has(p.id)} onSelect={(on) => pick(p.id, on)} />
            ))}
          </ul>
        ) : (
          <ul className="pm-rows" aria-label="Poemas">
            {list.map((p) => (
              <PoemRow key={p.id} poem={p} selected={sel.has(p.id)} onSelect={(on) => pick(p.id, on)} onFav={() => actions.toggleFav(p)} />
            ))}
          </ul>
        )}
        {list.length > 0 && (
          <p className="pm-hint">
            {list.length} {list.length === 1 ? 'poema' : 'poemas'}. Marque a caixinha de um poema para fazer algo em vários de uma vez.
          </p>
        )}
      </div>
      <BulkCollection open={bulk === 'colecao'} onOpenChange={(o) => !o && setBulk(null)} poems={chosen} onDone={() => setSel(new Set())} />
      <BulkTags open={bulk === 'etiquetas'} onOpenChange={(o) => !o && setBulk(null)} poems={chosen} suggestions={meta.tags} />
      <BulkCategory open={bulk === 'categoria'} onOpenChange={(o) => !o && setBulk(null)} poems={chosen} categories={meta.categories} />
    </>
  )
}

function PoemRow({ poem, selected, onSelect, onFav }: { poem: Poem; selected: boolean; onSelect: (on: boolean) => void; onFav: () => void }) {
  const first = firstLine(poem.body)
  return (
    <li className={cn('pm-row', selected && 'is-selected')}>
      <input type="checkbox" checked={selected} aria-label={`Selecionar ${poemName(poem)}`} onChange={(e) => onSelect(e.target.checked)} />
      <Link to={poemHref(poem.id) as never} className="pm-row-main">
        <b>{poemName(poem)}</b>
        {poem.title && first && <span className="pm-row-first">{first}</span>}
      </Link>
      <span className="pm-row-meta">
        {poem.status === 'rascunho' && <span className="pm-badge">rascunho</span>}
        {poem.category && <span className="pm-badge">{poem.category}</span>}
        {poem.tags.slice(0, 3).map((t) => (
          <span key={t} className="pm-badge is-tag">
            #{t}
          </span>
        ))}
        <span className="text-xs text-muted">{whenText(poem.editedAt)}</span>
      </span>
      <FavStar on={poem.favorite} label={poemName(poem)} onChange={onFav} />
    </li>
  )
}

function BulkCollection({ open, onOpenChange, poems, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; poems: Poem[]; onDone: () => void }) {
  const data = usePoemsData()
  const update = useUpdate('poem_collections')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Pôr em coleção" eyebrow={`${poems.length} ${poems.length === 1 ? 'poema' : 'poemas'}`}>
      <div className="flex flex-col gap-3">
        {data.collections.length ? (
          <>
            <p className="m-0 text-sm text-muted">Escolha uma ou várias. O poema não é copiado: a coleção só aponta para ele.</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Coleções">
              {data.collections.map((c) => (
                <button key={c.id} type="button" className="chip" aria-pressed={picked.has(c.id)} onClick={() => setPicked((s) => (s.has(c.id) ? new Set([...s].filter((x) => x !== c.id)) : new Set([...s, c.id])))}>
                  {c.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="m-0 text-sm text-muted">
            Ainda não há coleções.{' '}
            <Link to={'/palavras/poemas/colecoes' as never} className="font-semibold text-brand">
              Criar uma em Coleções
            </Link>
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!picked.size}
            onClick={() => {
              for (const c of data.collections.filter((x) => picked.has(x.id))) {
                const add = poems.map((p) => p.id).filter((id) => !c.poemIds.includes(id))
                if (add.length) update.mutate({ id: c.id, patch: { poemIds: [...c.poemIds, ...add] } })
              }
              toast({ message: picked.size === 1 ? 'Pronto: estão na coleção.' : `Pronto: estão nas ${picked.size} coleções.` })
              setPicked(new Set())
              onOpenChange(false)
              onDone()
            }}
          >
            Pôr
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function BulkTags({ open, onOpenChange, poems, suggestions }: { open: boolean; onOpenChange: (o: boolean) => void; poems: Poem[]; suggestions: string[] }) {
  const update = useUpdate('poems')
  const [add, setAdd] = useState<string[]>([])
  const [remove, setRemove] = useState<string[]>([])
  const present = [...new Set(poems.flatMap((p) => p.tags))]
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Etiquetas" eyebrow={`${poems.length} ${poems.length === 1 ? 'poema' : 'poemas'}`}>
      <div className="flex flex-col gap-3">
        <TagInput label="Pôr as etiquetas" values={add} onChange={setAdd} suggestions={suggestions} max={30} maxLength={60} />
        {present.length > 0 && (
          <div className="pm-field" role="group" aria-label="Tirar etiquetas">
            <span className="field-label">Tirar (toque para marcar)</span>
            <div className="flex flex-wrap gap-1.5">
              {present.map((t) => (
                <button key={t} type="button" className="chip" aria-pressed={remove.includes(t)} onClick={() => setRemove(remove.includes(t) ? remove.filter((x) => x !== t) : [...remove, t])}>
                  #{t}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!add.length && !remove.length}
            onClick={() => {
              for (const p of poems) {
                const low = (x: string) => x.toLowerCase()
                const tags = [...p.tags.filter((t) => !remove.map(low).includes(low(t))), ...add.filter((t) => !p.tags.map(low).includes(low(t)))].slice(0, 30)
                if (tags.join('|') !== p.tags.join('|')) update.mutate({ id: p.id, patch: { tags } })
              }
              setAdd([])
              setRemove([])
              onOpenChange(false)
              toast({ message: 'Etiquetas atualizadas.' })
            }}
          >
            Salvar
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function BulkCategory({ open, onOpenChange, poems, categories }: { open: boolean; onOpenChange: (o: boolean) => void; poems: Poem[]; categories: string[] }) {
  const update = useUpdate('poems')
  const [value, setValue] = useState('')
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Categoria" eyebrow={`${poems.length} ${poems.length === 1 ? 'poema' : 'poemas'}`}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          for (const p of poems) update.mutate({ id: p.id, patch: { category: value.trim() || null } })
          setValue('')
          onOpenChange(false)
          toast({ message: value.trim() ? `Categoria: ${value.trim()}.` : 'Categoria tirada.' })
        }}
      >
        <label className="field">
          <span className="field-label">Categoria (vazio tira a categoria)</span>
          <input className="input" list="pm-bulk-cats" value={value} maxLength={60} autoFocus onChange={(e) => setValue(e.target.value)} />
          <datalist id="pm-bulk-cats">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit">Salvar</Button>
        </div>
      </form>
    </Dialog>
  )
}
