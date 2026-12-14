import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowDown, ArrowLeft, ArrowUp, FileDown, Pencil, Plus, Trash2, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { PoemCollection } from '@/domain/entities'
import { collectionPoems, matchesPoem, poemName, sortPoems } from '@/domain/poems'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { Button, Dialog, EmptyState, Segmented, TextArea, TextField } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { FavStar } from '../common/FavStar'
import { SearchBox } from '../common/SearchBox'
import { usePoemsData } from './data'
import { poemHref, whenText } from './cards'
import { COVER_COLORS, CoverArt, inkFor } from './look'
import { CoverDialog } from './PoemPanels'
import { CollectionPdfDialog } from './PoemPdf'

export const validateCollectionSearch = (s: Record<string, unknown>) => (typeof s.c === 'string' ? { c: s.c } : {})
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Caderno de Poemas › Coleções: poemas reunidos por tema, na ordem que ela escolhe. O poema não é copiado. */
export function PoemCollectionsPage() {
  const page = pageByKey('poemas-colecoes')!
  const search = useSearch({ strict: false }) as { c?: string }
  const navigate = useNavigate()
  const data = usePoemsData()
  const [editing, setEditing] = useState<PoemCollection | 'nova' | null>(null)
  const open = data.collections.find((c) => c.id === search.c)
  const go = (c: string | null) => void navigate({ to: '/palavras/poemas/colecoes', search: c ? { c } : {} } as never)
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {open ? (
          <CollectionView c={open} onBack={() => go(null)} onEdit={() => setEditing(open)} />
        ) : (
          <>
            <div className="page-toolbar">
              <Button onClick={() => setEditing('nova')}>
                <Plus /> Nova coleção
              </Button>
              <p className="m-0 text-sm text-muted">Um poema pode estar em várias coleções sem ser copiado.</p>
            </div>
            {data.loading && !data.collections.length ? (
              <p className="text-sm text-muted">Carregando…</p>
            ) : data.collections.length ? (
              <ul className="pm-cols" aria-label="Coleções">
                {data.collections.map((c) => {
                  const n = collectionPoems(c, data.poems).length
                  return (
                    <li key={c.id}>
                      <button type="button" className="pm-col-card" onClick={() => go(c.id)} aria-label={`Abrir a coleção ${c.name}`}>
                        <span className="pm-col-art">{c.cover ? <CoverArt cover={c.cover} fallbackTitle={c.name} size="sm" /> : <ColorCover c={c} />}</span>
                        <span className="flex min-w-0 flex-col gap-0.5 text-left">
                          <b className="pm-col-name">{c.name}</b>
                          <span className="text-xs text-muted">
                            {n} {n === 1 ? 'poema' : 'poemas'} · {c.status === 'concluida' ? 'concluída' : 'em andamento'}
                          </span>
                          <span className="text-xs text-muted">
                            criada {fmtDate(c.createdAt)} · editada {whenText(c.updatedAt)}
                          </span>
                        </span>
                      </button>
                      {c.favorite && <span className="pm-col-fav" aria-label="Favorita">★</span>}
                    </li>
                  )
                })}
              </ul>
            ) : search.c ? (
              <div className="card">
                <EmptyState title="Esta coleção não está aqui.">Talvez tenha ido para a Lixeira (Sistema › Lixeira).</EmptyState>
              </div>
            ) : (
              <div className="card">
                <EmptyState title="Nenhuma coleção ainda.">Crie uma para reunir poemas por tema, época ou projeto. Depois dá para fazer um PDF com capa, sumário e números de página.</EmptyState>
              </div>
            )}
          </>
        )}
      </div>
      <CollectionDialog value={editing} onClose={(id) => (setEditing(null), id && go(id))} />
    </>
  )
}

function ColorCover({ c }: { c: PoemCollection }) {
  const bg = c.color && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#3c4f45'
  return <CoverArt cover={{ kind: 'cor', bg, ink: inkFor(bg), title: null, place: 'meio', align: 'center', ornament: 'filete', titleFont: 'cormorant' }} fallbackTitle={c.name} size="sm" />
}

/** Uma coleção aberta: os poemas na ordem dela (subir/descer), pôr e tirar poemas, PDF. */
function CollectionView({ c, onBack, onEdit }: { c: PoemCollection; onBack: () => void; onEdit: () => void }) {
  const data = usePoemsData()
  const update = useUpdate('poem_collections')
  const remove = useRemove('poem_collections')
  const [adding, setAdding] = useState(false)
  const [pdf, setPdf] = useState(false)
  const poems = collectionPoems(c, data.poems)
  const ids = poems.map((p) => p.id)
  const setOrder = (next: string[]) => {
    // guarda também os ids de poemas que estão na Lixeira, para voltarem se forem restaurados
    const hidden = c.poemIds.filter((id) => !ids.includes(id))
    update.mutate({ id: c.id, patch: { poemIds: [...next, ...hidden] } })
  }
  const move = (i: number, d: -1 | 1) => {
    const next = [...ids]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setOrder(next)
  }
  return (
    <section className="flex flex-col gap-4" aria-label={`Coleção: ${c.name}`}>
      <div className="pm-toolbar">
        <button type="button" className="pm-back" onClick={onBack}>
          <ArrowLeft aria-hidden /> Coleções
        </button>
        <span className="pm-toolbar-acts">
          <Button size="sm" variant="secondary" onClick={onEdit}>
            <Pencil /> Editar
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setPdf(true)} disabled={!poems.length}>
            <FileDown /> PDF da coleção
          </Button>
          <FavStar on={c.favorite} label={c.name} onChange={(favorite) => update.mutate({ id: c.id, patch: { favorite } })} />
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              if (!window.confirm(`Excluir a coleção “${c.name}”? Os poemas continuam na Biblioteca. A coleção fica na Lixeira por 30 dias.`)) return
              remove.mutate(c, 'Coleção excluída')
              onBack()
            }}
          >
            <Trash2 /> Excluir
          </Button>
        </span>
      </div>
      <div className="pm-col-head">
        <span className="pm-col-art is-big">{c.cover ? <CoverArt cover={c.cover} fallbackTitle={c.name} size="sm" /> : <ColorCover c={c} />}</span>
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="pm-hello">{c.name}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Situação da coleção" value={c.status} onChange={(status) => update.mutate({ id: c.id, patch: { status } })} options={[{ value: 'andamento', label: 'Em andamento' }, { value: 'concluida', label: 'Concluída' }]} />
          </div>
          {c.description && <p className="m-0 whitespace-pre-wrap text-sm">{c.description}</p>}
          <p className="m-0 text-xs text-muted">
            criada {fmtDate(c.createdAt)} · editada {whenText(c.updatedAt)}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <h3 className="pm-h2">
          {poems.length} {poems.length === 1 ? 'poema' : 'poemas'}
        </h3>
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus /> Pôr poemas
        </Button>
      </div>
      {poems.length ? (
        <ol className="pm-order" aria-label="Poemas da coleção em ordem">
          {poems.map((p, i) => (
            <li key={p.id}>
              <span className="pm-order-n">{i + 1}.</span>
              <Link to={poemHref(p.id) as never} className="pm-order-name">
                {poemName(p)}
              </Link>
              <span className="flex gap-1">
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${poemName(p)}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${poemName(p)}`} disabled={i === poems.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${poemName(p)} da coleção`} onClick={() => setOrder(ids.filter((x) => x !== p.id))}>
                  <X aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="card">
          <EmptyState title="A coleção está vazia.">Toque em “Pôr poemas” para escolher da Biblioteca.</EmptyState>
        </div>
      )}
      <p className="pm-hint">As setas mudam a ordem (é a ordem do PDF). Tirar da coleção não apaga o poema.</p>
      <AddPoemsDialog open={adding} onOpenChange={setAdding} c={c} />
      <CollectionPdfDialog open={pdf} onOpenChange={setPdf} collection={c} poems={poems} />
    </section>
  )
}

function AddPoemsDialog({ open, onOpenChange, c }: { open: boolean; onOpenChange: (o: boolean) => void; c: PoemCollection }) {
  const data = usePoemsData()
  const update = useUpdate('poem_collections')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const options = useMemo(() => sortPoems(data.poems.filter((p) => !c.poemIds.includes(p.id) && matchesPoem(p, q)), 'editado'), [data.poems, c.poemIds, q])
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Pôr poemas" eyebrow={c.name}>
      <div className="flex flex-col gap-3">
        <SearchBox value={q} onChange={setQ} label="Buscar poemas" />
        {options.length ? (
          <ul className="pm-pick" aria-label="Poemas da Biblioteca">
            {options.map((p) => (
              <li key={p.id}>
                <label>
                  <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />
                  <span>{poemName(p)}</span>
                  {p.archived && <small className="text-muted">arquivado</small>}
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">{q ? 'Nenhum poema com essa busca.' : 'Todos os poemas já estão nesta coleção.'}</p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!picked.length}
            onClick={() => {
              update.mutate({ id: c.id, patch: { poemIds: [...c.poemIds, ...picked] } })
              setPicked([])
              setQ('')
              onOpenChange(false)
            }}
          >
            Pôr {picked.length || ''} {picked.length === 1 ? 'poema' : 'poemas'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** Criar ou editar a coleção: nome, descrição, cor, capa e situação. */
function CollectionDialog({ value, onClose }: { value: PoemCollection | 'nova' | null; onClose: (openId?: string) => void }) {
  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()} title={value === 'nova' ? 'Nova coleção' : 'Editar coleção'} eyebrow="Caderno de Poemas">
      {value && <CollectionForm key={value === 'nova' ? 'nova' : value.id} value={value === 'nova' ? null : value} onClose={onClose} />}
    </Dialog>
  )
}

function CollectionForm({ value, onClose }: { value: PoemCollection | null; onClose: (openId?: string) => void }) {
  const insert = useInsert('poem_collections')
  const update = useUpdate('poem_collections')
  const [name, setName] = useState(value?.name ?? '')
  const [description, setDescription] = useState(value?.description ?? '')
  const [color, setColor] = useState(value?.color ?? COVER_COLORS[0]!)
  const [status, setStatus] = useState(value?.status ?? 'andamento')
  const [cover, setCover] = useState(value?.cover ?? null)
  const [coverOpen, setCoverOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return setError('Dê um nome à coleção.')
        const patch = { name: name.trim(), description: description.trim() || null, color, status, cover }
        if (value) {
          update.mutate({ id: value.id, patch })
          onClose()
        } else {
          const id = insert.mutate({ ...patch, poemIds: [], dedication: null, opening: null, closing: null, favorite: false, position: Date.now() })
          onClose(id)
        }
      }}
    >
      <TextField label="Nome" value={name} maxLength={200} autoFocus onChange={(e) => (setName(e.target.value), setError(null))} />
      <TextArea label="Descrição (opcional)" rows={2} maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="pm-field">
        <span className="field-label">Cor</span>
        <div className="pm-swatches" role="radiogroup" aria-label="Cor da coleção">
          {COVER_COLORS.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={color === x} aria-label={`Cor ${x}`} className="pm-swatch" style={{ background: x }} onClick={() => setColor(x)} />
          ))}
        </div>
      </div>
      <div className="pm-field">
        <span className="field-label">Capa (opcional)</span>
        <div className="flex items-center gap-3">
          {cover && (
            <span className={cn('pm-col-art')}>
              <CoverArt cover={cover} fallbackTitle={name} size="sm" />
            </span>
          )}
          <Button size="sm" variant="secondary" onClick={() => setCoverOpen(true)}>
            {cover ? 'Mudar a capa' : 'Criar uma capa'}
          </Button>
        </div>
      </div>
      <div className="pm-field">
        <span className="field-label">Situação</span>
        <Segmented label="Situação" value={status} onChange={setStatus} options={[{ value: 'andamento', label: 'Em andamento' }, { value: 'concluida', label: 'Concluída' }]} />
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onClose()}>
          Cancelar
        </Button>
        <Button type="submit">{value ? 'Salvar' : 'Criar coleção'}</Button>
      </div>
      <CoverDialog open={coverOpen} onOpenChange={setCoverOpen} value={cover} fallbackTitle={name} folder="poemas" onSave={setCover} />
    </form>
  )
}
