import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { SpiritNode } from '@/domain/entities'
import { isWritten, nodeRoute, nodeText, STUDY_STATE, subtree } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { Photo } from '../explore/PhotoField'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { NodeView, RecordList } from './NodeView'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { Heading, Loading, NodeRow, StatePill, WRAP } from './ui'

type Deck = 'taro' | 'cigano'
type Part = { id: string; label: string }
const PARTS: Record<Deck, Part[]> = {
  taro: [{ id: 'maiores', label: 'Arcanos Maiores' }, { id: 'menores', label: 'Arcanos Menores' }, { id: 'naipes', label: 'Naipes' }, { id: 'tiragens', label: 'Tiragens' }, { id: 'estudos', label: 'Estudos' }, { id: 'sombras', label: 'Meu Livro das Sombras' }],
  cigano: [{ id: 'cartas', label: 'Cartas' }, { id: 'grupos', label: 'Categorias e grupos' }, { id: 'tiragens', label: 'Tiragens' }, { id: 'estudos', label: 'Estudos' }, { id: 'sombras', label: 'Meu Livro das Sombras' }],
}
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI']
const SUIT: Record<string, string> = { Paus: '♣', Copas: '♥', Espadas: '♠', Ouros: '♦' }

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
  const order = cards.findIndex((c) => c.id === cur?.id)
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="page-toolbar">
          <ViewTabs label={`Partes de ${page.label}`} options={parts as never} enabled={parts.map((p) => p.id)} value={part} onChange={(p) => go({ parte: p })} />
        </div>
        {data.loading ? (
          <Loading data={data} />
        ) : cur ? (
          <div className="sp-paper">
            <button type="button" className="sb-back is-dark" onClick={() => go(keep)}>
              <ArrowLeft aria-hidden /> {parts.find((p) => p.id === part)!.label}
            </button>
            <NodeView key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => go(keep)} recordId={search.r} onRecord={(r) => go({ ...keep, p: cur.id, ...(r ? { r } : {}) }, true)} />
            {order >= 0 && (
              <nav className="sb-turn" aria-label="Outras cartas">
                {cards[order - 1] ? <button type="button" onClick={() => open(cards[order - 1]!)}>‹ {cards[order - 1]!.title}</button> : <span />}
                {cards[order + 1] && <button type="button" onClick={() => open(cards[order + 1]!)}>{cards[order + 1]!.title} ›</button>}
              </nav>
            )}
          </div>
        ) : part === 'tiragens' ? (
          <Methods deck={deck} data={data} actions={actions} onOpen={open} />
        ) : part === 'estudos' ? (
          <DeckStudies deck={deck} data={data} actions={actions} onOpen={open} />
        ) : part === 'sombras' ? (
          <Shadows deck={deck} data={data} actions={actions} recordId={search.r} onRecord={(r) => go({ parte: 'sombras', ...(r ? { r } : {}) })} onOpen={open} />
        ) : part === 'naipes' || part === 'grupos' ? (
          <Groups deck={deck} data={data} actions={actions} onOpen={open} />
        ) : (
          <Gallery deck={deck} part={part} data={data} actions={actions} onOpen={open} />
        )}
      </div>
    </>
  )
}

const CardFace = ({ c, onOpen }: { c: SpiritNode; onOpen: (n: SpiritNode) => void }) => {
  const suit = typeof c.meta.naipe === 'string' ? c.meta.naipe : null
  const n = typeof c.meta.n === 'number' ? c.meta.n : null
  return (
    <button type="button" className={cn('sp-card', c.image && 'has-img', suit && `is-${suit.toLowerCase()}`)} onClick={() => onOpen(c)} aria-label={c.title}>
      <span className="sp-card-face">{c.image ? <Photo src={c.image} alt="" /> : <><i aria-hidden>{n === null ? '' : c.meta.arcano === 'maior' ? ROMAN[n] : n}</i><em aria-hidden>{suit ? SUIT[suit] : '✦'}</em></>}</span>
      <b>{c.title}</b>
      {isWritten(c) && <small>escrita</small>}
    </button>
  )
}

function Gallery({ deck, part, data, actions, onOpen }: { deck: Deck; part: string; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const [q, setQ] = useState('')
  const cards = data.cards(deck).filter((c) => (deck === 'cigano' || (part === 'maiores' ? c.meta.arcano !== 'menor' : c.meta.arcano === 'menor')) && (!q.trim() || matchesQuery(nodeText(c), q)))
  // cada carta no grupo em que está (os grupos são dela: nas Categorias e grupos)
  const groups = new Map<string, SpiritNode[]>()
  for (const c of cards) groups.set(c.parentId ?? '', [...(groups.get(c.parentId ?? '') ?? []), c])
  const add = () => {
    const home = deck === 'cigano' ? data.kids.get('raiz:cigano')?.find((x) => x.kind === 'capitulo') : data.nodes.find((n) => n.builtinKey === (part === 'maiores' ? 'taro:maiores' : 'taro:menores'))
    const model = data.cards(deck)[0]
    onOpen({ ...(model ?? home!), id: actions.add({ book: deck, kind: 'carta', title: 'Nova carta', parentId: home?.id ?? null, fields: (model?.fields ?? []).map((f) => ({ ...f, value: '', photos: undefined })), meta: deck === 'taro' ? { arcano: part === 'maiores' ? 'maior' : 'menor' } : {} }) })
  }
  return (
    <>
      <div className="page-toolbar">
        <span className="sp-count">
          {cards.length} {cards.length === 1 ? 'carta' : 'cartas'}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <SearchBox className="tb-search" label="Buscar cartas" value={q} onChange={setQ} />
          <Button size="sm" variant="secondary" onClick={add}>
            <Plus aria-hidden /> Carta
          </Button>
        </span>
      </div>
      {[...groups.entries()].map(([g, xs]) => (
        <section key={g} aria-label={data.byId.get(g)?.title ?? 'Sem grupo'}>
          {groups.size > 1 && <Heading title={data.byId.get(g)?.title ?? 'Sem grupo'} count={xs.length} />}
          <div className="sp-deck">
            {xs.map((c) => (
              <CardFace key={c.id} c={c} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

function Groups({ deck, data, actions, onOpen }: { deck: Deck; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const groups = data.of('capitulo', deck).filter((g) => deck === 'cigano' || (g.builtinKey !== 'taro:maiores' && g.builtinKey !== 'taro:menores'))
  const parent = deck === 'taro' ? (data.nodes.find((n) => n.builtinKey === 'taro:menores')?.id ?? null) : null
  return (
    <section aria-label={deck === 'taro' ? 'Naipes' : 'Categorias e grupos'}>
      <Heading title={deck === 'taro' ? 'Naipes' : 'Categorias e grupos'} count={groups.length}>
        <Button size="sm" onClick={() => onOpen({ ...groups[0]!, book: deck, id: actions.add({ book: deck, kind: 'capitulo', title: deck === 'taro' ? 'Novo grupo' : 'Nova categoria', parentId: parent }) })}>
          <Plus aria-hidden /> {deck === 'taro' ? 'Grupo' : 'Categoria'}
        </Button>
      </Heading>
      <ul className="sp-list is-2">
        {groups.map((g) => (
          <NodeRow key={g.id} n={{ ...g, icon: g.icon ?? SUIT[g.title] ?? null }} data={data} onOpen={() => onOpen(g)} sub={`${subtree(g.id, data.kids).filter((x) => x.kind === 'carta').length} cartas`} />
        ))}
      </ul>
      <p className="text-sm text-muted">Para pôr uma carta em outro grupo, abra a carta, toque no lápis e escolha “Onde fica”.</p>
    </section>
  )
}

function Methods({ deck, data, actions, onOpen }: { deck: Deck; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const list = data.of('metodo', deck)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const uses = (id: string) => data.records.filter((r) => r.nodeId === id && r.kind === 'tiragem').length
  return (
    <section aria-label="Tiragens">
      <Heading title="Métodos de tiragem" count={list.length}>
        <Button size="sm" onClick={() => setDraft({ kind: 'tiragem', area: deck })}>
          <Plus aria-hidden /> Registrar tiragem
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onOpen({ id: actions.add({ book: deck, kind: 'metodo', title: 'Novo método' }), book: deck } as SpiritNode)}>
          <Plus aria-hidden /> Método
        </Button>
      </Heading>
      <ul className="sp-list is-2">
        {list.map((m) => (
          <NodeRow key={m.id} n={m} data={data} onOpen={onOpen} sub={[m.meta.own === 'propria' ? 'Método próprio' : m.meta.own === 'fonte' ? `Aprendido${m.meta.source ? ` de ${String(m.meta.source)}` : ' de uma fonte'}` : null, Array.isArray(m.meta.positions) ? `${m.meta.positions.length} posições` : null, `${uses(m.id)} tiragens`].filter(Boolean).join(' · ')} />
        ))}
      </ul>
      {!list.length && <p className="text-muted">Crie os métodos que você usa, próprios ou aprendidos, com o nome de cada posição.</p>}
      <RecordDialog draft={draft} data={data} actions={actions} onClose={() => setDraft(null)} />
    </section>
  )
}

function DeckStudies({ deck, data, actions, onOpen }: { deck: Deck; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const [st, setSt] = useState('')
  const [q, setQ] = useState('')
  const items = [
    { t: 'Cartas', xs: data.cards(deck) },
    { t: deck === 'taro' ? 'Naipes e grupos' : 'Categorias e grupos', xs: data.of('capitulo', deck) },
    { t: 'Métodos', xs: data.of('metodo', deck) },
  ]
  const every = items.flatMap((i) => i.xs)
  const drawn = (n: SpiritNode) => data.records.filter((r) => r.kind === 'tiragem' && (r.nodeId === n.id || r.cards.some((c) => c.cardId === n.id))).length
  return (
    <section aria-label="Estudos">
      <div className="sp-legend">
        {Object.entries(STUDY_STATE).map(([k, s]) => (
          <button key={k} type="button" className="chip" aria-pressed={st === k} onClick={() => setSt(st === k ? '' : k)}>
            <i style={{ background: s.color }} aria-hidden /> {s.label} · {every.filter((x) => x.study === k).length}
          </button>
        ))}
        <SearchBox className="tb-search ml-auto" label="Buscar nos estudos" value={q} onChange={setQ} />
      </div>
      {items.map(({ t, xs }) => {
        const list = xs.filter((x) => (!st || x.study === st) && (!q.trim() || matchesQuery(x.title, q)))
        const done = xs.filter((x) => x.study === 'estudado').length
        return (
          <section key={t} className="card" aria-label={t}>
            <Heading title={t} count={`${done} de ${xs.length} estudados`} />
            <ul className="sp-study-list">
              {list.map((n) => (
                <li key={n.id} className="sp-study-row">
                  <button type="button" className="sp-study-name" onClick={() => onOpen(n)}>
                    {n.title}
                  </button>
                  <span className="sp-study-info">
                    {isWritten(n) && <small className="sp-tag is-on">com significado</small>}
                    {drawn(n) > 0 && <small className="sp-tag is-on">{drawn(n)} no Livro das Sombras</small>}
                    <StatePill label={`Estudo de ${n.title}`} value={n.study} options={STUDY_STATE} onChange={(v) => actions.patch(n, { study: v as SpiritNode['study'] })} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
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
    <section aria-label={`Meu Livro das Sombras de ${name}`}>
      <Heading title={`Meu Livro das Sombras de ${name}`} count={list.length}>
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
