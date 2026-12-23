import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { PenLine, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { FRAGMENT_STATUS_LABELS, FRAGMENT_STATUSES, type FragmentStatus, type PoemFragment } from '@/domain/entities'
import { fold, poemName } from '@/domain/poems'
import { useRemove, useUpdate } from '@/data/hooks'
import { useAutosave } from '@/data/useAutosave'
import { cn } from '@/lib/cn'
import { Dialog, EmptyState, TagInput } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { FavStar } from '../common/FavStar'
import { CountChips, PillSelect, ToolbarRow, ToolbarTop, useOwnViews, type CountOption } from '../common/Toolbar'
import { ItemKanban } from '../common/ItemKanban'
import { useFragmentToPoem, usePoemsData } from './data'
import { poemHref, QuickFragment, whenText } from './cards'

const VIEWS = ['mural', 'list', 'kanban', 'bytag'] as const
type Filter = FragmentStatus | 'todos' | 'fav'
/** As cores dos post-its (claras, no tema escuro também) e das colunas do Kanban. */
const NOTE = ['#fff6c9', '#ffe1e6', '#dff2e4', '#e2ecff', '#f1e6ff', '#ffe9d6']
const STATUS_COLOR: Record<FragmentStatus, string> = { guardado: '#d9a441', desenvolvimento: '#7c6cf0', transformado: '#5a9e6f' }
const noteOf = (id: string) => NOTE[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % NOTE.length]!
const tiltOf = (id: string) => ([...id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 5) - 2

/** Poemas › Fragmentos: palavras, frases e versos soltos. Guardar rápido e, um dia, virar poema. */
export function PoemFragmentsPage() {
  const page = pageByKey('poemas-fragmentos')!
  const data = usePoemsData()
  const update = useUpdate('poem_fragments')
  const v = useOwnViews('poemas-fragmentos', 'Fragmentos', VIEWS, { hints: { kanban: 'arraste para mudar a situação' } })
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<Filter>('todos')
  const [tag, setTag] = useState('')
  const [order, setOrder] = useState<'novos' | 'antigos'>('novos')
  const [opened, setOpened] = useState<string | null>(null)
  const tags = useMemo(() => [...new Set(data.fragments.flatMap((f) => f.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [data.fragments])
  const list = useMemo(() => {
    const k = fold(q.trim())
    return data.fragments
      .filter((f) => (status === 'todos' || (status === 'fav' ? f.favorite : f.status === status)) && (!tag || f.tags.includes(tag)) && (!k || fold(f.text).includes(k) || f.tags.some((t) => fold(t).includes(k))))
      .sort((a, b) => (order === 'novos' ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt)))
  }, [data.fragments, q, status, tag, order])
  const chips: CountOption<Filter>[] = [
    { value: 'todos', label: 'Todos', n: data.fragments.length },
    ...FRAGMENT_STATUSES.map((s) => ({ value: s, label: FRAGMENT_STATUS_LABELS[s], n: data.fragments.filter((f) => f.status === s).length, color: STATUS_COLOR[s] })),
    { value: 'fav', label: '♥ Favoritos', n: data.fragments.filter((f) => f.favorite).length },
  ]
  const mural = (items: PoemFragment[], label = 'Fragmentos', variant: 'note' | 'row' = 'note') => (
    <ul className={variant === 'note' ? 'pm-frags pm-mural' : 'pm-frag-rows'} aria-label={label}>
      {items.map((f) => (
        <FragmentCard key={f.id} f={f} tagSuggestions={tags} variant={variant} />
      ))}
    </ul>
  )
  const byTag = () => {
    const m = new Map<string, PoemFragment[]>()
    for (const f of list) for (const t of f.tags.length ? f.tags : ['']) m.set(t, [...(m.get(t) ?? []), f])
    return [...m.entries()].sort((a, b) => (!a[0] ? 1 : !b[0] ? -1 : b[1].length - a[1].length || a[0].localeCompare(b[0], 'pt-BR')))
  }
  const openF = data.fragments.find((f) => f.id === opened)
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <section className="card p-4" aria-label="Guardar um fragmento">
          <QuickFragment />
        </section>
        <ToolbarTop tabs={v.tabs}>{v.menu}</ToolbarTop>
        <ToolbarRow>
          <CountChips label="Situação dos fragmentos" value={status} onChange={setStatus} options={chips} />
          <SearchBox value={q} onChange={setQ} label="Buscar nos fragmentos" />
        </ToolbarRow>
        <ToolbarRow label="Filtrar os fragmentos">
          {tags.length > 0 && <PillSelect label="Etiqueta" value={tag} onChange={setTag} neutral="" options={[{ value: '', label: 'toda' }, ...tags.map((t) => ({ value: t, label: `#${t}` }))]} />}
          <PillSelect
            label="Ordem"
            value={order}
            onChange={setOrder}
            options={[
              { value: 'novos', label: 'mais novos' },
              { value: 'antigos', label: 'mais antigos' },
            ]}
          />
        </ToolbarRow>
        {data.loading && !data.fragments.length ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : !list.length ? (
          <div className="card">
            {data.fragments.length ? (
              <EmptyState title="Nenhum fragmento com esses filtros." />
            ) : (
              <EmptyState title="Nenhum fragmento ainda.">Um verso que apareceu no ônibus, uma palavra bonita, uma imagem: guarde aqui. Só o texto é preciso.</EmptyState>
            )}
          </div>
        ) : v.view === 'list' ? (
          mural(list, 'Fragmentos', 'row')
        ) : v.view === 'kanban' ? (
          <ItemKanban
            label="Fragmentos por situação"
            cols={FRAGMENT_STATUSES.map((s) => ({ key: s, label: FRAGMENT_STATUS_LABELS[s], color: STATUS_COLOR[s] }))}
            cards={list.map((f) => ({
              id: f.id,
              status: f.status,
              title: f.text.length > 90 ? `${f.text.slice(0, 90)}…` : f.text,
              color: STATUS_COLOR[f.status],
              onOpen: () => setOpened(f.id),
              chips: (
                <>
                  {f.favorite && <span className="pm-badge">♥</span>}
                  {f.tags.slice(0, 2).map((t) => (
                    <span key={t} className="pm-badge is-tag">
                      #{t}
                    </span>
                  ))}
                  <span className="text-xs text-muted">{whenText(f.createdAt)}</span>
                </>
              ),
            }))}
            onMove={(id, to) => update.mutate({ id, patch: { status: to } })}
          />
        ) : v.view === 'bytag' ? (
          byTag().map(([t, items]) => (
            <section key={t || '-'} className="flex flex-col gap-2" aria-label={t ? `#${t}` : 'Sem etiqueta'}>
              <h2 className="group-label m-0 flex items-center gap-2">
                {t ? `#${t}` : 'Sem etiqueta'} <span className="text-xs font-normal text-muted">{items.length}</span>
              </h2>
              {mural(items, t ? `Fragmentos: #${t}` : 'Fragmentos sem etiqueta')}
            </section>
          ))
        ) : (
          mural(list)
        )}
        <p className="pm-hint">“Transformar em poema” (✎) abre um poema novo com o fragmento dentro. O fragmento continua igual e passa a mostrar para qual poema foi.</p>
      </div>
      <Dialog open={!!openF} onOpenChange={(o) => !o && setOpened(null)} title="Fragmento">
        {openF && (
          <ul className="pm-frags" aria-label="Fragmento aberto">
            <FragmentCard f={openF} tagSuggestions={tags} variant="note" />
          </ul>
        )}
      </Dialog>
    </>
  )
}

function FragmentCard({ f, tagSuggestions, variant }: { f: PoemFragment; tagSuggestions: string[]; variant: 'note' | 'row' }) {
  const update = useUpdate('poem_fragments')
  const remove = useRemove('poem_fragments')
  const toPoem = useFragmentToPoem()
  const data = usePoemsData()
  const [text, setText, flush] = useAutosave(f.text, (v) => v.trim() && update.mutate({ id: f.id, patch: { text: v.slice(0, 5000) } }))
  const [tagsOpen, setTagsOpen] = useState(false)
  const poem = f.poemId ? data.poems.find((p) => p.id === f.poemId) : undefined
  const style = variant === 'note' ? ({ '--note': noteOf(f.id), '--tilt': `${tiltOf(f.id) * 0.6}deg` } as CSSProperties) : undefined
  return (
    <li className={cn('pm-frag', variant === 'note' ? 'is-note' : 'is-row')} style={style}>
      <div className="pm-frag-tools">
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Transformar em poema" title="Transformar em poema" disabled={!text.trim()} onClick={() => (flush(), toPoem({ ...f, text }))}>
          <PenLine aria-hidden />
        </button>
        <FavStar on={f.favorite} label="o fragmento" onChange={(favorite) => update.mutate({ id: f.id, patch: { favorite } })} />
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          aria-label="Excluir o fragmento"
          title="Excluir"
          onClick={() => {
            if (window.confirm('Excluir este fragmento? Ele fica na Lixeira por 30 dias.')) remove.mutate(f, 'Fragmento excluído')
          }}
        >
          <X aria-hidden />
        </button>
      </div>
      <textarea className="pm-frag-text" aria-label="Fragmento" value={text} maxLength={5000} rows={Math.min(8, Math.max(variant === 'row' ? 1 : 2, text.split('\n').length))} onChange={(e) => setText(e.target.value)} onBlur={flush} />
      <div className="pm-frag-meta">
        <select className="input input-sm" aria-label="Situação do fragmento" value={f.status} onChange={(e) => update.mutate({ id: f.id, patch: { status: e.target.value as FragmentStatus } })}>
          {FRAGMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {FRAGMENT_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        {poem && (
          <Link to={poemHref(poem.id) as never} className="pm-badge is-col">
            → {poemName(poem)}
          </Link>
        )}
        {f.tags.map((t) => (
          <span key={t} className="pm-badge is-tag">
            #{t}
          </span>
        ))}
        <button type="button" className="pm-linkbtn" onClick={() => setTagsOpen(!tagsOpen)}>
          {tagsOpen ? 'fechar etiquetas' : 'etiquetas'}
        </button>
        <span className="ml-auto text-xs text-muted">{whenText(f.createdAt)}</span>
      </div>
      {tagsOpen && <TagInput label="Etiquetas do fragmento" values={f.tags} max={30} maxLength={60} suggestions={tagSuggestions} onChange={(tags) => update.mutate({ id: f.id, patch: { tags } })} />}
    </li>
  )
}
