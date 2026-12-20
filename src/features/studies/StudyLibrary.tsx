import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { LayoutGrid, Link2, List, Plus, Star, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Dialog } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { EntityLink } from '@/domain/entities'
import { AREA_PATHS, STUDY_COLOR } from '@/domain/studies'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { SearchBox } from '../common/SearchBox'
import { useLinkables, useOpenRef, type Linkable } from '../links/useLinkables'
import { useOpenFullItem } from '../item/useOpenItem'
import { useStudyData, type StudyData } from './data'
import { TargetPicker } from './StudyCalendar'

const EMPTY: never[] = []
/** O que a Biblioteca de Estudos mostra: os mesmos livros, filmes, séries e músicas do app (vídeos e links ficam nos tópicos). */
export const LIB_TYPES = ['livro', 'titulo', 'musica', 'album', 'playlist'] as const
const STUDY_TYPES = ['estudo', 'estudo_grupo']
type Kind = 'tudo' | 'livros' | 'filmes' | 'musicas'
const KIND_OF: Record<string, Kind> = { livro: 'livros', titulo: 'filmes', musica: 'musicas', album: 'musicas', playlist: 'musicas' }
const KINDS: { id: Kind; label: string }[] = [
  { id: 'tudo', label: 'Tudo' },
  { id: 'livros', label: '📖 Livros' },
  { id: 'filmes', label: '🎬 Filmes e séries' },
  { id: 'musicas', label: '🎵 Músicas' },
]

type Origin = { linkId: string; type: string; id: string; label: string; flag: string; color: string }
type Entry = { item: Linkable; origins: Origin[]; favorite: boolean }

/** De onde veio a ligação: o tópico (ou o idioma, a categoria, o continente). */
function originOf(l: EntityLink, data: StudyData): Origin | null {
  const [type, id] = STUDY_TYPES.includes(l.toType) ? [l.toType, l.toId] : [l.fromType, l.fromId]
  if (type === 'estudo') {
    const t = data.topicById.get(id)
    if (!t) return null
    const g = t.groupId ? data.groupById.get(t.groupId) : undefined
    const p = g?.parentId ? data.groupById.get(g.parentId) : undefined
    const flag = t.kind === 'pais' ? (t.info.flag ?? '') : ((p?.meta.flag as string) ?? g?.icon ?? '')
    return { linkId: l.id, type, id, label: [p?.name, t.level ? (t.level === 'C' ? 'C1/C2' : t.level) : null, t.title].filter(Boolean).join(' · '), flag, color: p?.color ?? g?.color ?? STUDY_COLOR }
  }
  const g = data.groupById.get(id)
  if (!g) return null
  return { linkId: l.id, type, id, label: g.name, flag: (g.meta.flag as string) ?? g.icon ?? '', color: g.color ?? STUDY_COLOR }
}

/** Os itens ligados aos estudos (uma entrada por item, com todas as origens). */
export function useStudyLibrary(data: StudyData) {
  const links = useCollection('entity_links').data ?? EMPTY
  const { all, find } = useLinkables()
  const favOf = useFavorites()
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
      const e = map.get(k) ?? { item, origins: [], favorite: favOf(other.type, other.id) }
      if (!e.origins.some((x) => x.type === o.type && x.id === o.id)) e.origins.push(o)
      map.set(k, e)
    }
    return { entries: [...map.values()], candidates: all.filter((x) => (LIB_TYPES as readonly string[]).includes(x.type)) }
  }, [links, all, find, data, favOf])
}

function useFavorites() {
  const books = useCollection('books').data ?? EMPTY
  const titles = useCollection('titles').data ?? EMPTY
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const pls = useCollection('music_links').data ?? EMPTY
  return useMemo(() => {
    const favs = new Set<string>()
    const add = (type: string, xs: { id: string; favorite?: boolean | null }[]) => xs.forEach((x) => x.favorite && favs.add(`${type}:${x.id}`))
    add('livro', books)
    add('titulo', titles)
    add('musica', tracks)
    add('album', albums)
    add('playlist', pls)
    return (type: string, id: string) => favs.has(`${type}:${id}`)
  }, [books, titles, tracks, albums, pls])
}

/** Biblioteca de Estudos (E1): o que já está ligado a algum estudo, sem cadastro novo. */
export function StudyLibrary() {
  const data = useStudyData()
  const { entries } = useStudyLibrary(data)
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
  const [layout, setLayout] = useState<'galeria' | 'lista'>('galeria')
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
  return (
    <div className="flex flex-col gap-4">
      <div className="toolbar-top">
        <div className="tabs-pair">
          <div className="view-tabs" role="tablist" aria-label="Tipo">
            {KINDS.map((k) => (
              <button key={k.id} type="button" role="tab" className="view-tab" aria-selected={kind === k.id} onClick={() => setKind(k.id)}>
                {k.label}
              </button>
            ))}
          </div>
          <span className="tabs-sep" aria-hidden />
          <div className="view-tabs" role="tablist" aria-label="Jeito de ver">
            <button type="button" role="tab" className="view-tab" aria-selected={layout === 'galeria'} onClick={() => setLayout('galeria')}>
              <LayoutGrid className="h-3.5 w-3.5" /> Galeria
            </button>
            <button type="button" role="tab" className="view-tab" aria-selected={layout === 'lista'} onClick={() => setLayout('lista')}>
              <List className="h-3.5 w-3.5" /> Lista
            </button>
          </div>
        </div>
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus /> Ligar ou cadastrar
        </Button>
      </div>
      <div className="filter-bar toolbar-row" role="group" aria-label="Filtros da Biblioteca de Estudos">
        <SearchBox value={q} onChange={setQ} label="Buscar na Biblioteca de Estudos" />
        <button type="button" className="chip chip-sm" aria-pressed={favs} onClick={() => setFavs((v) => !v)}>
          <Star className="h-3.5 w-3.5" /> Favoritos
        </button>
        <span className="text-xs text-muted">{list.length === 1 ? '1 item' : `${list.length} itens`}</span>
      </div>
      {list.length === 0 ? (
        <p className="item-empty">
          {entries.length
            ? 'Nenhum item com esses filtros.'
            : 'Nada ligado aos estudos ainda. Em “+ Ligar ou cadastrar”, escolha um livro, filme, série ou música que você já tem no app e o tópico, idioma, categoria ou país dele. Ele aparece aqui e na página do tópico, sem cópia. Vídeos e links ficam nos materiais de cada tópico.'}
        </p>
      ) : (
        <ul className={cn(layout === 'galeria' ? 'es-lib-grid' : 'es-lib-list')} aria-label="Itens da Biblioteca de Estudos">
          {list.map((e) => (
            <li key={`${e.item.type}:${e.item.id}`} className="es-lib-item" style={{ '--c': e.item.color } as CSSProperties}>
              <button type="button" className="es-lib-open" onClick={() => openRef({ type: e.item.type, id: e.item.id })}>
                <span className="es-lib-cover">{e.item.image ? <Photo src={e.item.image} alt="" /> : <Link2 aria-hidden />}</span>
                <span className="min-w-0">
                  <b className="block">{e.item.title}</b>
                  <small className="text-muted">{e.item.sub}</small>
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
                <Star className={cn('h-4 w-4', e.favorite && 'fill-current')} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <LinkDialog open={adding} onOpenChange={setAdding} data={data} />
    </div>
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
  const navigate = useNavigate()
  const insert = useInsert('entity_links')
  const { candidates } = useStudyLibrary(data)
  const [q, setQ] = useState('')
  const [item, setItem] = useState<Linkable | null>(null)
  const [target, setTarget] = useState<{ topicId: string | null; groupId: string | null }>({ topicId: null, groupId: null })
  const results = q.trim() ? candidates.filter((c) => matchesQuery(`${c.title} ${c.sub}`, q)).slice(0, 10) : []
  const tLabel = target.topicId ? data.topicById.get(target.topicId)?.title : target.groupId ? data.groupById.get(target.groupId)?.name : null
  const go = (key: string) => {
    onDone()
    void navigate({ to: pageByKey(key)!.path } as never)
  }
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
            {q.trim() && !results.length && <span className="text-xs text-muted">Nada encontrado. Cadastre primeiro (botões abaixo).</span>}
          </>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">2. A qual estudo</span>
        <TargetPicker data={data} value={target} label={tLabel ?? null} onChange={setTarget} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Ainda não tem no app? Cadastre em:</span>
        <button type="button" className="chip chip-sm" onClick={() => go('biblioteca-livros')}>
          Livros
        </button>
        <button type="button" className="chip chip-sm" onClick={() => go('assistir-filmes')}>
          Filmes
        </button>
        <button type="button" className="chip chip-sm" onClick={() => go('assistir-series')}>
          Séries
        </button>
        <button type="button" className="chip chip-sm" onClick={() => go('musica')}>
          Música
        </button>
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
