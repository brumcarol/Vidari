import { useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Layers, Pencil, Plus, Table2 } from 'lucide-react'
import { DeckStudies, StudyState } from './StudyBoard'
import { CardSheet, Meanings, numberOf, Spreads, SpreadSheet, type Deck } from './CardSheet'
import { BookCover } from './BookCover'
import { CardImg } from './CardImg'
import { BinderPager } from './Binder'
import { NotionTable, type NCol } from '../common/NotionTable'
import { usePreference } from '../prefs/usePreference'
import { cardArt, fieldOf, SUIT_LOOK } from '@/domain/cards'
import { Icon } from '@/design-system/icons/Icon'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { SpiritNode } from '@/domain/entities'
import { nodeRoute, nodeText, STUDY_STATE } from '@/domain/spirit'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { NodeDialog, NodeView, RecordList } from './NodeView'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { Heading, Loading, NodeRow, WRAP } from './ui'

type Part = { id: string; label: string }
const PARTS: Record<Deck, Part[]> = {
  taro: [{ id: 'maiores', label: 'Arcanos Maiores' }, { id: 'menores', label: 'Arcanos Menores' }, { id: 'naipes', label: 'Naipes' }, { id: 'significados', label: 'Significados' }, { id: 'tiragens', label: 'Tipos de tiragem' }, { id: 'estudos', label: 'Estudos' }, { id: 'sombras', label: 'Livro das Sombras' }],
  cigano: [{ id: 'cartas', label: 'Cartas' }, { id: 'grupos', label: 'Categorias e grupos' }, { id: 'significados', label: 'Significados' }, { id: 'tiragens', label: 'Tipos de tiragem' }, { id: 'estudos', label: 'Estudos' }, { id: 'sombras', label: 'Livro das Sombras' }],
}

/** As capas dos dois Livros das Sombras das cartas (29/12): azul-noite no Tarô, esmeralda no Baralho Cigano, com as três luas dos outros. */
const COVER: Record<Deck, { name: string; icon: string; c1: string; c2: string; paper: string }> = {
  taro: { name: 'Livro das Sombras de Tarô', icon: 'triple-moon', c1: '#3f5296', c2: '#1c2650', paper: '#ffffff' },
  cigano: { name: 'Livro das Sombras do Baralho Cigano', icon: 'triple-moon', c1: '#2f7a60', c2: '#143b2e', paper: '#ffffff' },
}

export const TarotPage = () => <CardsPage deck="taro" />
export const GypsyPage = () => <CardsPage deck="cigano" />

function CardsPage({ deck }: { deck: Deck }) {
  const page = pageByKey(deck === 'taro' ? 'taro' : 'baralho-cigano')!
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const parts = PARTS[deck]
  const part = parts.find((p) => p.id === search.parte)?.id ?? parts[0]!.id
  const cur = search.p ? data.byId.get(search.p) : undefined
  const keep = search.parte ? { parte: search.parte } : {}
  const open = (n: SpiritNode) => (n.book === deck ? (go({ ...keep, p: n.id }), window.scrollTo({ top: 0 })) : void navigate(nodeRoute(n) as never))
  const cards = data.cards(deck)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const [edit, setEdit] = useState(false)
  const turn = cur?.kind === 'metodo' ? data.of('metodo', deck) : cards
  const backLabel = parts.find((p) => p.id === part)!.label
  const sheet = { n: cur!, data, actions, tab: search.v, back: backLabel, onBack: () => go(keep), onTab: (v: string) => go({ ...keep, p: cur!.id, v }, true), onFull: () => (go({ ...keep, p: cur!.id, v: 'pagina' }), window.scrollTo({ top: 0 })), foot: <BinderPager i={turn.findIndex((c) => c.id === cur?.id)} total={turn.length} onGo={(i) => open(turn[i]!)} /> }
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="page-toolbar">
          <ViewTabs label={`Partes de ${page.label}`} options={parts as never} enabled={parts.map((p) => p.id)} value={part} onChange={(p) => go({ parte: p })} />
        </div>
        {data.loading ? (
          <Loading data={data} />
        ) : cur && (search.v === 'pagina' || !['carta', 'metodo', 'capitulo'].includes(cur.kind)) ? (
          <div className="sp-paper">
            <button type="button" className="sb-back is-dark" onClick={() => go(search.v ? { ...keep, p: cur.id } : keep)}>
              <ArrowLeft aria-hidden /> {search.v ? cur.title : backLabel}
            </button>
            <NodeView key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => go(keep)} recordId={search.r} onRecord={(r) => go({ ...keep, p: cur.id, v: 'pagina', ...(r ? { r } : {}) }, true)} />
          </div>
        ) : cur?.kind === 'carta' ? (
          <CardSheet key={cur.id} {...sheet} onMeanings={() => (go({ parte: 'significados' }), window.scrollTo({ top: 0 }))} />
        ) : cur?.kind === 'metodo' ? (
          <SpreadSheet key={cur.id} {...sheet} onDraft={setDraft} onRecord={(r) => go({ parte: 'sombras', r })} />
        ) : cur ? (
          <>
            <div className="bnd-top">
              <button type="button" className="chip" onClick={() => go({ parte: deck === 'taro' ? 'naipes' : 'grupos' })}>
                <ArrowLeft aria-hidden /> {deck === 'taro' ? 'Naipes' : 'Categorias'}
              </button>
              <h2 className="m-0 font-display text-2xl font-medium">{cur.title}</h2>
              <button type="button" className="icon-btn st-pen" aria-label={`Editar ${cur.title}`} onClick={() => setEdit(true)}>
                <Pencil aria-hidden />
              </button>
            </div>
            <Gallery deck={deck} part={part} suit={cur} data={data} actions={actions} onOpen={open} />
            <NodeDialog n={edit ? cur : null} data={data} actions={actions} onClose={() => setEdit(false)} />
          </>
        ) : part === 'tiragens' ? (
          <Spreads deck={deck} data={data} actions={actions} onOpen={open} onDraft={setDraft} />
        ) : part === 'significados' ? (
          <Meanings deck={deck} />
        ) : part === 'estudos' ? (
          <DeckStudies deck={deck} data={data} actions={actions} onOpen={open} />
        ) : part === 'sombras' ? (
          <Shadows deck={deck} data={data} actions={actions} recordId={search.r} onRecord={(r) => go({ parte: 'sombras', ...(r ? { r } : {}) })} onOpen={open} />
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
    const home = suit ?? (deck === 'cigano' ? data.kids.get('raiz:cigano')?.find((x) => x.kind === 'capitulo') : data.nodes.find((n) => n.builtinKey === (part === 'maiores' ? 'taro:maiores' : 'taro:menores')))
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
  const groups = data.of('capitulo', deck).filter((g) => deck === 'cigano' || (g.builtinKey !== 'taro:maiores' && g.builtinKey !== 'taro:menores'))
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

function Shadows({ deck, data, actions, recordId, onRecord, onOpen }: { deck: Deck; data: SpiritData; actions: SpiritActions; recordId?: string; onRecord: (id: string | null) => void; onOpen: (n: SpiritNode) => void }) {
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const [q, setQ] = useState('')
  const rec = recordId ? data.records.find((r) => r.id === recordId) : undefined
  const list = data.records
    .filter((r) => r.kind === 'tiragem' && (r.area ?? 'taro') === deck)
    .filter((r) => !q.trim() || matchesQuery([r.title, ...Object.values(r.data), ...r.cards.flatMap((c) => [c.note, c.position, data.byId.get(c.cardId ?? '')?.title])].filter((x) => typeof x === 'string').join(' '), q))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const notes = data.nodes.filter((n) => n.book === deck && (n.kind === 'pagina' || n.kind === 'ficha'))
  const name = deck === 'taro' ? 'Tarô' : 'Baralho Cigano'
  return (
    <section aria-label={`Livro das Sombras de ${name}`} className="cards-book" style={{ '--b1': COVER[deck].c1 } as CSSProperties}>
      <div className="sb-opening">
        <BookCover info={COVER[deck]} size="g" />
      </div>
      <Heading title={COVER[deck].name} count={list.length}>
        <SearchBox className="tb-search" label="Buscar nas tiragens" value={q} onChange={setQ} />
        <Button size="sm" onClick={() => setDraft({ kind: 'tiragem', area: deck })}>
          <Plus aria-hidden /> Tiragem
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onOpen({ id: actions.add({ book: deck, kind: 'pagina', title: 'Nova página' }), book: deck } as SpiritNode)}>
          <Plus aria-hidden /> Página
        </Button>
      </Heading>
      <RecordList recs={list} onOpen={(r) => onRecord(r.id)} photos />
      {!list.length && <p className="text-muted">Cada tiragem guarda a pergunta, o método, as cartas em cada posição, a interpretação, o resultado, o relato e a foto.</p>}
      {notes.length > 0 && (
        <>
          <Heading title="Páginas" count={notes.length} />
          <ul className="sp-list is-2">
            {notes.map((n) => (
              <NodeRow key={n.id} n={n} data={data} onOpen={onOpen} />
            ))}
          </ul>
        </>
      )}
      <RecordDialog rec={rec} draft={rec ? null : draft} data={data} actions={actions} onOpenNode={onOpen} onClose={() => (setDraft(null), recordId && onRecord(null))} />
    </section>
  )
}
