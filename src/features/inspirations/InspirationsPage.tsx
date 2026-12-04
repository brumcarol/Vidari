import { useState } from 'react'
import { Pencil, Plus, Search, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import { INSPIRATION_NETWORK_LABELS, INSPIRATION_NETWORKS, type Inspiration } from '@/domain/entities'
import { categoriesOf, childrenOf, groupLabel, groupOf, INSPIRATION_GROUPS, linkCount, matches, safeUrl, type InspirationGroup } from '@/domain/inspirations'
import { pillarVar } from '@/domain/pillars'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { InspirationDialog, type InspirationDraft } from './InspirationDialog'
import { NetIcon } from './NetIcon'

type Filter = 'todos' | 'favoritos' | InspirationGroup
const EMPTY: never[] = []
const colorOf = (i: Inspiration) => (i.pillar ? pillarVar(i.pillar) : 'var(--v-brand)')

/** Inspirações: pilar (ou Casa/Outros) › categoria › subcategoria; cada bloco junta os links das playlists e pastas. */
export function InspirationsPage() {
  const page = pageByKey('inspiracoes')!
  const q = useCollection('inspirations')
  const all = q.data ?? EMPTY
  const [filter, setFilter] = useState<Filter>('todos')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState<Inspiration | null>(null)
  const [draft, setDraft] = useState<InspirationDraft | null>(null)

  const cats = categoriesOf(all)
  const groupsUsed = INSPIRATION_GROUPS.filter((g) => cats.some((c) => groupOf(c) === g))
  const visibleCats = cats.filter((c) => (filter === 'todos' || filter === 'favoritos' ? true : groupOf(c) === filter))
  const current = visibleCats.find((c) => c.id === selected) ?? visibleCats[0] ?? null
  const searching = search.trim().length > 0
  const pathOf = (i: Inspiration) => {
    const parent = i.parentId ? all.find((c) => c.id === i.parentId) : null
    return parent ? `${groupLabel(groupOf(parent))} › ${parent.name}` : groupLabel(groupOf(i))
  }
  const alive = (i: Inspiration) => !i.parentId || cats.some((c) => c.id === i.parentId)
  const blockList: Inspiration[] = searching
    ? all.filter((i) => alive(i) && matches(i, search))
    : filter === 'favoritos'
      ? all.filter((i) => alive(i) && i.favorite)
      : current
        ? [...(linkCount(current.links) || current.description ? [current] : []), ...childrenOf(all, current.id)]
        : []
  const openNew = (d: InspirationDraft) => (setEditing(null), setDraft(d))

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-32 pt-6 tablet:px-8 tablet:pb-24">
        <div className="page-toolbar">
          <label className="inspo-search">
            <Search className="h-4 w-4 text-muted" aria-hidden />
            <input type="search" aria-label="Buscar inspirações" placeholder="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <Button size="sm" className="ml-auto" onClick={() => openNew({ parentId: null, group: filter !== 'todos' && filter !== 'favoritos' ? filter : 'outros' })}>
            <Plus /> Categoria
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar">
          <button type="button" className="chip" aria-pressed={filter === 'todos'} onClick={() => setFilter('todos')}>
            Todos
          </button>
          <button type="button" className="chip" aria-pressed={filter === 'favoritos'} onClick={() => setFilter('favoritos')}>
            ★ Favoritos
          </button>
          {groupsUsed.map((g) => (
            <button key={g} type="button" className="chip" aria-pressed={filter === g} onClick={() => setFilter(g)}>
              {groupLabel(g)}
            </button>
          ))}
        </div>

        {q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : cats.length === 0 ? (
          <div className="card">
            <EmptyState title="Nenhuma categoria ainda">
              <p className="m-0">Crie uma categoria (ex.: Cabelo, no pilar Beleza) e, dentro dela, subcategorias (ex.: Penteados, Cortes). Cada subcategoria guarda os links das suas pastas e playlists do Instagram, TikTok, Pinterest, YouTube e outros.</p>
              <Button className="mt-3" onClick={() => openNew({ parentId: null, group: 'beleza' })}>
                Criar categoria
              </Button>
            </EmptyState>
          </div>
        ) : (
          <div className="inspo-layout">
            {!searching && filter !== 'favoritos' && (
              <nav className="card inspo-side" aria-label="Categorias">
                {INSPIRATION_GROUPS.filter((g) => visibleCats.some((c) => groupOf(c) === g)).map((g) => (
                  <div key={g} className="inspo-side-group">
                    <span className="group-label">{groupLabel(g)}</span>
                    {visibleCats
                      .filter((c) => groupOf(c) === g)
                      .map((c) => (
                        <button key={c.id} type="button" className={cn('inspo-side-item', current?.id === c.id && 'is-on')} aria-current={current?.id === c.id ? 'true' : undefined} onClick={() => setSelected(c.id)}>
                          <span className="min-w-0 truncate">
                            {c.name}
                            {c.favorite && <span className="inspo-fav-mini"> ★</span>}
                          </span>
                          <span className="text-xs text-muted">{childrenOf(all, c.id).length}</span>
                        </button>
                      ))}
                  </div>
                ))}
              </nav>
            )}

            <div className="flex min-w-0 flex-col gap-3">
              {searching || filter === 'favoritos' ? (
                <h2 className="inspo-title m-0">{searching ? `Busca: “${search.trim()}”` : 'Favoritos'}</h2>
              ) : (
                current && (
                  <div className="flex flex-col" style={{ '--p': colorOf(current) } as React.CSSProperties}>
                    <span className="inspo-eyebrow">
                      <i aria-hidden /> {groupLabel(groupOf(current))}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="inspo-title m-0">{current.name}</h2>
                      <FavButton item={current} />
                      <button type="button" className="icon-btn" aria-label={`Editar ${current.name}`} onClick={() => (setDraft(null), setEditing(current))}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <Button size="sm" variant="secondary" className="ml-auto" onClick={() => openNew({ parentId: current.id })}>
                        <Plus /> Subcategoria
                      </Button>
                    </div>
                    <p className="m-0 mt-1 text-xs text-muted">
                      {plural(childrenOf(all, current.id).length, 'subcategoria', 'subcategorias')} · {plural([current, ...childrenOf(all, current.id)].reduce((n, i) => n + linkCount(i.links), 0), 'link', 'links')}
                    </p>
                  </div>
                )
              )}
              {blockList.length === 0 ? (
                <p className="m-0 text-sm text-muted">{searching ? 'Nada encontrado.' : filter === 'favoritos' ? 'Toque na estrela de uma categoria ou subcategoria para ela aparecer aqui.' : 'Nenhuma subcategoria ainda. Use “+ Subcategoria”.'}</p>
              ) : (
                <div className="inspo-grid">
                  {blockList.map((i) => (
                    <InspoBlock key={i.id} item={i} path={searching || filter === 'favoritos' || i.id === current?.id ? pathOf(i) : null} onEdit={() => (setDraft(null), setEditing(i))} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <InspirationDialog
        item={editing}
        draft={draft}
        categories={cats}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        }}
      />
    </>
  )
}

function FavButton({ item }: { item: Inspiration }) {
  const update = useUpdate('inspirations')
  return (
    <button type="button" className={cn('inspo-star', item.favorite && 'is-on')} aria-pressed={item.favorite} aria-label={item.favorite ? `Tirar ${item.name} dos favoritos` : `Favoritar ${item.name}`} onClick={() => update.mutate({ id: item.id, patch: { favorite: !item.favorite } })}>
      <Star className="h-4 w-4" fill={item.favorite ? 'currentColor' : 'none'} />
    </button>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function InspoBlock({ item, path, onEdit }: { item: Inspiration; path: string | null; onEdit: () => void }) {
  const filled = INSPIRATION_NETWORKS.filter((k) => safeUrl(item.links[k]?.url))
  const missing = INSPIRATION_NETWORKS.filter((k) => !safeUrl(item.links[k]?.url))
  const others = (item.links.outros ?? []).filter((o) => safeUrl(o.url))
  const named = [...filled.map((k) => ({ key: k, icon: k, name: INSPIRATION_NETWORK_LABELS[k], label: item.links[k]?.label, url: safeUrl(item.links[k]?.url)! })), ...others.map((o) => ({ key: o.id, icon: 'outro' as const, name: 'Outro', label: o.label || new URL(o.url).hostname, url: safeUrl(o.url)! }))]
  return (
    <section className="card inspo-block" style={{ '--p': colorOf(item) } as React.CSSProperties} aria-label={item.name}>
      <div className="inspo-cover">
        <h3 className="m-0 min-w-0">
          <button type="button" className="inspo-cover-title" onClick={onEdit}>
            {item.name}
          </button>
        </h3>
        <FavButton item={item} />
      </div>
      <div className="inspo-body">
        {path && <span className="text-xs font-semibold text-muted">{path}</span>}
        {item.description && <p className="m-0 text-sm text-muted">{item.description}</p>}
        <div className="inspo-bubbles">
          {named.map((n) => (
            <a key={n.key} className={`inspo-bubble inspo-${n.icon}`} href={n.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${n.name}`} title={n.label ? `${n.name} · ${n.label}` : n.name}>
              <NetIcon kind={n.icon} />
            </a>
          ))}
          {missing.map((k) => (
            <button key={k} type="button" className="inspo-bubble is-off" aria-label={`Pôr link do ${INSPIRATION_NETWORK_LABELS[k]}`} title={`Pôr link do ${INSPIRATION_NETWORK_LABELS[k]}`} onClick={onEdit}>
              <NetIcon kind={k} />
            </button>
          ))}
          <button type="button" className="inspo-bubble is-off" aria-label="Pôr outro link" title="Pôr outro link" onClick={onEdit}>
            <NetIcon kind="mais" />
          </button>
        </div>
        {named.length > 0 && (
          <ul className="inspo-names m-0 list-none p-0">
            {named.map((n) => (
              <li key={n.key}>
                <a href={n.url} target="_blank" rel="noopener noreferrer">
                  <b>{n.name}</b>
                  {n.label && <span> {n.label}</span>}
                  <span aria-hidden> ↗</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
