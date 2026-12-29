import { useEffect, useState, type CSSProperties } from 'react'
import { Navigate, useNavigate, useRouterState } from '@tanstack/react-router'
import { ArrowLeft, ChevronRight, Layers, Pencil, Plus, Table2 } from 'lucide-react'
import { DeckStudies, StudyState } from './StudyBoard'
import { CardSheet, Meanings, numberOf, Spreads, SpreadSheet, type Deck } from './CardSheet'
import { bookVars } from './BookCover'
import { CardImg } from './CardImg'
import { BinderPager } from './Binder'
import { NotionTable, type NCol } from '../common/NotionTable'
import { usePreference } from '../prefs/usePreference'
import { cardArt, fieldOf, SUIT_LOOK } from '@/domain/cards'
import { Icon } from '@/design-system/icons/Icon'
import { PAGES, pageByKey } from '@/config/navigation'
import { DECK_BOOKS } from '@/domain/spirit-catalog'
import { SubpageHub } from '../common/SubpageHub'
import { Button } from '@/design-system/components'
import type { SpiritNode } from '@/domain/entities'
import { inDeckBook, nodeRoute, nodeText, STUDY_STATE } from '@/domain/spirit'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { NodeDialog, NodeView, RecordList } from './NodeView'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { Heading, Loading, WRAP } from './ui'

const ROOT: Record<Deck, string> = { taro: 'taro', cigano: 'baralho-cigano' }
export const TarotPage = () => <CardsPage deck="taro" />
export const GypsyPage = () => <CardsPage deck="cigano" />

/** Tarô e Baralho Cigano: a página do baralho traz os blocos e cada parte é uma subpágina (29/12). */
function CardsPage({ deck }: { deck: Deck }) {
  const root = pageByKey(ROOT[deck])!
  const parts = PAGES.filter((p) => p.parent === root.key)
  const idOf = (key: string) => key.slice(root.key.length + 1)
  const path = useRouterState({ select: (s) => s.location.pathname }).replace(/\/$/, '')
  // na saída da página o endereço já é outro: fica a última
  const [last, setLast] = useState(() => parts.find((p) => p.path === path) ?? root)
  const page = path === root.path ? root : (parts.find((p) => p.path === path) ?? last)
  if (page !== last) setLast(page)
  const part = page === root ? null : idOf(page.key)
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const cur = search.p ? data.byId.get(search.p) : undefined
  const open = (n: SpiritNode) => (n.book === deck && !inDeckBook(n) ? (go({ p: n.id }), window.scrollTo({ top: 0 })) : void navigate(nodeRoute(n) as never))
  const goPart = (id: string, s: Record<string, string> = {}) => (void navigate({ to: pageByKey(`${root.key}-${id}`)!.path, search: s } as never), window.scrollTo({ top: 0 }))
  const cards = data.cards(deck)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const [edit, setEdit] = useState(false)
  useEffect(() => void window.scrollTo({ top: 0 }), [page.key])
  // os endereços antigos (?parte=…) levam para a subpágina
  const old = search.parte && parts.find((p) => idOf(p.key) === search.parte)
  if (old) return <Navigate to={old.path as never} search={{ ...(search.p ? { p: search.p } : {}), ...(search.r ? { r: search.r } : {}) } as never} replace />
  // aberta por um link de fora, a carta sabe de qual parte ela é
  const home = part ?? (cur?.kind === 'metodo' ? 'tiragens' : cur?.kind === 'capitulo' ? (deck === 'taro' ? 'naipes' : 'grupos') : deck === 'cigano' ? 'cartas' : cur?.meta.arcano === 'menor' ? 'menores' : 'maiores')
  const homePage = pageByKey(`${root.key}-${home}`)!
  const back = () => (part ? go({}) : goPart(home))
  const turn = cur?.kind === 'metodo' ? data.of('metodo', deck) : cards
  const at = turn.findIndex((c) => c.id === cur?.id)
  if (!data.loading && cur && (search.v === 'pagina' || !['carta', 'metodo', 'capitulo'].includes(cur.kind))) {
    const info = DECK_BOOKS[deck]
    const next = (i: number) => (go({ p: turn[(i + turn.length) % turn.length]!.id, v: 'pagina' }), window.scrollTo({ top: 0 }))
    return (
      <div className="sb is-solo" style={bookVars(info, {})}>
        <div className="sb-page">
          <nav className="sb-crumbs" aria-label="Onde você está">
            <button type="button" onClick={() => void navigate({ to: root.path } as never)}>{root.label}</button>
            <ChevronRight aria-hidden />
            <button type="button" onClick={back}>{homePage.label}</button>
            <ChevronRight aria-hidden />
            <button type="button" onClick={() => go({ p: cur.id })}>{cur.title}</button>
          </nav>
          <NodeView sheet key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={back} recordId={search.r} onRecord={(r) => go({ p: cur.id, v: 'pagina', ...(r ? { r } : {}) }, true)} />
          {at >= 0 && turn.length > 1 && (
            <nav className="sb-turn" aria-label="Virar a página">
              <button type="button" onClick={() => next(at - 1)}>‹ {turn[(at - 1 + turn.length) % turn.length]!.title}</button>
              <button type="button" onClick={() => next(at + 1)}>{turn[(at + 1) % turn.length]!.title} ›</button>
            </nav>
          )}
        </div>
      </div>
    )
  }
  const sheet = { n: cur!, data, actions, tab: search.v, back: homePage.label, onBack: back, onTab: (v: string) => go({ p: cur!.id, v }, true), onFull: () => (go({ p: cur!.id, v: 'pagina' }), window.scrollTo({ top: 0 })), foot: <BinderPager i={at} total={turn.length} onGo={(i) => open(turn[i]!)} /> }
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        {data.loading ? (
          <Loading data={data} />
        ) : cur?.kind === 'carta' ? (
          <CardSheet key={cur.id} {...sheet} onMeanings={() => goPart('significados')} />
        ) : cur?.kind === 'metodo' ? (
          <SpreadSheet key={cur.id} {...sheet} onDraft={setDraft} onRecord={(r) => goPart('sombras', { r })} />
        ) : cur ? (
          <>
            <div className="bnd-top">
              <button type="button" className="chip" onClick={() => goPart(deck === 'taro' ? 'naipes' : 'grupos')}>
                <ArrowLeft aria-hidden /> {deck === 'taro' ? 'Naipes' : 'Categorias'}
              </button>
              <h2 className="m-0 font-display text-2xl font-medium">{cur.title}</h2>
              <button type="button" className="icon-btn st-pen" aria-label={`Editar ${cur.title}`} onClick={() => setEdit(true)}>
                <Pencil aria-hidden />
              </button>
            </div>
            <Gallery deck={deck} part={home} suit={cur} data={data} actions={actions} onOpen={open} />
            <NodeDialog n={edit ? cur : null} data={data} actions={actions} onClose={() => setEdit(false)} />
          </>
        ) : !part ? (
          <DeckHome deck={deck} root={root.key} data={data} onRecord={(r) => goPart('sombras', { r })} />
        ) : part === 'tiragens' ? (
          <Spreads deck={deck} data={data} actions={actions} onOpen={open} onDraft={setDraft} />
        ) : part === 'significados' ? (
          <Meanings deck={deck} />
        ) : part === 'estudos' ? (
          <DeckStudies deck={deck} data={data} actions={actions} onOpen={open} />
        ) : part === 'naipes' || part === 'grupos' ? (
          <Groups deck={deck} data={data} actions={actions} onOpen={open} />
        ) : (
          <Gallery deck={deck} part={part} data={data} actions={actions} onOpen={open} />
        )}
        <RecordDialog draft={draft} data={data} actions={actions} onClose={() => setDraft(null)} />
      </div>
    </>
  )
}

/** A página do baralho: os blocos das partes e as últimas tiragens. */
function DeckHome({ deck, root, data, onRecord }: { deck: Deck; root: string; data: SpiritData; onRecord: (id: string) => void }) {
  const cards = data.cards(deck)
  const minor = cards.filter((c) => c.meta.arcano === 'menor').length
  const recs = data.records.filter((r) => r.kind === 'tiragem' && (r.area ?? 'taro') === deck).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const groups = groupsOf(deck, data).length
  const cardsOf = (n: number) => `${n} ${n === 1 ? 'carta' : 'cartas'}`
  const info = { maiores: cardsOf(cards.length - minor), menores: cardsOf(minor), cartas: cardsOf(cards.length), naipes: `${groups} ${groups === 1 ? 'naipe' : 'naipes'}`, grupos: `${groups} ${groups === 1 ? 'grupo' : 'grupos'}`, significados: 'o que observar', tiragens: `${data.of('metodo', deck).length} jeitos de tirar`, estudos: `${cards.filter((c) => c.study === 'estudado').length} de ${cards.length} cartas`, sombras: recs.length === 1 ? '1 tiragem' : `${recs.length} tiragens` }
  return (
    <>
      <div className={deck === 'taro' ? 'hub-scenes is-few' : 'hub-scenes'}>
        <SubpageHub parent={root} info={Object.fromEntries(Object.entries(info).map(([k, v]) => [`${root}-${k}`, v]))} label={`Partes de ${pageByKey(root)!.label}`} />
      </div>
      {recs.length > 0 && (
        <section aria-label="Últimas tiragens">
          <Heading title="Últimas tiragens" count={recs.length} />
          <RecordList recs={recs.slice(0, 5)} onOpen={(r) => onRecord(r.id)} photos />
        </section>
      )}
    </>
  )
}
const groupsOf = (deck: Deck, data: SpiritData) => data.of('capitulo', deck).filter((g) => !inDeckBook(g) && (deck === 'cigano' || (g.builtinKey !== 'taro:maiores' && g.builtinKey !== 'taro:menores')))

const CardFace = ({ c, onOpen }: { c: SpiritNode; onOpen: (n: SpiritNode) => void }) => (
  <button type="button" className="tcard" onClick={() => onOpen(c)} aria-label={c.title}>
    {c.image || cardArt(c) ? <CardImg n={c} /> : <span className="card-no">{numberOf(c) || '✦'}</span>}
    <b>{c.title}</b>
    {shortOf(c) && <small>{shortOf(c)}</small>}
  </button>
)
const strs = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : [])
const shortOf = (c: SpiritNode) => strs(c.meta.palavras)[0] ?? fieldOf(c, 'significado-resumido').slice(0, 60)

function Gallery({ deck, part, suit, data, actions, onOpen }: { deck: Deck; part: string; /** só um naipe */ suit?: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const [q, setQ] = useState('')
  const pref = usePreference<{ view: string }>('cartas-visao', { view: 'cartas' })
  const mine = (c: SpiritNode) => (suit ? c.parentId === suit.id : deck === 'cigano' || (part === 'maiores' ? c.meta.arcano !== 'menor' : c.meta.arcano === 'menor'))
  const cards = data.cards(deck).filter((c) => mine(c) && (!q.trim() || matchesQuery(nodeText(c), q)))
  // cada carta no grupo dela; nos Arcanos Maiores, no caminho que ela escreveu na carta
  const way = (c: SpiritNode) => (part === 'maiores' && typeof c.meta.caminho === 'string' ? c.meta.caminho : (data.byId.get(c.parentId ?? '')?.title ?? 'Sem grupo'))
  const groups = new Map<string, SpiritNode[]>()
  for (const c of cards) groups.set(way(c), [...(groups.get(way(c)) ?? []), c])
  const add = () => {
    const home = suit ?? (deck === 'cigano' ? data.kids.get('raiz:cigano')?.find((x) => x.kind === 'capitulo' && !inDeckBook(x)) : data.nodes.find((n) => n.builtinKey === (part === 'maiores' ? 'taro:maiores' : 'taro:menores')))
    const model = data.cards(deck)[0]
    onOpen({ ...(model ?? home!), id: actions.add({ book: deck, kind: 'carta', title: 'Nova carta', parentId: home?.id ?? null, fields: (model?.fields ?? []).map((f) => ({ ...f, value: '', photos: undefined })), meta: deck === 'taro' ? { arcano: part === 'maiores' ? 'maior' : 'menor', ...(suit ? { naipe: suit.title } : {}) } : {} }) })
  }
  const columns: NCol<SpiritNode>[] = [
    { key: 'carta', label: 'Carta', fixed: true, sort: (c) => c.title, cell: (c) => <button type="button" className="st-name" onClick={() => onOpen(c)}>{c.title}</button> },
    { key: 'significado', label: 'Em pé', cell: (c) => fieldOf(c, 'significado-normal') || strs(c.meta.palavras).join(', ') || <span className="text-muted">—</span> },
    ...(deck === 'taro' ? [{ key: 'invertida', label: 'Invertida', cell: (c: SpiritNode) => fieldOf(c, 'significado-invertido') || <span className="text-muted">—</span> }] : []),
    { key: 'status', label: 'Status', group: (c) => ({ key: c.study, label: STUDY_STATE[c.study].label }), cell: (c) => <StudyState n={c} actions={actions} look="state" /> },
    { key: 'numero', label: 'Nº', sort: (c) => Number(c.meta.n ?? 0), cell: (c) => String(c.meta.n ?? '—') },
  ]
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <ViewTabs label="Jeito de ver" options={[{ id: 'cartas', label: 'Cartas', icon: Layers }, { id: 'tabela', label: 'Tabela', icon: Table2 }] as never} enabled={['cartas', 'tabela']} value={pref.value.view} onChange={(view) => pref.save({ view })} />
        <span className="st-find">
          <SearchBox className="tb-search" label="Buscar cartas" value={q} onChange={setQ} />
          <Button onClick={add}>
            <Plus aria-hidden /> Carta
          </Button>
        </span>
      </div>
      {pref.value.view === 'tabela' ? (
        <NotionTable<SpiritNode> label="Cartas" rows={cards} columns={columns} rowKey={(c) => c.id} icon={(c) => (c.image || cardArt(c) ? <CardImg n={c} className="st-thumb" /> : numberOf(c))} searchText={(c) => nodeText(c)} countLabel={(n) => (n === 1 ? '1 carta' : `${n} cartas`)} />
      ) : (
        [...groups.entries()].map(([g, xs]) => (
          <section key={g} aria-label={g}>
            {groups.size > 1 && <Heading title={g} count={xs.length} />}
            <div className="tdeck">
              {xs.map((c) => (
                <CardFace key={c.id} c={c} onOpen={onOpen} />
              ))}
            </div>
          </section>
        ))
      )}
      {!cards.length && <p className="text-muted">Nenhuma carta aqui.</p>}
    </>
  )
}

/** Naipes (e as categorias do Cigano) em blocos: entrar em um mostra só as cartas dele. */
function Groups({ deck, data, actions, onOpen }: { deck: Deck; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const [adding, setAdding] = useState(false)
  const groups = groupsOf(deck, data)
  const parent = deck === 'taro' ? (data.nodes.find((n) => n.builtinKey === 'taro:menores')?.id ?? null) : null
  const what = deck === 'taro' ? 'Grupo' : 'Categoria'
  return (
    <section aria-label={deck === 'taro' ? 'Naipes' : 'Categorias e grupos'} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="shb-hint">{deck === 'taro' ? 'Escolha um naipe para entrar.' : 'Escolha um grupo para entrar.'}</p>
        <Button className="ml-auto" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> {what}
        </Button>
      </div>
      {adding && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const title = String(new FormData(e.currentTarget).get('t') ?? '').trim(); if (title) actions.add({ book: deck, kind: 'capitulo', title, parentId: parent }); setAdding(false) }}>
          <input autoFocus name="t" className="input" aria-label={`Nome: ${what.toLowerCase()}`} placeholder="Nome" maxLength={300} />
          <Button type="submit">Pôr</Button>
        </form>
      )}
      <div className="suits">
        {groups.map((g, i) => {
          const xs = data.cards(deck).filter((c) => c.parentId === g.id)
          const look = SUIT_LOOK[g.title] ?? { icon: 'layers', color: ['#5d6cae', '#8a63bd', '#a0527c', '#3f7a78'][i % 4]! }
          const done = xs.filter((x) => x.study === 'estudado').length
          return (
            <button key={g.id} type="button" className="suit" style={{ '--c': g.color ?? look.color } as CSSProperties} onClick={() => onOpen(g)}>
              {[xs[10], xs[0], xs[13]].filter((x): x is SpiritNode => !!x && !!(x.image || cardArt(x))).map((x) => <CardImg key={x.id} n={x} />)}
              <Icon name={look.icon} aria-hidden />
              <b>{g.title}</b>
              <span>{xs.length === 1 ? '1 carta' : `${xs.length} cartas`} · {done} {done === 1 ? 'estudada' : 'estudadas'}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
