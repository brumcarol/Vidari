import { GroupList } from '../catalog/GroupList'
import { NotionTable, textCol } from '../common/NotionTable'
import { topicIn, type StudySel } from './StudyShell'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Columns3, Heart, LayoutGrid, Library, Link2, List, Plus, Table2, X } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { STUDY_AREAS, type EntityLink, type StudyArea } from '@/domain/entities'
import { AREA_LABELS, AREA_PATHS, STUDY_COLOR } from '@/domain/studies'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { SearchBox } from '../common/SearchBox'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { PillSelect, ToolbarTop } from '../common/Toolbar'
import { useLinkables, useOpenRef, type Linkable } from '../links/useLinkables'
import { QUICK, useQuickCreate } from '../links/LinksPanel'

const LIB_QUICK = ['livro', 'filme', 'serie', 'musica']
import { useOpenFullItem } from '../item/useOpenItem'
import { useStudyData, type StudyData } from './data'
import { TargetPicker } from './StudyCalendar'
import { FavFilter } from '../common/FavFilter'

const EMPTY: never[] = []
/** O que a Biblioteca de Estudos mostra: os mesmos livros, filmes, séries e músicas do app (vídeos e links ficam nos tópicos). */
export const LIB_TYPES = ['livro', 'titulo', 'musica', 'album', 'playlist'] as const
const STUDY_TYPES = ['estudo', 'estudo_grupo']
type Kind = 'tudo' | 'livros' | 'filmes' | 'musicas'
const KIND_OF: Record<string, Kind> = { livro: 'livros', titulo: 'filmes', musica: 'musicas', album: 'musicas', playlist: 'musicas' }
const KINDS: { value: Kind; label: string }[] = [
  { value: 'tudo', label: 'Tudo' },
  { value: 'livros', label: 'Livros' },
  { value: 'filmes', label: 'Filmes e séries' },
  { value: 'musicas', label: 'Músicas' },
]
const TYPE_LABEL: Record<string, string> = { livro: 'Livro', titulo: 'Filme ou série', musica: 'Música', album: 'Álbum', playlist: 'Playlist' }

type LView = 'gallery' | 'board' | 'list' | 'table' | 'blocks'
const VIEW_OPTIONS: ViewOption<LView>[] = [
  { id: 'gallery', label: 'Galeria', icon: LayoutGrid, hint: 'as capas grandes', group: 'own' },
  { id: 'board', label: 'Estante por tópico', icon: Library, hint: 'uma prateleira para cada tópico', group: 'own' },
  { id: 'list', label: 'Lista', icon: List, hint: 'uma linha por item', group: 'own' },
  { id: 'table', label: 'Tabela', icon: Table2, hint: 'tipo, status, progresso e estudos', group: 'own' },
  { id: 'blocks', label: 'Por área', icon: Columns3, hint: 'Idiomas, Pessoais, Curiosidades e Países', group: 'own' },
]
const VIEW_DEFAULTS: LView[] = ['gallery', 'board', 'list', 'table', 'blocks']

type Origin = { linkId: string; type: string; id: string; label: string; flag: string; color: string; area: StudyArea; shelf: string }
type Entry = { item: Linkable; origins: Origin[] } & Info

/** De onde veio a ligação: o tópico (ou o idioma, a categoria, o continente). */
function originOf(l: EntityLink, data: StudyData): Origin | null {
  const [type, id] = STUDY_TYPES.includes(l.toType) ? [l.toType, l.toId] : [l.fromType, l.fromId]
  if (type === 'estudo') {
    const t = data.topicById.get(id)
    if (!t) return null
    const g = t.groupId ? data.groupById.get(t.groupId) : undefined
    const p = g?.parentId ? data.groupById.get(g.parentId) : undefined
    const flag = t.kind === 'pais' ? (t.info.flag ?? '') : ((p?.meta.flag as string) ?? g?.icon ?? '')
    return { linkId: l.id, type, id, label: [p?.name, t.level ? (t.level === 'C' ? 'C1/C2' : t.level) : null, t.title].filter(Boolean).join(' · '), flag, color: p?.color ?? g?.color ?? STUDY_COLOR, area: t.area, shelf: t.title }
  }
  const g = data.groupById.get(id)
  if (!g) return null
  return { linkId: l.id, type, id, label: g.name, flag: (g.meta.flag as string) ?? g.icon ?? '', color: g.color ?? STUDY_COLOR, area: g.area, shelf: g.name }
}

/** A origem está na parte escolhida (área, idioma, categoria, continente, nível, tópico)? */
function originIn(o: Origin, sel: StudySel, data: StudyData): boolean {
  if (o.type === 'estudo') {
    const t = data.topicById.get(o.id)
    return !!t && topicIn(t, sel, data)
  }
  if (sel.t || sel.l) return false
  if (o.area !== sel.a) return false
  if (!sel.g) return true
  let g = data.groupById.get(o.id)
  for (let i = 0; g && i < 6; i++) {
    if (g.id === sel.g) return true
    g = g.parentId ? data.groupById.get(g.parentId) : undefined
  }
  return false
}

/** Quantos itens da Biblioteca cada tópico tem (para os números da árvore). */
export function useLibraryCounts(data: StudyData) {
  const { entries } = useStudyLibrary(data)
  return useMemo(() => {
    const m = new Map<string, number>()
    for (const e of entries) for (const o of e.origins) if (o.type === 'estudo') m.set(o.id, (m.get(o.id) ?? 0) + 1)
    return m
  }, [entries])
}

/** Os itens ligados aos estudos (uma entrada por item, com todas as origens). */
export function useStudyLibrary(data: StudyData) {
  const links = useCollection('entity_links').data ?? EMPTY
  const { all, find } = useLinkables()
  const infoOf = useItemInfo()
  return useMemo(() => {
    const map = new Map<string, Entry>()
    for (const l of links) {
      if (l.deletedAt) continue
      const studyFrom = STUDY_TYPES.includes(l.fromType)
      const studyTo = STUDY_TYPES.includes(l.toType)
      if (studyFrom === studyTo) continue
      const other = studyTo ? { type: l.fromType, id: l.fromId } : { type: l.toType, id: l.toId }
      if (!(LIB_TYPES as readonly string[]).includes(other.type)) continue
      const item = find(other)
      const o = originOf(l, data)
      if (!item || !o) continue
      const k = `${other.type}:${other.id}`
      const e = map.get(k) ?? { item, origins: [], ...infoOf(other.type, other.id) }
      if (!e.origins.some((x) => x.type === o.type && x.id === o.id)) e.origins.push(o)
      map.set(k, e)
    }
    return { entries: [...map.values()], candidates: all.filter((x) => (LIB_TYPES as readonly string[]).includes(x.type)) }
  }, [links, all, find, data, infoOf])
}

const BOOK_ST: Record<string, string> = { quero: 'Quero ler', lendo: 'Lendo', lido: 'Lido', abandonado: 'Abandonado' }
const TITLE_ST: Record<string, string> = { quero: 'Quero ver', assistindo: 'Assistindo', finalizado: 'Visto', pausado: 'Pausado', abandonado: 'Abandonado' }
type Info = { favorite: boolean; status: string | null; progress: number | null; progressLabel: string | null }

/** Favorito, status e progresso de cada item (os mesmos da página original). */
function useItemInfo() {
  const books = useCollection('books').data ?? EMPTY
  const titles = useCollection('titles').data ?? EMPTY
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const pls = useCollection('music_links').data ?? EMPTY
  return useMemo(() => {
    const map = new Map<string, Info>()
    for (const b of books) {
      const p = b.pages && b.currentPage != null ? Math.min(1, b.currentPage / b.pages) : b.status === 'lido' ? 1 : null
      map.set(`livro:${b.id}`, { favorite: !!b.favorite, status: BOOK_ST[b.status] ?? null, progress: p, progressLabel: b.pages && b.currentPage != null && b.status === 'lendo' ? `pág. ${b.currentPage} de ${b.pages}` : null })
    }
    for (const t of titles) {
      const eps = t.seasons.flatMap((x) => x.episodes ?? [])
      const seen = eps.filter((e) => e.watched).length
      const p = t.kind === 'serie' && eps.length ? seen / eps.length : t.status === 'finalizado' ? 1 : null
      map.set(`titulo:${t.id}`, { favorite: !!t.favorite, status: TITLE_ST[t.status] ?? null, progress: p, progressLabel: t.kind === 'serie' && eps.length ? `${seen} de ${eps.length} episódios` : null })
    }
    const plain = (type: string, xs: { id: string; favorite?: boolean | null }[]) => xs.forEach((x) => map.set(`${type}:${x.id}`, { favorite: !!x.favorite, status: null, progress: null, progressLabel: null }))
    plain('musica', tracks)
    plain('album', albums)
    plain('playlist', pls)
    return (type: string, id: string): Info => map.get(`${type}:${id}`) ?? { favorite: false, status: null, progress: null, progressLabel: null }
  }, [books, titles, tracks, albums, pls])
}

/** Biblioteca de Estudos (E1): o que já está ligado a algum estudo, sem cadastro novo. */
export function StudyLibrary({ sel, scope }: { sel?: StudySel; scope?: ReactNode } = {}) {
  const data = useStudyData()
  const { entries: everything } = useStudyLibrary(data)
  const entries = useMemo(() => (sel?.a ? everything.filter((e) => e.origins.some((o) => originIn(o, sel, data))) : everything), [everything, sel, data])
  const openRef = useOpenRef()
  const openFull = useOpenFullItem()
  const navigate = useNavigate()
  const ub = useUpdate('books')
  const ut = useUpdate('titles')
  const um = useUpdate('music_tracks')
  const ua = useUpdate('music_albums')
  const up = useUpdate('music_links')
  const removeLink = useRemove('entity_links')
  const links = useCollection('entity_links').data ?? EMPTY
  const [kind, setKind] = useState<Kind>('tudo')
  const views = usePageViews('estudos-biblioteca', 'estudos-biblioteca', VIEW_OPTIONS, VIEW_DEFAULTS)
  const [picked, setPicked] = useState<LView | null>(null)
  const view: LView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'gallery')
  const [q, setQ] = useState('')
  const [favs, setFavs] = useState(false)
  const [adding, setAdding] = useState(false)
  const list = entries
    .filter((e) => (kind === 'tudo' || KIND_OF[e.item.type] === kind) && (!favs || e.favorite) && (!q.trim() || matchesQuery(`${e.item.title} ${e.item.sub} ${e.origins.map((o) => o.label).join(' ')}`, q)))
    .sort((a, b) => a.item.title.localeCompare(b.item.title, 'pt-BR'))
  const toggleFav = (e: Entry) => {
    const patch = { id: e.item.id, patch: { favorite: !e.favorite } }
    const t = e.item.type
    if (t === 'livro') ub.mutate(patch)
    else if (t === 'titulo') ut.mutate(patch)
    else if (t === 'musica') um.mutate(patch)
    else if (t === 'album') ua.mutate(patch)
    else up.mutate(patch)
  }
  const openOrigin = (o: Origin) => {
    if (o.type === 'estudo') return openFull('estudo', o.id)
    const g = data.groupById.get(o.id)
    if (g) void navigate({ to: AREA_PATHS[g.area], search: { g: g.parentId ?? g.id } } as never)
  }
  const card = (e: Entry) => (
            <li key={`${e.item.type}:${e.item.id}`} className="es-lib-item" style={{ '--c': e.item.color } as CSSProperties}>
              <button type="button" className="es-lib-open" onClick={() => openRef({ type: e.item.type, id: e.item.id })}>
                <span className="es-lib-cover">{e.item.image ? <Photo src={e.item.image} alt="" /> : <Link2 aria-hidden />}</span>
                <span className="min-w-0">
                  <b className="block">{e.item.title}</b>
                  <small className="text-muted">{e.item.sub}</small>
                  {e.status && <span className="es-lib-status">{e.status}</span>}
                  {e.progress != null && (
                    <span className="es-lib-prog" role="img" aria-label={e.progressLabel ?? `${Math.round(e.progress * 100)}%`}>
                      <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
                    </span>
                  )}
                  {e.progressLabel && <small className="block text-muted">{e.progressLabel}</small>}
                </span>
              </button>
              <div className="es-lib-origins">
                {e.origins.map((o) => (
                  <span key={o.linkId} className="es-origin" style={{ '--c': o.color } as CSSProperties}>
                    <button type="button" onClick={() => openOrigin(o)} title="Abrir">
                      {o.flag} {o.label}
                    </button>
                    <button
                      type="button"
                      aria-label={`Desligar de ${o.label}`}
                      onClick={() => {
                        const l = links.find((x) => x.id === o.linkId)
                        if (l) removeLink.mutate(l, 'Ligação desfeita')
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <button type="button" className="icon-btn icon-btn-sm es-lib-fav" aria-pressed={e.favorite} aria-label={e.favorite ? `Tirar ${e.item.title} dos favoritos` : `Favoritar ${e.item.title}`} onClick={() => toggleFav(e)}>
                <Heart className={cn('h-4 w-4', e.favorite && 'fill-current')} />
              </button>
            </li>
  )
  return (
    <div className="flex flex-col gap-4">
      <div className="filter-bar toolbar-row" role="group" aria-label="Filtros da Biblioteca de Estudos">
        {scope}
        <SearchBox className="ml-auto" value={q} onChange={setQ} label="Buscar na Biblioteca de Estudos" />
        <PillSelect label="Tipo" value={kind} neutral="tudo" onChange={(v) => setKind(v as Kind)} options={KINDS} />
        <FavFilter on={favs} onChange={setFavs} />
        <span className="text-xs text-muted">{list.length === 1 ? '1 item' : `${list.length} itens`}</span>
      </div>
      <ToolbarTop
        tabs={
          <div className="flex items-center gap-1">
            <ViewTabs label="Visualização da Biblioteca de Estudos" options={VIEW_OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
            <ViewsMenu pageLabel="Biblioteca de Estudos" options={VIEW_OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
          </div>
        }
      >
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus /> Ligar ou cadastrar
        </Button>
      </ToolbarTop>
      {list.length === 0 ? (
        <p className="item-empty">
          {entries.length
            ? 'Nenhum item com esses filtros.'
            : 'Nada ligado aos estudos ainda. Em “+ Ligar ou cadastrar”, escolha (ou cadastre na hora) um livro, filme, série ou música e o tópico, idioma, categoria ou país dele. Ele aparece aqui e na página do tópico, sem cópia. Vídeos e links ficam nos materiais de cada tópico.'}
        </p>
      ) : (
        <LibraryView view={view} list={list} card={card} openRef={(e) => openRef({ type: e.item.type, id: e.item.id })} openOrigin={openOrigin} toggleFav={toggleFav} />
      )}
      <LinkDialog open={adding} onOpenChange={setAdding} data={data} />
    </div>
  )
}

/** O corpo da Biblioteca em cada visualização. */
function LibraryView({ view, list, card, openRef, openOrigin, toggleFav }: { view: LView; list: Entry[]; card: (e: Entry) => ReactNode; openRef: (e: Entry) => void; openOrigin: (o: Origin) => void; toggleFav: (e: Entry) => void }) {
  if (view === 'gallery' || view === 'list')
    return (
      <GroupList id="estudos-biblioteca" items={list} name={(e) => e.item.title} rowKey={(e) => `${e.item.type}:${e.item.id}`} count={['item', 'itens']} facts={[{ label: 'Tipo', of: (e) => TYPE_LABEL[e.item.type] }, { label: 'Área', of: (e) => (e.origins[0] ? AREA_LABELS[e.origins[0].area] : null) }, { label: 'Tópico', of: (e) => e.origins[0]?.shelf }]}>
        {(rows) => (
          <ul className={view === 'gallery' ? 'es-lib-grid' : 'es-lib-list'} aria-label="Itens da Biblioteca de Estudos">
            {rows.map(card)}
          </ul>
        )}
      </GroupList>
    )
  if (view === 'board') {
    const shelves = new Map<string, { o: Origin; items: Entry[] }>()
    for (const e of list) for (const o of e.origins) {
      const k = `${o.type}:${o.id}`
      const sh = shelves.get(k) ?? { o, items: [] }
      sh.items.push(e)
      shelves.set(k, sh)
    }
    return (
      <div className="es-shelves" aria-label="Itens da Biblioteca de Estudos por tópico">
        {[...shelves.values()]
          .sort((a, b) => a.o.label.localeCompare(b.o.label, 'pt-BR'))
          .map(({ o, items }) => (
            <section key={`${o.type}:${o.id}`} className="es-shelf" style={{ '--c': o.color } as CSSProperties} aria-label={o.label}>
              <header>
                <button type="button" className="es-link" onClick={() => openOrigin(o)}>
                  <b>
                    {o.flag} {o.label}
                  </b>
                </button>
                <small className="text-muted">{items.length === 1 ? '1 item' : `${items.length} itens`}</small>
              </header>
              <ul className="es-shelf-row">
                {items.map((e) => (
                  <li key={`${e.item.type}:${e.item.id}`}>
                    <button type="button" className="es-shelf-item" onClick={() => openRef(e)} title={e.item.title}>
                      <span className="es-lib-cover">{e.item.image ? <Photo src={e.item.image} alt="" /> : <Link2 aria-hidden />}</span>
                      <span className="es-shelf-t">{e.item.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    )
  }
  if (view === 'blocks')
    return (
      <div className="es-byarea">
        {STUDY_AREAS.map((area) => {
          const items = list.filter((e) => e.origins.some((o) => o.area === area))
          return (
            <section key={area} className="es-byarea-col" aria-label={AREA_LABELS[area]}>
              <h3>
                {AREA_LABELS[area]} <small className="text-muted">{items.length}</small>
              </h3>
              {items.length ? <ul className="es-lib-list is-compact">{items.map(card)}</ul> : <p className="text-sm text-muted">Nada ligado.</p>}
            </section>
          )
        })}
      </div>
    )
  return (
    <NotionTable
      label="Itens da Biblioteca de Estudos"
      rows={list}
      columns={[
        { key: 'nome', label: 'Título', fixed: true, sort: (e) => e.item.title.toLocaleLowerCase('pt-BR'), cell: (e) => <button type="button" className="es-link text-left" onClick={() => openRef(e)}>{e.item.title}</button> },
        { ...textCol<(typeof list)[number]>('tipo', 'Tipo', (e) => TYPE_LABEL[e.item.type] ?? e.item.sub) },
        { ...textCol<(typeof list)[number]>('status', 'Status', (e) => e.status) },
        { key: 'progresso', label: 'Progresso', sort: (e) => e.progress ?? -1, cell: (e) => e.progressLabel ?? (e.progress != null ? `${Math.round(e.progress * 100)}%` : '—') },
        {
          ...textCol<(typeof list)[number]>('estudos', 'Estudos', (e) => e.origins[0]?.label),
          cell: (e) => (
                <div className="flex flex-wrap gap-1">
                  {e.origins.map((o) => (
                    <button key={o.linkId} type="button" className="es-origin-mini" style={{ '--c': o.color } as CSSProperties} onClick={() => openOrigin(o)}>
                      {o.flag} {o.label}
                    </button>
                  ))}
                </div>
          ),
        },
        {
          ...textCol<(typeof list)[number]>('favorito', 'Favorito', (e) => (e.favorite ? 'Favoritos' : 'Outros')),
          cell: (e) => (
                <button type="button" className="icon-btn icon-btn-sm" aria-pressed={e.favorite} aria-label={e.favorite ? `Tirar ${e.item.title} dos favoritos` : `Favoritar ${e.item.title}`} onClick={() => toggleFav(e)}>
                  <Heart className={cn('h-4 w-4', e.favorite && 'fill-current')} />
                </button>
          ),
        },
      ]}
      rowKey={(e) => `${e.item.type}:${e.item.id}`}
      searchText={(e) => e.item.title}
      countLabel={(n) => (n === 1 ? '1 item' : `${n} itens`)}
    />
  )
}

/** Ligar um item que já existe a um estudo, ou ir cadastrar em Livros, Filmes, Séries ou Música. */
function LinkDialog({ open, onOpenChange, data }: { open: boolean; onOpenChange: (o: boolean) => void; data: StudyData }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Ligar aos estudos" accent={STUDY_COLOR}>
      {open && <LinkForm data={data} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function LinkForm({ data, onDone }: { data: StudyData; onDone: () => void }) {
  const insert = useInsert('entity_links')
  const quick = useQuickCreate()
  const { candidates } = useStudyLibrary(data)
  const [q, setQ] = useState('')
  const [item, setItem] = useState<Linkable | null>(null)
  const [target, setTarget] = useState<{ topicId: string | null; groupId: string | null }>({ topicId: null, groupId: null })
  const results = q.trim() ? candidates.filter((c) => matchesQuery(`${c.title} ${c.sub}`, q)).slice(0, 10) : []
  const tLabel = target.topicId ? data.topicById.get(target.topicId)?.title : target.groupId ? data.groupById.get(target.groupId)?.name : null
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">1. O livro, filme, série ou música</span>
        {item ? (
          <div className="es-target">
            <span className="min-w-0 flex-1 truncate">
              {item.title} <small className="text-muted">{item.sub}</small>
            </span>
            <button type="button" className="icon-btn icon-btn-sm" aria-label="Trocar o item" onClick={() => setItem(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nos seus livros, filmes, séries e músicas" aria-label="Buscar o item" />
            {results.length > 0 && (
              <ul className="es-target-list" aria-label="Itens encontrados">
                {results.map((r) => (
                  <li key={`${r.type}:${r.id}`}>
                    <button type="button" onClick={() => (setItem(r), setQ(''))}>
                      <b>{r.title}</b> <small className="text-muted">{r.sub}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {q.trim() && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cadastrar novo">
                <span className="text-xs text-muted">{results.length ? 'Não é nenhum desses? Cadastrar' : 'Nada encontrado. Cadastrar'} “{q.trim()}” como:</span>
                {QUICK.filter((k) => LIB_QUICK.includes(k.key)).map((k) => (
                  <button
                    key={k.key}
                    type="button"
                    className="chip chip-sm"
                    onClick={() => {
                      const id = quick(k, q)
                      setItem({ type: k.type, id, title: q.trim(), sub: k.label, color: STUDY_COLOR })
                      setQ('')
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> {k.label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">2. A qual estudo</span>
        <TargetPicker data={data} value={target} label={tLabel ?? null} onChange={setTarget} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={!item || !(target.topicId || target.groupId)}
          onClick={() => {
            if (!item) return
            const to = target.topicId ? { toType: 'estudo', toId: target.topicId } : { toType: 'estudo_grupo', toId: target.groupId! }
            insert.mutate({ fromType: item.type, fromId: item.id, ...to, relation: 'estudo', note: null })
            onDone()
          }}
        >
          <Link2 /> Ligar
        </Button>
      </div>
    </div>
  )
}
