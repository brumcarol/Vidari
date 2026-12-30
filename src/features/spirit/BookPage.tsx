import { Fragment, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowLeft, BookOpen, ChevronDown, ChevronRight, Heart, Menu, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Pencil, Plus, Search, Settings, X } from 'lucide-react'
import { Link, useNavigate } from '@tanstack/react-router'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import { Button, ColorField, Dialog, Segmented, TextArea, TextField } from '@/design-system/components'
import { isGalleryIcon } from '@/data/iconGallery'
import type { SpiritBook, SpiritNode, SpiritRecord } from '@/domain/entities'
import { bookInfo, DECK_BOOKS, DECK_GRIMOIRES, type BookInfo, type DeckBookInfo } from '@/domain/spirit-catalog'
import { AREA_NAME, inDeckBook, isDeckGroup, KIND_LABEL, nodeRoute, nodeText, pathOf, snippet, SPIRIT_COLOR, SPIRIT_ROOT, subtree } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { matchesQuery } from '@/lib/search'
import { CropButton } from '../common/CropButton'
import { PhotoField } from '../explore/PhotoField'
import { usePreference } from '../prefs/usePreference'

import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { BookCover, bookVars, lookOf, type Look } from './BookCover'
import { colorOf, iconOf, Inside, LeafCards, LeafList, SheetHead, TREE } from './BookSheet'
import { Meanings } from './CardSheet'
import { SheetProps } from './SheetProps'
import { PageLinks } from './PageLinks'
import { FieldsSetup, NodeDialog, NodeView, SheetText } from './NodeView'
import { newReading, ReadingLeaves, ReadingSheet, readingsOf } from './ReadingSheet'
import { CapLinksFor } from './CapLinksFor'
import { AutoText, FavHeart, Glyph, Heading, Loading, NodeRow, PHOTOS } from './ui'


export const WitchGrimoire = () => <BookPage book="bruxaria-grimorio" />
export const WitchShadows = () => <BookPage book="bruxaria-sombras" />
export const PombagiraGrimoire = () => <BookPage book="pombagira-grimorio" />
export const PombagiraShadows = () => <BookPage book="pombagira-sombras" />

export const TarotShadows = () => <BookPage book="taro" />
export const GypsyShadows = () => <BookPage book="cigano" />
export const TarotGrimoire = () => <BookPage book="taro" grimoire />
export const GypsyGrimoire = () => <BookPage book="cigano" grimoire />

type AnyBook = BookInfo | DeckBookInfo
/** Os livros dos baralhos usam a mesma página (29/12): no das Sombras só o que é dele; no Grimório, as cartas e as tiragens de sempre. */
function useBook(book: SpiritBook, grimoire: boolean) {
  const all = useSpirit()
  const cards = book === 'taro' || book === 'cigano'
  const data = useMemo(() => {
    if (!cards) return all
    const mine = (n: SpiritNode) => inDeckBook(n) !== grimoire
    // os tipos de tiragem ficam soltos no baralho: no Grimório, entram no capítulo deles
    const home = grimoire ? all.byKey.get(`${book}:grimorio:metodos`) : undefined
    const place = (n: SpiritNode) => (home && n.book === book && n.kind === 'metodo' && !n.parentId ? { ...n, parentId: home.id } : n)
    const nodes = all.nodes.filter((n) => n.book !== book || mine(n)).map(place)
    const root = (all.kids.get(`raiz:${book}`) ?? []).filter(mine)
    const kids = new Map(all.kids).set(`raiz:${book}`, home ? root.filter((n) => n.kind !== 'metodo') : root)
    if (home) kids.set(home.id, [...root.filter((n) => n.kind === 'metodo').map(place), ...(all.kids.get(home.id) ?? [])])
    const of: SpiritData['of'] = (...a) => all.of(...a).filter((n) => n.book !== book || mine(n)).map(place)
    return { ...all, of, nodes, kids, byId: new Map([...all.byId, ...nodes.map((n) => [n.id, n] as const)]) }
  }, [all, book, cards, grimoire])
  const base = useSpiritActions(data)
  const actions: SpiritActions = cards ? { ...base, addInside: (p, b, k, t, more = {}) => base.addInside(p, b, k, t, { ...more, meta: { ...more.meta, [grimoire ? 'grimorio' : 'sombras']: true } }) } : base
  return { data, actions }
}

type Section = 'favoritos' | 'configuracoes'
const SECTIONS: { id: Section; label: string; icon: typeof Heart }[] = [
  { id: 'favoritos', label: 'Favoritos', icon: Heart },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
]

function BookPage({ book, grimoire = false }: { book: SpiritBook; /** o Grimório do baralho, e não o Livro das Sombras */ grimoire?: boolean }) {
  const cards = book === 'taro' || book === 'cigano' ? book : null
  // só o Livro das Sombras do baralho tem as tiragens dela
  const deck = grimoire ? null : cards
  const info: AnyBook = cards ? (grimoire ? DECK_GRIMOIRES : DECK_BOOKS)[cards] : bookInfo(book)!
  const { data, actions } = useBook(book, grimoire)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  // o menu do livro encolhe para a página tomar a tela (29/12); fica lembrado
  const small = usePreference<{ mini: boolean }>('livros-menu', { mini: false })
  const finder = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const cover = data.of('livro', book)[0]
  const area = AREA_NAME[info.area]!
  const home = `${SPIRIT_ROOT}/${cards === 'cigano' ? 'baralho-cigano' : info.area}`
  const reading = deck && search.r ? data.records.find((r) => r.id === search.r && r.kind === 'tiragem') : undefined
  const openReading = (id: string) => (setMenu(false), setQ(''), go({ r: id }), window.scrollTo({ top: 0 }))
  const addReading = () => deck && openReading(actions.addRecord(newReading(deck)))
  const look = lookOf(cover)
  // o que é do outro livro do baralho continua achado pelos links, mas não abre dentro deste
  const cur = search.p ? data.nodes.find((n) => n.id === search.p) : undefined
  const open = (n: SpiritNode) => {
    setMenu(false)
    setQ('')
    if (n.kind === 'livro' && n.book === book) return go({})
    if (n.book === book && (!cards || inDeckBook(n) !== grimoire)) return (go({ p: n.id }), window.scrollTo({ top: 0 }))
    void navigate(nodeRoute(n) as never)
  }
  const section = (v?: string) => (setMenu(false), setQ(''), go(v ? { v } : {}))
  if (data.loading || !cover) return <Loading data={data} />
  return (
    <div className={cn('sb', `sz-${look.size ?? 'm'}`, small.value.mini && 'is-mini')} style={bookVars(info, look)}>
      <button type="button" className="sb-open" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <Menu aria-hidden /> Índice do livro
      </button>
      {menu && <button type="button" className="sb-veil" aria-label="Fechar o índice" onClick={() => setMenu(false)} />}
      <aside className={cn('sb-side', menu && 'is-open')} aria-label={`Menu de ${cover.title}`}>
        <nav className="sb-mini" aria-label={`Menu encolhido de ${cover.title}`}>
          <MiniBtn label="Abrir o menu do livro" onClick={() => small.save({ mini: false })}><PanelLeftOpen aria-hidden /></MiniBtn>
          <Link to={home as never} aria-label={`Voltar para ${area}`} title={`Voltar para ${area}`}>
            <ArrowLeft aria-hidden />
          </Link>
          <button type="button" className="is-cover" aria-label={`Abrir a capa de ${cover.title}`} title="Capa e sumário" onClick={() => section()}>
            <BookCover info={info} node={cover} size="p" />
          </button>
          <MiniBtn label="Buscar neste livro" onClick={() => (small.save({ mini: false }), window.setTimeout(() => finder.current?.focus(), 60))}><Search aria-hidden /></MiniBtn>
          {SECTIONS.map((s) => (
            <MiniBtn key={s.id} label={s.label} on={search.v === s.id && !cur} onClick={() => section(s.id)}><s.icon aria-hidden /></MiniBtn>
          ))}
          <hr />
          {(data.kids.get(`raiz:${book}`) ?? []).filter((n) => TREE.has(n.kind)).map((n) => (
            <MiniBtn key={n.id} label={n.title} on={cur?.id === n.id || (!!cur && pathOf(cur, data.byId).some((x) => x.id === n.id))} onClick={() => open(n)}><Glyph name={iconOf(n)} /></MiniBtn>
          ))}
        </nav>
        <div className="sb-side-top">
          <Link to={home as never} className="sb-back">
            <ArrowLeft aria-hidden /> {area}
          </Link>
          <button type="button" className="sb-shrink" aria-label="Encolher o menu do livro" title="Encolher o menu" onClick={() => small.save({ mini: true })}>
            <PanelLeftClose aria-hidden />
          </button>
        </div>
        <button type="button" className="sb-brand" onClick={() => section()} aria-label={`Abrir a capa de ${cover.title}`}>
          <BookCover info={info} node={cover} size="p" />
          <span>
            <b>{cover.title}</b>
            <small>{cover.subtitle || 'Capa e sumário'}</small>
          </span>
        </button>
        <label className="sb-search">
          <Search aria-hidden />
          <input ref={finder} type="search" aria-label={`Buscar em ${cover.title}`} placeholder="Buscar neste livro" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setMenu(false)} />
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
        {deck && (
          <Button size="sm" className="sb-newread" onClick={addReading}>
            <Plus aria-hidden /> Tiragem
          </Button>
        )}
        <Tree book={book} data={data} actions={actions} current={cur?.id} onOpen={open} />
      </aside>
      <div className="sb-page">
        {q.trim() ? (
          <Results q={q} book={book} data={data} onOpen={open}>
            {deck && readingsOf(data, deck, q).length > 0 && <ReadingLeaves label="Tiragens" recs={readingsOf(data, deck, q)} data={data} onOpen={openReading} />}
          </Results>
        ) : deck && reading ? (
          <CapLinksFor data={data} book={book} onOpen={open}>
            <nav className="sb-crumbs" aria-label="Onde você está no livro">
              <button type="button" onClick={() => section()}>
                Sumário
              </button>
              <span>
                <ChevronRight aria-hidden />
                <button type="button" onClick={() => { const t = data.byKey.get(`${book}:sombras:tiragens`); return t ? open(t) : section() }}>
                  Tiragens
                </button>
              </span>
            </nav>
            <ReadingSheet key={reading.id} r={reading} deck={deck} data={data} actions={actions} onOpen={open} onGone={() => section()} onTurn={openReading} />
          </CapLinksFor>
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
            {cur.kind === 'capitulo' ? <CapLinksFor data={data} book={book} id={cur.id} onOpen={open}><Chapter key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => section()} readings={deck && cur.meta.tiragens === true ? <ReadingLeaves label="Tiragens" recs={readingsOf(data, deck)} data={data} onOpen={openReading} onNew={addReading} /> : cards && cur.meta.significados === true ? <Meanings deck={cards} /> : null} /></CapLinksFor> : <NodeView sheet key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => (cur.parentId && data.byId.has(cur.parentId) ? go({ p: cur.parentId }) : section())} recordId={search.r} onRecord={(r) => go({ p: cur.id, ...(r ? { r } : {}) }, true)} />}
            <Turn n={cur} book={book} data={data} onOpen={open} />
          </>
        ) : search.p ? (
          <p className="item-empty">Esta página não está mais no livro. Se foi excluída há menos de 30 dias, ela está na Lixeira.</p>
        ) : search.v === 'favoritos' ? (
          <Favorites book={book} data={data} actions={actions} onOpen={open} />
        ) : search.v === 'configuracoes' ? (
          <BookSettings info={info} cover={cover} data={data} actions={actions} />
        ) : (
          <Opening info={info} cover={cover} data={data} actions={actions} onOpen={open} onSettings={() => section('configuracoes')} readings={deck ? readingsOf(data, deck) : undefined} onReading={openReading} />
        )}
      </div>
    </div>
  )
}

const MiniBtn = ({ label, on, onClick, children }: { label: string; on?: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} title={label} className={cn(on && 'is-on')} onClick={onClick}>
    {children}
  </button>
)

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
    const id = actions.addInside(parent, book, kind, { capitulo: parent ? 'Nova divisória' : 'Novo capítulo', pagina: 'Nova folha', ficha: 'Nova ficha', pratica: 'Nova prática' }[kind])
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
              <Glyph name={iconOf(n)} /> <span>{n.title}</span>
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
            Nova folha aqui
          </button>
          <button type="button" onClick={act(() => ((keep.current = true), onNew('capitulo')))}>
            Nova divisória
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

function Opening({ info, cover, data, actions, onOpen, onSettings, readings, onReading }: { /** nos baralhos, as tiragens entram no sumário */ readings?: SpiritRecord[]; onReading: (id: string) => void; info: AnyBook; cover: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; onSettings: () => void }) {
  const [edit, setEdit] = useState<string | null>(null)
  const inTree = (id: string) => (data.kids.get(id) ?? []).filter((n) => TREE.has(n.kind))
  const chapters = inTree(`raiz:${info.book}`)
  const motto = lookOf(cover).motto
  const pen = (n: SpiritNode) => (
    <button type="button" className="sb-toc-ed" aria-label={`Editar ${n.title}`} title="Editar" onClick={() => setEdit(n.id)}>
      <Pencil aria-hidden />
    </button>
  )
  return (
    <div className="sb-sheet">
      <section className="sb-opening" aria-label="Capa">
        <BookCover info={info} node={cover} size="g">
          <span className="sb-cover-crop">
            <CropButton icon src={cover.image} folder={PHOTOS} onDone={(image) => actions.patch(cover, { image })} />
          </span>
        </BookCover>
        <h1>{cover.title}</h1>
        {cover.subtitle && <p className="sp-sub">{cover.subtitle}</p>}
        {cover.summary && <p className="sb-desc">{cover.summary}</p>}
        {motto && <blockquote className="sb-motto">{motto}</blockquote>}
        <Button variant="secondary" size="sm" onClick={onSettings}>
          <Pencil aria-hidden /> Personalizar a capa
        </Button>
      </section>
      <section aria-label="Sumário" className="sb-sum">
        <Heading title="Sumário" count={`${chapters.length} ${chapters.length === 1 ? 'capítulo' : 'capítulos'}`}>
          <Button size="sm" onClick={() => onOpen({ ...cover, id: actions.addInside(null, info.book, 'capitulo', 'Novo capítulo'), kind: 'capitulo' })}>
            <Plus aria-hidden /> Capítulo
          </Button>
        </Heading>
        <ol className="sb-toc">
          {chapters.map((c) => {
            const topics = inTree(c.id)
            const recs = c.meta.tiragens === true ? (readings ?? []) : []
            const total = topics.length + recs.length
            return (
              <li key={c.id}>
                <div className="sb-toc-ch">
                  <button type="button" className="sb-toc-go" onClick={() => onOpen(c)}>
                    <Glyph name={iconOf(c)} />
                    <b>{c.title}</b>
                    <i aria-hidden />
                    <small>
                      {recs.length ? `${total} ${total === 1 ? 'tiragem' : 'tiragens'}` : `${total} ${total === 1 ? 'tópico' : 'tópicos'}`}
                    </small>
                  </button>
                  {pen(c)}
                </div>
                {recs.length > 0 && (
                  <ul aria-label="Últimas tiragens">
                    {recs.slice(0, 12).map((r) => (
                      <li key={r.id}>
                        <div className="sb-toc-ch">
                          <button type="button" className="sb-toc-go" onClick={() => onReading(r.id)}>
                            <Glyph name="🔮" />
                            <span>{r.title || 'Tiragem'}</span>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {topics.length > 0 && (
                  <ul aria-label={`Tópicos de ${c.title}`}>
                    {topics.map((t) => {
                      const more = inTree(t.id)
                      return (
                        <li key={t.id}>
                          <div className="sb-toc-ch">
                            <button type="button" className="sb-toc-go" onClick={() => onOpen(t)}>
                              <Glyph name={iconOf(t)} />
                              <span>{t.title}</span>
                            </button>
                            {pen(t)}
                          </div>
                          {more.length > 0 && (
                            <p>
                              {more.map((m, i) => (
                                <Fragment key={m.id}>
                                  {i > 0 && ' · '}
                                  <button type="button" onClick={() => onOpen(m)}>
                                    {m.title}
                                  </button>
                                </Fragment>
                              ))}
                            </p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            )
          })}
        </ol>
      </section>
      <NodeDialog key={edit ?? ''} n={edit ? (data.byId.get(edit) ?? null) : null} data={data} actions={actions} onClose={() => setEdit(null)} />
    </div>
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

/** Um capítulo ou divisória: a mesma folha das outras, com as divisórias e as folhas de dentro embaixo do texto. */
function Chapter({ n, data, actions, onOpen, onGone, readings }: { /** as tiragens, no capítulo delas */ readings?: ReactNode; n: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; onGone: () => void }) {
  const [editing, setEditing] = useState(false)
  const kids = (data.kids.get(n.id) ?? []).filter((x) => TREE.has(x.kind))
  return (
    <article aria-label={n.title} className="sb-sheet" style={{ '--c': colorOf(n) } as CSSProperties}>
      <SheetHead n={n} actions={actions} onEdit={() => setEditing(true)} onGone={onGone} onOpen={onOpen}>
        {n.summary && <AutoText key={n.id} className="sh-lead" label="Abertura" value={n.summary} max={8000} onSave={(v) => actions.patch(n, { summary: v || null })} />}
        <SheetProps n={n} data={data} actions={actions} />
      </SheetHead>
      <div className="sh-body">
        <Inside n={n} data={data} actions={actions} onOpen={onOpen} always={n.meta.shows !== 'taro' && n.meta.shows !== 'cigano'}>
          <SheetText key={n.id} n={n} data={data} actions={actions} onOpen={onOpen} />
          {readings}
          <Mirror n={n} data={data} onOpen={onOpen} />
          {n.meta.byProperty === true && <ByProperty n={n} kids={kids} props={data.of('propriedade')} data={data} onOpen={onOpen} onAdd={(p) => onOpen({ ...n, id: actions.addInside(n, n.book, 'pratica', `Nova prática de ${p.title}`, { propertyIds: [p.id] }), kind: 'pratica' })} />}
        </Inside>
        {(n.book.endsWith('-sombras') || n.book.endsWith('-grimorio')) && <PageLinks me={{ type: 'espirito', id: n.id }} want="momento" />}
      </div>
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

/** Tarô e Baralho Cigano dentro do livro: as cartas originais, que têm a página delas. Sabás, Esbás e propriedades têm folha própria (29/12). */
function Mirror({ n, data, onOpen }: { n: SpiritNode; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const shows = n.meta.shows
  if (shows !== 'taro' && shows !== 'cigano') return null
  const list = (data.kids.get(`raiz:${shows}`) ?? []).filter(isDeckGroup).map((x) => ({ n: x, sub: `${subtree(x.id, data.kids).filter((k) => k.kind === 'carta').length} cartas` }))
  const where = shows === 'taro' ? 'Tarô' : 'Baralho Cigano'
  return (
    <section aria-label={`De ${where}`}>
      <Heading title={where} count={list.length} />
      <LeafCards label={where} items={list} onOpen={onOpen} />
    </section>
  )
}

/* ---------- Busca e favoritos ---------- */

function Results({ q, book, data, onOpen, children }: { children?: ReactNode; q: string; book: SpiritBook; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const found = data.nodes.filter((n) => n.book === book && n.kind !== 'livro' && n.kind !== 'modelo' && matchesQuery(`${nodeText(n)} ${n.propertyIds.map((p) => data.byId.get(p)?.title ?? '').join(' ')} ${data.byId.get(n.typeId ?? '')?.title ?? ''}`, q))
  const inTitle = found.filter((n) => matchesQuery(n.title, q))
  const inText = found.filter((n) => !inTitle.includes(n))
  return (
    <section aria-label="Resultados da busca" className="sb-sheet is-pad">
      <h1 className="sb-h1">Busca</h1>
      {[{ t: 'No título', xs: inTitle }, { t: 'No conteúdo', xs: inText }].map(
        (g) =>
          g.xs.length > 0 && (
            <div key={g.t}>
              <Heading title={g.t} count={g.xs.length} />
              <LeafList label={g.t} onOpen={onOpen} items={g.xs.slice(0, 80).map((n) => ({ n, sub: [[KIND_LABEL[n.kind], ...pathOf(n, data.byId).map((x) => x.title)].join(' › '), g.xs === inText ? snippet(nodeText(n), q) : null].filter(Boolean).join(' — ') }))} />
            </div>
          ),
      )}
      {children}
      {!found.length && !children && <p className="text-muted">Nada com “{q}” neste livro.</p>}
    </section>
  )
}

function Favorites({ book, data, actions, onOpen }: { book: SpiritBook; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const list = data.nodes.filter((n) => n.book === book && n.favorite)
  return (
    <section aria-label="Favoritos" className="sb-sheet is-pad">
      <h1 className="sb-h1">Favoritos</h1>
      <LeafList label="Favoritos" onOpen={onOpen} items={list.map((n) => ({ n, sub: [KIND_LABEL[n.kind], ...pathOf(n, data.byId).map((x) => x.title)].join(' › ') }))} end={(n) => <FavHeart on label={n.title} onChange={() => actions.patch(n, { favorite: false })} />} />
      {!list.length && <p className="text-muted">Toque no coração de um capítulo ou de uma folha e ele aparece aqui.</p>}
    </section>
  )
}

/* ---------- Configurações ---------- */

const PAPERS = [{ hex: '#ffffff', name: 'Branco' }, { hex: '#f7f2e6', name: 'Pergaminho' }, { hex: '#fbf1ec', name: 'Rosado' }, { hex: '#f3eee9', name: 'Linho' }, { hex: '#eef1ea', name: 'Sálvia' }, { hex: '#fbfaf7', name: 'Claro' }]

function BookSettings({ info, cover, data, actions }: { info: AnyBook; cover: SpiritNode; data: SpiritData; actions: SpiritActions }) {
  const look = lookOf(cover)
  const set = (p: Partial<Look>) => actions.patch(cover, { look: { ...cover.look, ...p } })
  const [model, setModel] = useState<string | null>(null)
  const models = data.of('modelo', info.book)
  const m = model ? data.byId.get(model) : undefined
  return (
    <section aria-label="Configurações" className="sb-config sb-sheet is-pad">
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
          <TextField label="Símbolo (um emoji)" defaultValue={cover.icon && !/^[a-z-]+$/.test(cover.icon) && !isGalleryIcon(cover.icon) ? cover.icon : ''} maxLength={20} hint="Em branco, fica o símbolo do livro." onBlur={(e) => actions.patch(cover, { icon: e.target.value.trim() || info.icon })} />
          <div className="field">
            <span className="field-label">Estilo da capa</span>
            <Segmented label="Estilo da capa" value={look.style ?? 'moldura'} onChange={(style) => set({ style })} options={[{ value: 'moldura', label: 'Moldura' }, { value: 'couro', label: 'Couro' }, { value: 'imagem', label: 'Imagem' }, { value: 'liso', label: 'Liso' }]} />
          </div>
          <div className="field">
            <span className="field-label">Cor da capa</span>
            <ColorField label="Cor da capa" value={look.c1 ?? info.c1} onChange={(c) => set({ c1: c ?? info.c1 })} />
          </div>
          <div className="field">
            <span className="field-label">Cor de baixo do menu</span>
            <ColorField label="Cor de baixo do menu" value={look.c2 ?? info.c2} onChange={(c) => set({ c2: c ?? info.c2 })} />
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
