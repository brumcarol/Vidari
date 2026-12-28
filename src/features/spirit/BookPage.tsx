import { Fragment, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowLeft, BookOpen, ChevronDown, ChevronRight, CircleHelp, Heart, History, Library, Menu, MoreHorizontal, Pencil, Plus, Search, Settings, Trash2, X } from 'lucide-react'
import { Link, useNavigate } from '@tanstack/react-router'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import { Button, ColorField, Dialog, Segmented, TextArea, TextField } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import type { SpiritBook, SpiritNode } from '@/domain/entities'
import { bookInfo, type BookInfo } from '@/domain/spirit-catalog'
import { celebrationsOf, DOUBT_STATUS, isWritten, KIND_LABEL, nodeRoute, nodeText, pathOf, snippet, SPIRIT_COLOR, SPIRIT_ROOT, STUDY_STATE, subtree } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { dateFriendly, dateWithWeekday, todayISO, toISODateInTZ } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { CropButton } from '../common/CropButton'
import { Photo, PhotoField } from '../explore/PhotoField'
import { usePreference } from '../prefs/usePreference'

import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { FieldsSetup, NodeDialog, NodeView } from './NodeView'
import { AutoText, FavHeart, Glyph, Heading, Loading, NodeRow, PHOTOS } from './ui'

type Look = { style?: 'moldura' | 'couro' | 'imagem' | 'liso'; c1?: string; c2?: string; paper?: string; motto?: string; size?: 'p' | 'm' | 'g' }
const lookOf = (n: SpiritNode | undefined) => (n?.look ?? {}) as Look
const TREE = new Set(['capitulo', 'pagina', 'ficha', 'pratica'])
const day = (iso: string) => toISODateInTZ(new Date(iso))

export const WitchGrimoire = () => <BookPage book="bruxaria-grimorio" />
export const WitchShadows = () => <BookPage book="bruxaria-sombras" />
export const PombagiraGrimoire = () => <BookPage book="pombagira-grimorio" />
export const PombagiraShadows = () => <BookPage book="pombagira-sombras" />

const bookVars = (info: BookInfo, look: Look) => ({ '--b1': look.c1 ?? info.c1, '--b2': look.c2 ?? info.c2, '--paper': look.paper ?? info.paper }) as CSSProperties

/** A capa: a mesma na estante, no menu do livro (miniatura) e na abertura. */
export function BookCover({ info, node, size = 'm', children }: { info: BookInfo; node?: SpiritNode; size?: 'p' | 'm' | 'g'; children?: ReactNode }) {
  const look = lookOf(node)
  return (
    <span className={cn('sb-cover', `is-${size}`, `is-${look.style ?? 'moldura'}`, node?.image && 'has-img', info.area === 'pombagira' && 'is-rose')} style={bookVars(info, look)}>
      {node?.image && <Photo src={node.image} alt="" className="sb-cover-img" />}
      <span className="sb-cover-in">
        <Glyph name={node?.icon ?? info.icon} className="sb-cover-sym" />
        {size !== 'p' && <b>{node?.title ?? info.name}</b>}
        {size !== 'p' && node?.subtitle && <small>{node.subtitle}</small>}
      </span>
      {children}
    </span>
  )
}

type Section = 'favoritos' | 'busca' | 'duvidas' | 'fontes' | 'historico' | 'configuracoes'
const SECTIONS: { id: Section; label: string; icon: typeof Heart }[] = [
  { id: 'favoritos', label: 'Favoritos', icon: Heart },
  { id: 'duvidas', label: 'Caderno de dúvidas', icon: CircleHelp },
  { id: 'fontes', label: 'Fontes e bibliografia', icon: Library },
  { id: 'historico', label: 'Histórico de alterações', icon: History },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
]

function BookPage({ book }: { book: SpiritBook }) {
  const info = bookInfo(book)!
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  const [q, setQ] = useState('')
  const cover = data.of('livro', book)[0]
  const look = lookOf(cover)
  const cur = search.p ? data.byId.get(search.p) : undefined
  const open = (n: SpiritNode) => {
    setMenu(false)
    setQ('')
    if (n.kind === 'livro' && n.book === book) return go({})
    if (n.book === book) return (go({ p: n.id }), window.scrollTo({ top: 0 }))
    void navigate(nodeRoute(n) as never)
  }
  const section = (v?: string) => (setMenu(false), setQ(''), go(v ? { v } : {}))
  if (data.loading || !cover) return <Loading data={data} />
  return (
    <div className={cn('sb', info.area === 'pombagira' && 'is-rose', `is-${info.part}`, `sz-${look.size ?? 'm'}`)} style={bookVars(info, look)}>
      <button type="button" className="sb-open" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <Menu aria-hidden /> Índice do livro
      </button>
      {menu && <button type="button" className="sb-veil" aria-label="Fechar o índice" onClick={() => setMenu(false)} />}
      <aside className={cn('sb-side', menu && 'is-open')} aria-label={`Menu de ${cover.title}`}>
        <Link to={`${SPIRIT_ROOT}/${info.area}` as never} className="sb-back">
          <ArrowLeft aria-hidden /> {info.area === 'bruxaria' ? 'Bruxaria' : 'Pombagira'}
        </Link>
        <button type="button" className="sb-brand" onClick={() => section()} aria-label={`Abrir a capa de ${cover.title}`}>
          <BookCover info={info} node={cover} size="p" />
          <span>
            <b>{cover.title}</b>
            <small>{cover.subtitle || 'Capa e sumário'}</small>
          </span>
        </button>
        <label className="sb-search">
          <Search aria-hidden />
          <input type="search" aria-label={`Buscar em ${cover.title}`} placeholder="Buscar neste livro" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setMenu(false)} />
        </label>
        {menu && q.trim() && (
          <button type="button" className="sb-see" onClick={() => setMenu(false)}>
            Ver os resultados
          </button>
        )}
        <nav aria-label="Partes do livro" className="sb-parts">
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" className={cn(search.v === s.id && !cur && 'is-on')} aria-current={search.v === s.id && !cur ? 'page' : undefined} onClick={() => section(s.id)}>
              <s.icon aria-hidden /> {s.label}
            </button>
          ))}
        </nav>
        <Tree book={book} data={data} actions={actions} current={cur?.id} onOpen={open} />
      </aside>
      <div className="sb-page">
        {q.trim() ? (
          <Results q={q} book={book} data={data} onOpen={open} />
        ) : cur && cur.book === book ? (
          <>
            <nav className="sb-crumbs" aria-label="Onde você está no livro">
              <button type="button" onClick={() => section()}>
                Sumário
              </button>
              {pathOf(cur, data.byId).map((x) => (
                <span key={x.id}>
                  <ChevronRight aria-hidden />
                  <button type="button" onClick={() => open(x)}>
                    {x.title}
                  </button>
                </span>
              ))}
            </nav>
            {cur.kind === 'capitulo' ? <Chapter key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => section()} /> : <NodeView key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => (cur.parentId && data.byId.has(cur.parentId) ? go({ p: cur.parentId }) : section())} recordId={search.r} onRecord={(r) => go({ p: cur.id, ...(r ? { r } : {}) }, true)} />}
            <Turn n={cur} book={book} data={data} onOpen={open} />
          </>
        ) : search.p ? (
          <p className="item-empty">Esta página não está mais no livro. Se foi excluída há menos de 30 dias, ela está na Lixeira.</p>
        ) : search.v === 'favoritos' ? (
          <Favorites book={book} data={data} actions={actions} onOpen={open} />
        ) : search.v === 'duvidas' || search.v === 'fontes' ? (
          <Notebook key={search.v} kind={search.v === 'duvidas' ? 'duvida' : 'fonte'} book={book} data={data} actions={actions} onOpen={open} />
        ) : search.v === 'historico' ? (
          <Changes book={book} data={data} onOpen={open} />
        ) : search.v === 'configuracoes' ? (
          <BookSettings info={info} cover={cover} data={data} actions={actions} />
        ) : (
          <Opening info={info} cover={cover} data={data} actions={actions} onOpen={open} onSettings={() => section('configuracoes')} />
        )}
      </div>
    </div>
  )
}

/* ---------- Menu em árvore ---------- */

function Tree({ book, data, actions, current, onOpen }: { book: SpiritBook; data: SpiritData; actions: SpiritActions; current?: string; onOpen: (n: SpiritNode) => void }) {
  const pref = usePreference<Record<string, string[]>>('livros-indice', {})
  const opened = useMemo(() => new Set(pref.value[book] ?? []), [pref.value, book])
  const [renaming, setRenaming] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ id: string; over: string | null; mode: 'before' | 'inside' } | null>(null)
  const flip = (id: string, on = !opened.has(id)) => pref.save({ [book]: on ? [...opened, id] : [...opened].filter((x) => x !== id) })
  const trail = useMemo(() => new Set(current && data.byId.get(current) ? pathOf(data.byId.get(current)!, data.byId).map((x) => x.id) : []), [current, data.byId])
  const shadows = book.endsWith('-sombras')
  const roots = (data.kids.get(`raiz:${book}`) ?? []).filter((n) => TREE.has(n.kind))
  const create = (parent: SpiritNode | null, kind: 'capitulo' | 'pagina' | 'ficha' | 'pratica') => {
    const id = actions.addInside(parent, book, kind, { capitulo: parent ? 'Novo subcapítulo' : 'Novo capítulo', pagina: 'Nova página', ficha: 'Nova ficha', pratica: 'Nova prática' }[kind])
    if (parent) flip(parent.id, true)
    setRenaming(id)
  }
  const step = (n: SpiritNode, d: -1 | 1) => {
    const sib = (data.kids.get(n.parentId && data.byId.has(n.parentId) ? n.parentId : `raiz:${book}`) ?? []).filter((x) => TREE.has(x.kind))
    const i = sib.findIndex((x) => x.id === n.id)
    const before = d < 0 ? sib[i - 1] : sib[i + 2]
    if (d < 0 ? i > 0 : i < sib.length - 1) actions.move(n.id, n.parentId ?? null, book, before?.id ?? null)
  }
  const Row = ({ n, depth }: { n: SpiritNode; depth: number }) => {
    const kids = (data.kids.get(n.id) ?? []).filter((x) => TREE.has(x.kind))
    const isOpen = opened.has(n.id) || trail.has(n.id)
    const over = drag?.over === n.id && drag.id !== n.id
    return (
      <li>
        <div
          className={cn('sb-row', current === n.id && 'is-on', `is-${n.kind}`, over && `drop-${drag!.mode}`)}
          style={{ paddingLeft: `${depth * 0.8}rem` }}
          draggable={renaming !== n.id}
          onDragStart={(e) => (e.stopPropagation(), e.dataTransfer.setData('text/plain', n.id), setDrag({ id: n.id, over: null, mode: 'inside' }))}
          onDragOver={(e) => {
            if (!drag) return
            e.preventDefault()
            const r = e.currentTarget.getBoundingClientRect()
            const mode = e.clientY - r.top < r.height * 0.4 ? 'before' : 'inside'
            if (drag.over !== n.id || drag.mode !== mode) setDrag({ ...drag, over: n.id, mode })
          }}
          onDrop={(e) => {
            e.preventDefault()
            if (drag && drag.id !== n.id) {
              if (drag.mode === 'before') actions.move(drag.id, n.parentId ?? null, book, n.id)
              else if (actions.move(drag.id, n.id, book, null)) flip(n.id, true)
            }
            setDrag(null)
          }}
          onDragEnd={() => setDrag(null)}
        >
          {kids.length ? (
            <button type="button" className="sb-tw" aria-expanded={isOpen} aria-label={`${isOpen ? 'Recolher' : 'Expandir'} ${n.title}`} onClick={() => flip(n.id, !isOpen)}>
              {isOpen ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
            </button>
          ) : (
            <span className="sb-tw" aria-hidden>
              {n.kind === 'capitulo' ? '' : '·'}
            </span>
          )}
          {renaming === n.id ? (
            <input
              autoFocus
              className="sb-rename"
              aria-label="Nome da página"
              defaultValue={n.title}
              maxLength={300}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => {
                if (e.target.value.trim() && e.target.value.trim() !== n.title) actions.patch(n, { title: e.target.value.trim() })
                setRenaming(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') setRenaming(null)
              }}
            />
          ) : (
            <button type="button" className="sb-name" aria-current={current === n.id ? 'page' : undefined} onClick={() => onOpen(n)}>
              {n.icon && <Glyph name={n.icon} />} <span>{n.title}</span>
            </button>
          )}
          <RowMenu
            n={n}
            shadows={shadows}
            onNew={(k) => create(n, k)}
            onRename={() => setRenaming(n.id)}
            onStep={(d) => step(n, d)}
            onDelete={() => actions.removeTree(n)}
          />
        </div>
        {isOpen && kids.length > 0 && (
          <ul>
            {kids.map((k) => (
              <Fragment key={k.id}>{Row({ n: k, depth: depth + 1 })}</Fragment>
            ))}
          </ul>
        )}
      </li>
    )
  }
  return (
    <nav aria-label="Capítulos" className="sb-tree">
      <div className="sb-tree-h">
        <span>Capítulos</span>
        <button type="button" aria-label="Novo capítulo" title="Novo capítulo" onClick={() => create(null, 'capitulo')}>
          <Plus aria-hidden />
        </button>
      </div>
      <ul>
        {roots.map((n) => (
          <Fragment key={n.id}>{Row({ n, depth: 0 })}</Fragment>
        ))}
      </ul>
      {!roots.length && <p className="sb-none">Crie o primeiro capítulo no “+”.</p>}
    </nav>
  )
}

function RowMenu({ n, shadows, onNew, onRename, onStep, onDelete }: { n: SpiritNode; shadows: boolean; onNew: (k: 'capitulo' | 'pagina' | 'ficha' | 'pratica') => void; onRename: () => void; onStep: (d: -1 | 1) => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  const act = (f: () => void) => () => (setOpen(false), f())
  // fecha sem devolver o foco: o campo de renomear já está com ele
  const keep = useRef(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className="sb-more" aria-label={`Opções de ${n.title}`}>
          <MoreHorizontal aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="sp-menu" align="end" sideOffset={4} onCloseAutoFocus={(e) => keep.current && (e.preventDefault(), (keep.current = false))}>
          <button type="button" onClick={act(() => ((keep.current = true), onNew(shadows ? 'pratica' : 'ficha')))}>
            {shadows ? 'Nova prática aqui' : 'Nova ficha aqui'}
          </button>
          <button type="button" onClick={act(() => ((keep.current = true), onNew('pagina')))}>
            Nova página aqui
          </button>
          <button type="button" onClick={act(() => ((keep.current = true), onNew('capitulo')))}>
            Novo subcapítulo
          </button>
          <hr />
          <button type="button" onClick={act(() => ((keep.current = true), onRename()))}>
            Renomear
          </button>
          <button type="button" onClick={act(() => onStep(-1))}>
            Subir
          </button>
          <button type="button" onClick={act(() => onStep(1))}>
            Descer
          </button>
          <button type="button" className="is-danger" onClick={act(onDelete)}>
            Excluir
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/* ---------- Capa e sumário ---------- */

function Opening({ info, cover, data, actions, onOpen, onSettings }: { info: BookInfo; cover: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; onSettings: () => void }) {
  const chapters = (data.kids.get(`raiz:${info.book}`) ?? []).filter((n) => TREE.has(n.kind))
  const motto = lookOf(cover).motto
  return (
    <>
      <section className="sb-opening" aria-label="Capa">
        <BookCover info={info} node={cover} size="g">
          <span className="sb-cover-crop">
            <CropButton icon src={cover.image} folder={PHOTOS} onDone={(image) => actions.patch(cover, { image })} />
          </span>
        </BookCover>
        <div className="sb-opening-tx">
          <h1>{cover.title}</h1>
          {cover.subtitle && <p className="sp-sub">{cover.subtitle}</p>}
          <span className="sb-orn" aria-hidden />
          {cover.summary && <p className="sb-desc">{cover.summary}</p>}
          {motto && <blockquote className="sb-motto">{motto}</blockquote>}
          <Button variant="secondary" size="sm" className="self-start" onClick={onSettings}>
            <Pencil aria-hidden /> Personalizar a capa
          </Button>
        </div>
      </section>
      <section aria-label="Sumário">
        <Heading title="Sumário" count={chapters.length}>
          <Button size="sm" variant="ghost" onClick={() => onOpen({ ...cover, id: actions.addInside(null, info.book, 'capitulo', 'Novo capítulo'), kind: 'capitulo' })}>
            <Plus aria-hidden /> Capítulo
          </Button>
        </Heading>
        <ol className="sb-toc">
          {chapters.map((c) => {
            const inside = subtree(c.id, data.kids)
            const done = inside.filter(isWritten).length
            return (
              <li key={c.id}>
                <button type="button" onClick={() => onOpen(c)}>
                  <Glyph name={c.icon ?? '❧'} />
                  <b>{c.title}</b>
                  <i aria-hidden />
                  <small>
                    {inside.length} {inside.length === 1 ? 'tópico' : 'tópicos'}
                    {done > 0 && ` · ${done} escritos`}
                  </small>
                </button>
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}

/** Página anterior e próxima, na ordem do livro. */
function Turn({ n, book, data, onOpen }: { n: SpiritNode; book: SpiritBook; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const order = useMemo(() => {
    const out: SpiritNode[] = []
    const walk = (k: string) => (data.kids.get(k) ?? []).filter((x) => TREE.has(x.kind)).forEach((x) => (out.push(x), walk(x.id)))
    walk(`raiz:${book}`)
    return out
  }, [data.kids, book])
  const i = order.findIndex((x) => x.id === n.id)
  if (i < 0) return null
  const prev = order[i - 1]
  const next = order[i + 1]
  return (
    <nav className="sb-turn" aria-label="Virar a página">
      {prev ? (
        <button type="button" onClick={() => onOpen(prev)}>
          ‹ {prev.title}
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button type="button" onClick={() => onOpen(next)}>
          {next.title} ›
        </button>
      )}
    </nav>
  )
}

/* ---------- Capítulo ---------- */

const ORNAMENTS = ['❦', '☾ ✦ ☽', '✦ ✧ ✦', '❧', '⚘', '⟡', '— ◈ —']

function Chapter({ n, data, actions, onOpen, onGone }: { n: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; onGone: () => void }) {
  const [editing, setEditing] = useState(false)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [state, setState] = useState('')
  const shadows = n.book.endsWith('-sombras')
  const kids = (data.kids.get(n.id) ?? []).filter((x) => TREE.has(x.kind))
  const all = subtree(n.id, data.kids).filter((x) => TREE.has(x.kind))
  const last = [n, ...all].reduce((m, x) => (x.updatedAt > m ? x.updatedAt : m), n.updatedAt)
  const filtering = !!(q.trim() || tag || state)
  const list = (filtering ? all : kids).filter((x) => (!q.trim() || matchesQuery(nodeText(x), q)) && (!tag || x.propertyIds.includes(tag)) && (!state || (state === 'favorito' ? x.favorite : x.study === state || x.status === state)))
  const props = data.of('propriedade')
  const used = new Set(all.flatMap((x) => x.propertyIds))
  const orn = typeof n.look.ornament === 'string' ? n.look.ornament : '❦'
  const add = (kind: 'capitulo' | 'pagina' | 'ficha' | 'pratica', more?: Partial<SpiritNode>) => {
    const title = { capitulo: 'Novo subcapítulo', pagina: 'Nova página', ficha: 'Nova ficha', pratica: 'Nova prática' }[kind]
    onOpen({ ...n, id: actions.addInside(n, n.book, kind, title, more), kind })
  }
  return (
    <article aria-label={n.title}>
      <header className={cn('sb-chapter', n.image && 'has-img')}>
        {n.image && (
          <figure>
            <Photo src={n.image} alt="" />
            <CropButton icon src={n.image} folder={PHOTOS} onDone={(image) => actions.patch(n, { image })} />
          </figure>
        )}
        <Glyph name={n.icon} className="sb-chapter-sym" />
        <h1>{n.title}</h1>
        {n.subtitle && <p className="sp-sub">{n.subtitle}</p>}
        <button
          type="button"
          className="sb-chapter-orn"
          aria-label="Trocar o ornamento"
          title="Trocar o ornamento"
          onClick={() => actions.patch(n, { look: { ...n.look, ornament: ORNAMENTS[(ORNAMENTS.indexOf(orn) + 1) % ORNAMENTS.length] } })}
        >
          {orn}
        </button>
        <div className="sb-desc">
          <AutoText key={n.id} label="Descrição do capítulo" placeholder="Escreva a abertura deste capítulo" value={n.summary ?? ''} max={8000} onSave={(v) => actions.patch(n, { summary: v || null })} />
        </div>
        <p className="sb-meta">
          {all.length} {all.length === 1 ? 'conteúdo' : 'conteúdos'} · {all.filter(isWritten).length} escritos · atualizado {dateFriendly(day(last))}
        </p>
        <span className="sp-node-acts">
          <FavHeart on={n.favorite} label={n.title} onChange={(favorite) => actions.patch(n, { favorite })} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${n.title}`} title="Editar" onClick={() => setEditing(true)}>
            <Pencil aria-hidden />
          </button>
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir ${n.title}`} title="Excluir" onClick={() => (actions.removeTree(n), onGone())}>
            <Trash2 aria-hidden />
          </button>
        </span>
      </header>

      <Mirror n={n} data={data} onOpen={onOpen} />

      <Heading title={shadows ? 'Práticas e páginas' : 'Páginas e fichas'} count={list.length}>
        <Button size="sm" onClick={() => add(shadows ? 'pratica' : 'ficha')}>
          <Plus aria-hidden /> {shadows ? 'Prática' : 'Ficha'}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => add('pagina')}>
          <Plus aria-hidden /> Página
        </Button>
        <Button size="sm" variant="secondary" onClick={() => add('capitulo')}>
          <Plus aria-hidden /> Subcapítulo
        </Button>
      </Heading>
      {all.length > 3 && (
        <div className="sb-filters">
          <input type="search" className="input input-sm" aria-label={`Buscar em ${n.title}`} placeholder="Buscar neste capítulo" value={q} onChange={(e) => setQ(e.target.value)} />
          {used.size > 0 && (
            <select className="select-sm" aria-label="Filtrar por propriedade" value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">Todas as propriedades</option>
              {props.filter((p) => used.has(p.id)).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          <select className="select-sm" aria-label="Filtrar" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">Tudo</option>
            <option value="favorito">Favoritos</option>
            {shadows
              ? [['experimentar', 'Quero experimentar'], ['preparado', 'Preparado'], ['andamento', 'Em andamento'], ['realizado', 'Realizado'], ['arquivado', 'Arquivado']].map(([k, l]) => <option key={k} value={k}>{l}</option>)
              : Object.entries(STUDY_STATE).map(([k, s]) => (
                  <option key={k} value={k}>
                    {s.label}
                  </option>
                ))}
          </select>
        </div>
      )}
      {n.meta.byProperty === true && !filtering ? (
        <ByProperty n={n} kids={kids} props={props} data={data} onOpen={onOpen} onAdd={(p) => add('pratica', { propertyIds: [p.id], title: `Nova prática de ${p.title}` })} />
      ) : (
        <ul className="sb-cards">
          {list.map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => onOpen(x)}>
                {x.image ? <Photo src={x.image} alt="" /> : <Glyph name={x.icon ?? (x.kind === 'capitulo' ? '❧' : x.kind === 'pagina' ? '✎' : x.kind === 'pratica' ? '✦' : '❖')} />}
                <span>
                  <b>{x.title}</b>
                  <small>{[KIND_LABEL[x.kind], x.kind === 'capitulo' ? `${subtree(x.id, data.kids).length} dentro` : isWritten(x) ? null : 'em branco', filtering ? pathOf(x, data.byId).at(-1)?.title : null].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
              {x.favorite && <Heart className="sb-card-fav" aria-label="Favorito" />}
            </li>
          ))}
        </ul>
      )}
      {!list.length && !n.meta.byProperty && !n.meta.shows && <p className="text-muted">{filtering ? 'Nada com esse filtro.' : 'Este capítulo ainda está em branco.'}</p>}
      <NodeDialog key={String(editing)} n={editing ? n : null} data={data} actions={actions} onClose={() => setEditing(false)} />
    </article>
  )
}

function ByProperty({ n, kids, props, data, onOpen, onAdd }: { n: SpiritNode; kids: SpiritNode[]; props: SpiritNode[]; data: SpiritData; onOpen: (n: SpiritNode) => void; onAdd: (p: SpiritNode) => void }) {
  const rest = kids.filter((k) => !k.propertyIds.length)
  return (
    <div className="sb-props">
      {props.map((p) => {
        const xs = kids.filter((k) => k.propertyIds.includes(p.id))
        return (
          <section key={p.id} aria-label={`${n.title}: ${p.title}`}>
            <h3 className="sp-h3">
              {p.title} <small>{xs.length || ''}</small>
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Nova prática de ${p.title}`} onClick={() => onAdd(p)}>
                <Plus aria-hidden />
              </button>
            </h3>
            {xs.length > 0 && (
              <ul className="sp-list">
                {xs.map((x) => (
                  <NodeRow key={x.id} n={x} data={data} onOpen={onOpen} />
                ))}
              </ul>
            )}
          </section>
        )
      })}
      {rest.length > 0 && (
        <section aria-label="Sem propriedade">
          <h3 className="sp-h3">Sem propriedade</h3>
          <ul className="sp-list">
            {rest.map((x) => (
              <NodeRow key={x.id} n={x} data={data} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** Capítulos que mostram registros de outra página (celebrações, propriedades, cartas): os originais, sem cópia. */
function Mirror({ n, data, onOpen }: { n: SpiritNode; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const shows = n.meta.shows
  const year = Number(todayISO().slice(0, 4))
  if (typeof shows !== 'string') return null
  const list: { n: SpiritNode; sub?: string }[] =
    shows === 'saba' || shows === 'esba'
      ? celebrationsOf(data.nodes, year).filter((c) => (c.node.meta.group ?? 'saba') === shows).map((c) => ({ n: c.node, sub: c.date ? dateWithWeekday(c.date) : 'sem data' }))
      : shows === 'propriedade'
        ? data.of('propriedade').map((x) => ({ n: x }))
        : (data.kids.get(`raiz:${shows}`) ?? []).filter((x) => x.kind === 'capitulo').map((x) => ({ n: x, sub: `${subtree(x.id, data.kids).filter((k) => k.kind === 'carta').length} cartas` }))
  const where = shows === 'saba' || shows === 'esba' ? 'Roda do Ano' : shows === 'propriedade' ? 'Propriedades e práticas' : shows === 'taro' ? 'Tarô' : 'Baralho Cigano'
  return (
    <section aria-label={`De ${where}`}>
      <Heading title={where} count={list.length} />
      <ul className="sp-list is-2">
        {list.map((x) => (
          <NodeRow key={x.n.id} n={x.n} data={data} onOpen={onOpen} sub={x.sub} />
        ))}
      </ul>
    </section>
  )
}

/* ---------- Busca, favoritos, dúvidas, fontes, histórico ---------- */

function Results({ q, book, data, onOpen }: { q: string; book: SpiritBook; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const found = data.nodes.filter((n) => n.book === book && n.kind !== 'livro' && n.kind !== 'modelo' && matchesQuery(`${nodeText(n)} ${n.propertyIds.map((p) => data.byId.get(p)?.title ?? '').join(' ')} ${data.byId.get(n.typeId ?? '')?.title ?? ''}`, q))
  const inTitle = found.filter((n) => matchesQuery(n.title, q))
  const inText = found.filter((n) => !inTitle.includes(n))
  return (
    <section aria-label="Resultados da busca">
      <h1 className="sb-h1">Busca</h1>
      {[{ t: 'No título', xs: inTitle }, { t: 'No conteúdo', xs: inText }].map(
        (g) =>
          g.xs.length > 0 && (
            <div key={g.t}>
              <Heading title={g.t} count={g.xs.length} />
              <ul className="sp-list">
                {g.xs.slice(0, 80).map((n) => (
                  <NodeRow key={n.id} n={n} data={data} onOpen={onOpen} sub={[[KIND_LABEL[n.kind], ...pathOf(n, data.byId).map((x) => x.title)].join(' › '), g.xs === inText ? snippet(nodeText(n), q) : null].filter(Boolean).join(' — ')} />
                ))}
              </ul>
            </div>
          ),
      )}
      {!found.length && <p className="text-muted">Nada com “{q}” neste livro.</p>}
    </section>
  )
}

function Favorites({ book, data, actions, onOpen }: { book: SpiritBook; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const list = data.nodes.filter((n) => n.book === book && n.favorite)
  return (
    <section aria-label="Favoritos">
      <h1 className="sb-h1">Favoritos</h1>
      <ul className="sp-list">
        {list.map((n) => (
          <NodeRow key={n.id} n={n} data={data} onOpen={onOpen} sub={[KIND_LABEL[n.kind], ...pathOf(n, data.byId).map((x) => x.title)].join(' › ')} end={<FavHeart on label={n.title} onChange={() => actions.patch(n, { favorite: false })} />} />
        ))}
      </ul>
      {!list.length && <p className="text-muted">Toque no coração de um capítulo, página ou ficha e ele aparece aqui.</p>}
    </section>
  )
}

function Notebook({ kind, book, data, actions, onOpen }: { kind: 'duvida' | 'fonte'; book: SpiritBook; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const [text, setText] = useState('')
  const [st, setSt] = useState('')
  const links = useCollection('entity_links').data ?? []
  const all = data.of(kind, book)
  const list = all.filter((n) => !st || (kind === 'duvida' ? (n.status ?? 'pendente') === st : (n.meta.type ?? 'livro') === st))
  const near = (n: SpiritNode) => [...new Set(links.filter((l) => !l.deletedAt && l.fromType === 'espirito' && l.toType === 'espirito' && (l.fromId === n.id || l.toId === n.id)).map((l) => data.byId.get(l.fromId === n.id ? l.toId : l.fromId)?.title))].filter(Boolean).join(', ')
  const add = () => {
    if (!text.trim()) return
    actions.add({ book, kind, title: text.trim(), status: kind === 'duvida' ? 'pendente' : null })
    setText('')
  }
  const title = kind === 'duvida' ? 'Caderno de dúvidas' : 'Fontes e bibliografia'
  return (
    <section aria-label={title}>
      <h1 className="sb-h1">{title}</h1>
      <div className="sp-ask">
        <input className="input" aria-label={kind === 'duvida' ? 'Nova pergunta' : 'Nova fonte'} placeholder={kind === 'duvida' ? 'Escreva a pergunta e Enter' : 'Nome do livro, autor, artigo, vídeo ou site e Enter'} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <Button type="button" onClick={add}>
          <Plus aria-hidden /> {kind === 'duvida' ? 'Pergunta' : 'Fonte'}
        </Button>
      </div>
      {all.length > 0 && (
        <select className="select-sm my-3" aria-label="Filtrar" value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">Tudo ({all.length})</option>
          {kind === 'duvida'
            ? Object.entries(DOUBT_STATUS).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))
            : [['livro', 'Livros'], ['artigo', 'Artigos'], ['pdf', 'PDFs'], ['video', 'Vídeos'], ['site', 'Sites'], ['pessoa', 'Pessoas'], ['outra', 'Outras']].map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
        </select>
      )}
      <ul className="sp-list">
        {list.map((n) => (
          <NodeRow key={n.id} n={n} data={data} onOpen={onOpen} sub={[kind === 'duvida' ? DOUBT_STATUS[n.status ?? 'pendente']?.label : n.meta.author, near(n) && `sobre ${near(n)}`].filter(Boolean).join(' · ') || 'sem ligação ainda'} />
        ))}
      </ul>
      {!all.length && <p className="text-muted">{kind === 'duvida' ? 'As perguntas que você anotar numa página também aparecem aqui.' : 'As fontes que você anotar numa página também aparecem aqui.'}</p>}
    </section>
  )
}

function Changes({ book, data, onOpen }: { book: SpiritBook; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const versions = useCollection('spirit_versions').data ?? []
  const [max, setMax] = useState(60)
  const nodes = data.nodes.filter((n) => n.book === book && n.kind !== 'livro' && n.kind !== 'modelo')
  const first = Math.min(...nodes.map((n) => Date.parse(n.createdAt)))
  const items = [
    ...nodes.filter((n) => n.updatedAt > n.createdAt).map((n) => ({ at: n.updatedAt, n, what: 'Última mudança' })),
    ...versions.filter((v) => !v.deletedAt && data.byId.get(v.nodeId)?.book === book).map((v) => ({ at: v.createdAt, n: data.byId.get(v.nodeId)!, what: 'Mudança, com a versão de antes guardada' })),
    // o que nasceu junto com o livro não conta como criação dela
    ...nodes.filter((n) => Date.parse(n.createdAt) - first > 60_000).map((n) => ({ at: n.createdAt, n, what: 'Criada' })),
    ...data.records.filter((r) => r.kind === 'realizacao' && r.done && data.byId.get(r.nodeId ?? '')?.book === book).map((r) => ({ at: r.createdAt, n: data.byId.get(r.nodeId!)!, what: `Realização registrada${r.date ? `, de ${r.date.split('-').reverse().join('/')}` : ''}` })),
  ].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <section aria-label="Histórico de alterações">
      <h1 className="sb-h1">Histórico de alterações</h1>
      <ul className="sp-list">
        {items.slice(0, max).map((x, i) => (
          <NodeRow key={i} n={x.n} data={data} onOpen={onOpen} sub={`${x.what} · ${new Date(x.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`} />
        ))}
      </ul>
      {items.length > max && (
        <Button variant="secondary" size="sm" onClick={() => setMax(max + 100)}>
          Ver mais
        </Button>
      )}
      {!items.length && <p className="text-muted">As mudanças que você fizer neste livro aparecem aqui. Para recuperar uma versão, abra a página e toque no relógio.</p>}
    </section>
  )
}

/* ---------- Configurações ---------- */

const PAPERS = [{ hex: '#f7f2e6', name: 'Pergaminho' }, { hex: '#fbf1ec', name: 'Rosado' }, { hex: '#f3eee9', name: 'Linho' }, { hex: '#eef1ea', name: 'Sálvia' }, { hex: '#fbfaf7', name: 'Claro' }]

function BookSettings({ info, cover, data, actions }: { info: BookInfo; cover: SpiritNode; data: SpiritData; actions: SpiritActions }) {
  const look = lookOf(cover)
  const set = (p: Partial<Look>) => actions.patch(cover, { look: { ...cover.look, ...p } })
  const [model, setModel] = useState<string | null>(null)
  const models = data.of('modelo', info.book)
  const m = model ? data.byId.get(model) : undefined
  return (
    <section aria-label="Configurações" className="sb-config">
      <h1 className="sb-h1">Configurações</h1>
      <div className="sb-config-grid">
        <div className="sb-config-cover">
          <BookCover info={info} node={cover} size="g" />
          <PhotoField label="Imagem da capa" value={cover.image ? [cover.image] : []} onChange={(v) => actions.patch(cover, { image: v.at(-1) ?? null })} folder={PHOTOS} max={2} />
          {cover.image && <CropButton src={cover.image} folder={PHOTOS} onDone={(image) => actions.patch(cover, { image })} />}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <TextField label="Nome do livro" defaultValue={cover.title} maxLength={300} onBlur={(e) => e.target.value.trim() && e.target.value !== cover.title && actions.patch(cover, { title: e.target.value.trim() })} />
          <TextField label="Subtítulo" defaultValue={cover.subtitle ?? ''} maxLength={400} onBlur={(e) => e.target.value !== (cover.subtitle ?? '') && actions.patch(cover, { subtitle: e.target.value.trim() || null })} />
          <TextArea label="Descrição" defaultValue={cover.summary ?? ''} maxLength={8000} onBlur={(e) => e.target.value !== (cover.summary ?? '') && actions.patch(cover, { summary: e.target.value.trim() || null })} />
          <TextArea label="Dedicatória ou frase de abertura" rows={2} defaultValue={look.motto ?? ''} maxLength={2000} onBlur={(e) => e.target.value !== (look.motto ?? '') && set({ motto: e.target.value.trim() })} />
          <TextField label="Símbolo (um emoji)" defaultValue={cover.icon && !/^[a-z-]+$/.test(cover.icon) ? cover.icon : ''} maxLength={20} hint="Em branco, fica o símbolo do livro." onBlur={(e) => actions.patch(cover, { icon: e.target.value.trim() || info.icon })} />
          <div className="field">
            <span className="field-label">Estilo da capa</span>
            <Segmented label="Estilo da capa" value={look.style ?? 'moldura'} onChange={(style) => set({ style })} options={[{ value: 'moldura', label: 'Moldura' }, { value: 'couro', label: 'Couro' }, { value: 'imagem', label: 'Imagem' }, { value: 'liso', label: 'Liso' }]} />
          </div>
          <div className="field">
            <span className="field-label">Cor da capa</span>
            <ColorField label="Cor da capa" value={look.c1 ?? info.c1} onChange={(c) => set({ c1: c ?? info.c1 })} />
          </div>
          <div className="field">
            <span className="field-label">Cor do fundo da capa</span>
            <ColorField label="Cor do fundo da capa" value={look.c2 ?? info.c2} onChange={(c) => set({ c2: c ?? info.c2 })} />
          </div>
          <div className="field">
            <span className="field-label">Papel</span>
            <ColorField label="Papel" value={look.paper ?? info.paper} colors={PAPERS} onChange={(c) => set({ paper: c ?? info.paper })} />
          </div>
          <div className="field">
            <span className="field-label">Tamanho da letra</span>
            <Segmented label="Tamanho da letra" value={look.size ?? 'm'} onChange={(size) => set({ size })} options={[{ value: 'p', label: 'Menor' }, { value: 'm', label: 'Normal' }, { value: 'g', label: 'Maior' }]} />
          </div>
        </div>
      </div>
      <Heading title="Modelos de ficha" count={models.length}>
        <Button size="sm" onClick={() => setModel(actions.add({ book: info.book, kind: 'modelo', title: 'Novo modelo' }))}>
          <Plus aria-hidden /> Modelo
        </Button>
      </Heading>
      <p className="m-0 text-sm text-muted">Mudar um modelo vale para as fichas novas. As fichas já escritas não mudam sozinhas.</p>
      <ul className="sp-list is-2">
        {models.map((x) => (
          <li key={x.id} className="sp-row">
            <button type="button" className="sp-row-open" onClick={() => setModel(x.id)}>
              <span className="sp-row-media">
                <BookOpen aria-hidden className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <b>{x.title}</b>
                <small>{x.fields.length} campos</small>
              </span>
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir o modelo ${x.title}`} onClick={() => actions.remove(x)}>
              <X aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={!!m} onOpenChange={(o) => !o && setModel(null)} title={m?.title ?? ''} eyebrow="Modelo de ficha" accent={SPIRIT_COLOR} side wide>
        {m && (
          <div className="flex flex-col gap-4">
            <TextField key={m.id} label="Nome do modelo" defaultValue={m.title} maxLength={300} onBlur={(e) => e.target.value.trim() && actions.patch(m, { title: e.target.value.trim() })} />
            <FieldsSetup fields={m.fields} onChange={(fields) => actions.patch(m, { fields })} />
            <Button className="self-end" onClick={() => setModel(null)}>
              Pronto
            </Button>
          </div>
        )}
      </Dialog>
    </section>
  )
}
