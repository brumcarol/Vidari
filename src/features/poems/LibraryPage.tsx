import { GroupList } from '../catalog/GroupList'
import { useMemo, useState } from 'react'
import { monthGroup } from '@/features/common/TableGroups'
import { NotionTable, textCol, type NCol } from '@/features/common/NotionTable'
import { Link } from '@tanstack/react-router'
import { Archive, Copy, FolderPlus, PenLine, Tag, Tags, Trash2, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Poem } from '@/domain/entities'
import { firstLine, inRange, matchesPoem, poemName, sortPoems, verses, type DateRange, type PoemSort } from '@/domain/poems'
import { useUpdate } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { Button, Dialog, EmptyState, TagInput } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { CountChips, PillSelect, ToolbarRow, ToolbarTop, useOwnViews, type CountOption } from '../common/Toolbar'
import { ItemKanban } from '../common/ItemKanban'
import { FavStar } from '../common/FavStar'
import { usePoemActions, usePoemsData } from './data'
import { PoemCard, poemHref, PoemSheet, whenText } from './cards'
import { useMeta } from './PoemPage'

const RANGES: { value: DateRange; label: string }[] = [
  { value: 'tudo', label: 'qualquer data' },
  { value: '7d', label: 'últimos 7 dias' },
  { value: '30d', label: 'últimos 30 dias' },
  { value: 'ano', label: 'este ano' },
]
const SORTS: { value: PoemSort; label: string }[] = [
  { value: 'editado', label: 'editados por último' },
  { value: 'criado', label: 'criados por último' },
  { value: 'titulo', label: 'título (A–Z)' },
]

const VIEWS = ['cards', 'covers', 'list', 'table', 'kanban', 'timeline', 'bytag'] as const
type Stat = 'todos' | 'rascunho' | 'pronto' | 'fav'
const monthLabel = (iso: string) => {
  const t = new Date(iso).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Poemas › Biblioteca: todos os poemas, com busca no texto inteiro, filtros, várias visualizações e ações em vários de uma vez. */
export function PoemLibraryPage() {
  const page = pageByKey('poemas-biblioteca')!
  const data = usePoemsData()
  const actions = usePoemActions()
  const meta = useMeta(data.poems)
  const v = useOwnViews('poemas-biblioteca-2', 'Biblioteca', VIEWS, { oldKey: 'poemas-biblioteca', labels: { cards: 'Folhas', covers: 'Capas' }, hints: { kanban: 'arraste entre rascunho e pronto', timeline: 'por mês' } })
  const [q, setQ] = useState('')
  const [range, setRange] = useState<DateRange>('tudo')
  const [stat, setStat] = useState<Stat>('todos')
  const [cat, setCat] = useState('')
  const [tag, setTag] = useState('')
  const [col, setCol] = useState('')
  const [archived, setArchived] = useState(false)
  const [sort, setSort] = useState<PoemSort>('editado')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [bulk, setBulk] = useState<'colecao' | 'etiquetas' | 'categoria' | null>(null)

  const base = useMemo(() => data.poems.filter((p) => p.archived === archived), [data.poems, archived])
  const list = useMemo(() => {
    const c = data.collections.find((x) => x.id === col)
    return sortPoems(
      base.filter(
        (p) =>
          (stat === 'todos' || (stat === 'fav' ? p.favorite : p.status === stat)) &&
          (!cat || (p.category ?? '').trim().toLowerCase() === cat.toLowerCase()) &&
          (!tag || p.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) &&
          (!c || c.poemIds.includes(p.id)) &&
          inRange(p.editedAt, range) &&
          matchesPoem(p, q),
      ),
      sort,
    )
  }, [base, data.collections, stat, cat, tag, col, range, q, sort])
  const versionsOf = (id: string) => data.versions.filter((x) => x.poemId === id).length
  const chosen = data.poems.filter((p) => sel.has(p.id))
  const pick = (id: string, on: boolean) => {
    const n = new Set(sel)
    if (on) n.add(id)
    else n.delete(id)
    setSel(n)
  }
  const filtered = !!(q || range !== 'tudo' || cat || tag || col || stat !== 'todos')
  const clear = () => (setQ(''), setRange('tudo'), setCat(''), setTag(''), setCol(''), setStat('todos'))
  const archivedCount = data.poems.filter((p) => p.archived).length
  const chips: CountOption<Stat>[] = [
    { value: 'todos', label: 'Todos', n: base.length },
    { value: 'rascunho', label: 'Rascunhos', n: base.filter((p) => p.status === 'rascunho').length },
    { value: 'pronto', label: 'Prontos', n: base.filter((p) => p.status === 'pronto').length },
    { value: 'fav', label: '♥ Favoritos', n: base.filter((p) => p.favorite).length },
  ]
  const rows = (items: Poem[], label = 'Poemas') => (
    <ul className="pm-rows" aria-label={label}>
      {items.map((p) => (
        <PoemRow key={p.id} poem={p} selected={sel.has(p.id)} onSelect={(on) => pick(p.id, on)} onFav={() => actions.toggleFav(p)} />
      ))}
    </ul>
  )
  const grouped = (render: (l: Poem[]) => React.ReactNode) => (
    <GroupList id="poemas" items={list} name={poemName} rowKey={(p) => p.id} count={['poema', 'poemas']} facts={[{ label: 'Situação', of: (p) => (p.status === 'rascunho' ? 'Rascunho' : 'Pronto') }, { label: 'Categoria', of: (p) => p.category }, { label: 'Etiqueta', of: (p) => (p.tags[0] ? `#${p.tags[0]}` : null) }, { label: 'Ano', of: (p) => p.editedAt.slice(0, 4) }]}>
      {render}
    </GroupList>
  )
  const covers = (items: Poem[], label = 'Poemas') => (
    <ul className="pm-grid" aria-label={label}>
      {items.map((p) => (
        <PoemCard key={p.id} poem={p} versions={versionsOf(p.id)} selected={sel.has(p.id)} onSelect={(on) => pick(p.id, on)} />
      ))}
    </ul>
  )
  const sheets = (items: Poem[], label = 'Poemas') => (
    <ul className="pm-leafs" aria-label={label}>
      {items.map((p) => (
        <PoemSheet key={p.id} poem={p} meta selected={sel.has(p.id)} onSelect={(on) => pick(p.id, on)} />
      ))}
    </ul>
  )
  const groups = (by: 'mes' | 'etiqueta') => {
    const m = new Map<string, { label: string; items: Poem[] }>()
    for (const p of list) {
      const keys = by === 'mes' ? [p.editedAt.slice(0, 7)] : p.tags.length ? p.tags.map((t) => t.toLowerCase()) : ['']
      for (const k of keys) {
        const label = by === 'mes' ? monthLabel(p.editedAt) : k ? `#${p.tags.find((t) => t.toLowerCase() === k)}` : 'Sem etiqueta'
        const g = m.get(k) ?? { label, items: [] }
        g.items.push(p)
        m.set(k, g)
      }
    }
    const out = [...m.entries()]
    if (by === 'mes') out.sort((a, b) => b[0].localeCompare(a[0]))
    else out.sort((a, b) => (!a[0] ? 1 : !b[0] ? -1 : b[1].items.length - a[1].items.length || a[0].localeCompare(b[0], 'pt-BR')))
    return out
  }

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ToolbarTop tabs={v.tabs}>
          {v.menu}
          <Link to={'/palavras/poemas/poema/novo' as never} search={{ modo: 'escrever' } as never} className="btn btn-primary btn-sm">
            <PenLine aria-hidden /> Escrever
          </Link>
        </ToolbarTop>
        <ToolbarRow>
          <CountChips label="Situação dos poemas" value={stat} onChange={setStat} options={chips} />
          <SearchBox value={q} onChange={setQ} label="Buscar no título e no texto" />
        </ToolbarRow>
        <ToolbarRow label="Filtrar os poemas">
          <PillSelect label="Quando" value={range} onChange={setRange} neutral="tudo" options={RANGES} />
          {meta.tags.length > 0 && <PillSelect label="Etiqueta" value={tag} onChange={setTag} neutral="" options={[{ value: '', label: 'toda' }, ...meta.tags.map((t) => ({ value: t, label: `#${t}` }))]} />}
          {meta.categories.length > 0 && <PillSelect label="Categoria" value={cat} onChange={setCat} neutral="" options={[{ value: '', label: 'toda' }, ...meta.categories.map((c) => ({ value: c, label: c }))]} />}
          {data.collections.length > 0 && <PillSelect label="Coleção" value={col} onChange={setCol} neutral="" options={[{ value: '', label: 'toda' }, ...data.collections.map((c) => ({ value: c.id, label: c.name }))]} />}
          <PillSelect label="Ordem" value={sort} onChange={setSort} options={SORTS} />
          <button type="button" className="chip" aria-pressed={archived} onClick={() => (setArchived(!archived), setSel(new Set()))}>
            Arquivados{archivedCount ? ` (${archivedCount})` : ''}
          </button>
          {filtered && (
            <button type="button" className="pm-linkbtn" onClick={clear}>
              limpar filtros
            </button>
          )}
        </ToolbarRow>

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
        ) : v.view === 'list' ? (
          grouped((l) => rows(l))
        ) : v.view === 'table' ? (
          <PoemTable poems={list} versionsOf={versionsOf} sel={sel} onSelect={pick} />
        ) : v.view === 'kanban' ? (
          <ItemKanban
            label="Poemas por situação"
            cols={[
              { key: 'rascunho', label: 'Rascunho', color: '#d9a441' },
              { key: 'pronto', label: 'Pronto', color: '#5a9e6f' },
            ]}
            cards={list.map((p) => ({
              id: p.id,
              status: p.status,
              title: poemName(p),
              color: p.cover?.bg ?? (p.status === 'pronto' ? '#5a9e6f' : '#d9a441'),
              onOpen: () => actions.open(p.id),
              chips: (
                <>
                  {p.favorite && <span className="pm-badge">♥</span>}
                  {p.tags.slice(0, 2).map((t) => (
                    <span key={t} className="pm-badge is-tag">
                      #{t}
                    </span>
                  ))}
                  <span className="text-xs text-muted">{whenText(p.editedAt)}</span>
                  <button type="button" className="pm-linkbtn" onClick={() => actions.update.mutate({ id: p.id, patch: { status: p.status === 'rascunho' ? 'pronto' : 'rascunho' } })}>
                    {p.status === 'rascunho' ? 'marcar pronto' : 'voltar a rascunho'}
                  </button>
                </>
              ),
            }))}
            onMove={(id, status) => actions.update.mutate({ id, patch: { status } })}
          />
        ) : v.view === 'timeline' || v.view === 'bytag' ? (
          groups(v.view === 'timeline' ? 'mes' : 'etiqueta').map(([k, g]) => (
            <section key={k || '-'} className="flex flex-col gap-2" aria-label={g.label}>
              <h2 className="group-label m-0 flex items-center gap-2">
                {g.label} <span className="text-xs font-normal text-muted">{g.items.length}</span>
              </h2>
              {v.view === 'timeline' ? rows(g.items, `Poemas de ${g.label}`) : sheets(g.items, `Poemas: ${g.label}`)}
            </section>
          ))
        ) : v.view === 'covers' ? (
          grouped((l) => covers(l))
        ) : (
          grouped((l) => sheets(l))
        )}
        {list.length > 0 && v.view !== 'kanban' && (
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

function PoemTable({ poems, versionsOf, sel, onSelect }: { poems: Poem[]; versionsOf: (id: string) => number; sel: Set<string>; onSelect: (id: string, on: boolean) => void }) {
  const columns: NCol<Poem>[] = [
    { key: 'nome', label: 'Poema', fixed: true, sort: (p) => poemName(p).toLocaleLowerCase('pt-BR'), cell: (p) => <Link to={poemHref(p.id) as never} className="pend-title">{poemName(p)}</Link> },
    { ...textCol<Poem>('situacao', 'Situação', (p) => (p.status === 'rascunho' ? 'Rascunho' : 'Pronto')) },
    { key: 'versos', label: 'Versos', sort: (p) => verses(p.body).length, cell: (p) => verses(p.body).length },
    { key: 'versoes', label: 'Versões', sort: (p) => versionsOf(p.id), cell: (p) => versionsOf(p.id) || '—' },
    { ...textCol<Poem>('etiquetas', 'Etiquetas', (p) => (p.tags[0] ? `#${p.tags[0]}` : null)), cell: (p) => (p.tags.length ? p.tags.slice(0, 3).map((t) => `#${t}`).join(' ') : '—') },
    { key: 'editado', label: 'Editado', sort: (p) => p.editedAt ?? '', group: (p) => monthGroup(p.editedAt) ?? { key: '—', label: 'Sem data' }, cell: (p) => whenText(p.editedAt) },
    { ...textCol<Poem>('favorito', 'Favorito', (p) => (p.favorite ? 'Favoritos' : 'Outros')), cell: (p) => (p.favorite ? '♥' : '') },
  ]
  return (
    <NotionTable
      label="Poemas"
      rows={poems}
      columns={columns}
      rowKey={(p) => p.id}
      lead={(p) => <input type="checkbox" checked={sel.has(p.id)} aria-label={`Selecionar ${poemName(p)}`} onChange={(e) => onSelect(p.id, e.target.checked)} />}
      searchText={(p) => `${poemName(p)} ${p.tags.join(' ')}`}
      countLabel={(n) => (n === 1 ? '1 poema' : `${n} poemas`)}
    />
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
