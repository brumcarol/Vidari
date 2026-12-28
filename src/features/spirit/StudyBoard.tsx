import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowLeft, LayoutGrid, Map as MapIcon, Moon, Pencil, Plus, Star, Table } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { SpiritBook, SpiritNode } from '@/domain/entities'
import { nodeText, STUDY_STATE } from '@/domain/spirit'
import { symbolFor } from '@/domain/topic-symbols'
import { matchesQuery } from '@/lib/search'
import { NotionTable, textCol, type NCol, type NotionSettings } from '../common/NotionTable'
import { ViewTabs } from '../common/PageViews'
import { PillMenu } from '../common/PillMenu'
import { SearchBox } from '../common/SearchBox'
import { usePreference } from '../prefs/usePreference'
import { IconPicker } from '../studies/StudyIcons'
import { updatedLabel } from '../studies/parts'
import type { SpiritActions, SpiritData } from './data'
import { NodeDialog } from './NodeView'
import { cardArt } from '@/domain/cards'
import { CardImg } from './CardImg'
import { Glyph } from './ui'

type Deck = 'taro' | 'cigano'
type Area = 'bruxaria' | 'pombagira'
type View = 'mapa' | 'cartoes' | 'tabela'
/** Um grupo de tópicos: o capítulo do livro (ou o naipe) e o que está dentro dele. */
interface Group { key: string; title: string; node: SpiritNode | null; color: string; items: { n: SpiritNode; depth: number }[] }
interface Props { data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }

const COLORS = ['#6b4c9a', '#3f6fb0', '#a3487f', '#b0602f', '#2f7d6b', '#8a4a5c', '#4a6b9a', '#7a5a2f', '#5a7d3f', '#9a3f6b', '#3f8590', '#7a4fa0']
const VIEWS = [{ id: 'mapa', label: 'Mapa', icon: MapIcon }, { id: 'cartoes', label: 'Cartões', icon: LayoutGrid }, { id: 'tabela', label: 'Tabela', icon: Table }]
const PICK = (['nao_estudado', 'em_andamento', 'estudado'] as const).map((value) => ({ value, ...STUDY_STATE[value] }))
const LIMIT = 9
const nodesOf = (g: Group) => (g.items.length ? g.items.map((i) => i.n) : g.node ? [g.node] : [])
const doneOf = (g: Group) => nodesOf(g).filter((n) => n.study === 'estudado').length
const isTopic = (n: SpiritNode) => n.kind === 'capitulo' || n.kind === 'pagina' || n.kind === 'ficha'

/** O status do estudo: em cápsula ou só a bolinha. */
export function StudyState({ n, actions, look }: { n: SpiritNode; actions: SpiritActions; look: 'state' | 'dot' }) {
  const options = n.study === 'revisar' ? [...PICK, { value: 'revisar' as const, ...STUDY_STATE.revisar }] : PICK
  return <PillMenu<SpiritNode['study']> look={look} label={`Estudo de ${n.title}`} value={n.study} options={options} onChange={(study) => actions.patch(n, { study })} />
}

/** O símbolo do tópico: tocar troca por outro emoji ou por uma imagem dela. A carta mostra a miniatura. */
function Symbol({ n, up, actions }: { n: SpiritNode; up?: SpiritNode | null; actions: SpiritActions }) {
  if (n.kind === 'carta' && (n.image || cardArt(n))) return <CardImg n={n} className="st-thumb" />
  return (
    <IconPicker value={n.icon ?? undefined} label={`Símbolo de ${n.title}`} onPick={(icon) => actions.patch(n, { icon })}>
      <button type="button" className="sy-pick" aria-label={`Trocar o símbolo de ${n.title}`}>
        <Glyph name={n.icon ?? (n.kind === 'carta' && up ? symbolFor(up.title, 'carta') : n.kind === 'metodo' ? '🎴' : symbolFor(n.title, up?.title))} />
      </button>
    </IconPicker>
  )
}

const Bar = ({ done, total }: { done: number; total: number }) => (
  <span className="sp-bar" role="img" aria-label={`${done} de ${total} concluídos`}>
    <i style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
  </span>
)

function AddTopic({ label, onAdd }: { label: string; onAdd: (title: string) => void }) {
  const [t, setT] = useState<string | null>(null)
  if (t === null)
    return (
      <button type="button" className="chip chip-sm" aria-label={label} onClick={() => setT('')}>
        <Plus aria-hidden /> tópico
      </button>
    )
  return (
    <form onSubmit={(e) => (e.preventDefault(), t.trim() && onAdd(t.trim()), setT(null))}>
      <input autoFocus className="input" aria-label={label} placeholder="Nome do tópico" maxLength={300} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setT(null)} />
      <Button type="submit" size="sm">
        Pôr
      </Button>
    </form>
  )
}

/* ---------- O quadro: Mapa, Cartões e Tabela ---------- */

function Board({ groups, data, actions, onOpen, onAdd, lastCol, deck }: Props & { groups: Group[]; onAdd: (g: Group | null, title: string) => void; lastCol: NCol<Row>; deck?: boolean }) {
  const pref = usePreference<{ view: View; table: NotionSettings }>('espirito-estudos', { view: 'mapa', table: {} })
  const view = pref.value.view
  const [q, setQ] = useState('')
  const [one, setOne] = useState<string | null>(null)
  const [st, setSt] = useState('')
  const [gr, setGr] = useState('')
  const [edit, setEdit] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const hit = (n: SpiritNode) => !q.trim() || matchesQuery(nodeText(n), q)
  const found = q.trim() ? groups.map((g) => (g.node && matchesQuery(g.title, q) ? g : { ...g, items: g.items.filter((i) => hit(i.n)) })).filter((g) => g.items.length || (g.node && hit(g.node))) : groups
  const single = one ? found.find((g) => g.key === one) : undefined
  const pen = (n: SpiritNode) => (
    <button type="button" className="icon-btn st-pen" aria-label={`Editar ${n.title}`} onClick={() => setEdit(n.id)}>
      <Pencil aria-hidden />
    </button>
  )
  const card = (g: Group, full: boolean) => {
    const list = full || q.trim() ? g.items : g.items.slice(0, LIMIT)
    return (
      <section key={g.key} className="stm-c" style={{ '--nc': g.color } as CSSProperties} aria-label={g.title}>
        <header>
          {g.node && <Symbol n={g.node} actions={actions} />}
          <h3>{g.node ? <button type="button" className="st-name" onClick={() => onOpen(g.node!)}>{g.title}</button> : g.title}</h3>
          {g.items.length ? <small>{doneOf(g)} de {g.items.length}</small> : g.node && <StudyState n={g.node} actions={actions} look="dot" />}
          {g.node && pen(g.node)}
        </header>
        <Bar done={doneOf(g)} total={nodesOf(g).length} />
        <ul>
          {list.map(({ n, depth }) => (
            <li key={n.id} style={depth ? { paddingLeft: `${depth * 1.3}rem` } : undefined}>
              <Symbol n={n} up={data.byId.get(n.parentId ?? '')} actions={actions} />
              <button type="button" className="st-name" onClick={() => onOpen(n)}>
                {n.title}
              </button>
              <StudyState n={n} actions={actions} look="dot" />
              {pen(n)}
            </li>
          ))}
        </ul>
        <div className="stm-f">
          {list.length < g.items.length && (
            <button type="button" className="chip chip-sm" onClick={() => setOne(g.key)}>
              Ver os {g.items.length}
            </button>
          )}
          <AddTopic label={`Novo tópico em ${g.title}`} onAdd={(t) => onAdd(g, t)} />
        </div>
      </section>
    )
  }
  const rows: Row[] = found.flatMap((g, order) => (g.items.length ? g.items.map((i) => i.n) : g.node ? [g.node] : []).map((n) => ({ n, g, order }))).filter((r) => (!st || r.n.study === st) && (!gr || r.g.key === gr))
  const columns: NCol<Row>[] = [
    { key: 'topico', label: 'Tópico', fixed: true, sort: (r) => r.n.title.toLocaleLowerCase('pt-BR'), cell: (r) => (
      <span className="st-cell">
        <button type="button" className="st-name" onClick={() => onOpen(r.n)}>
          {r.n.title}
        </button>
        {pen(r.n)}
      </span>
    ) },
    textCol<Row>('grupo', 'Grupo', (r) => r.g.title, { group: (r) => ({ key: r.g.key, label: r.g.title, order: r.order }), chipColor: (r) => r.g.color }),
    { key: 'status', label: 'Status', sort: (r) => Object.keys(STUDY_STATE).indexOf(r.n.study), group: (r) => ({ key: r.n.study, label: STUDY_STATE[r.n.study].label, order: Object.keys(STUDY_STATE).indexOf(r.n.study) }), cell: (r) => <StudyState n={r.n} actions={actions} look="state" /> },
    lastCol,
    { key: 'atualizado', label: 'Atualizado', sort: (r) => r.n.updatedAt, cell: (r) => <span className="text-muted">{Date.parse(r.n.updatedAt) - Date.parse(r.n.createdAt) > 1000 ? updatedLabel(r.n.updatedAt) : '—'}</span> },
  ]
  return (
    <section aria-label="Estudos" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <ViewTabs label="Jeito de ver" options={VIEWS as never} enabled={VIEWS.map((v) => v.id) as View[]} value={view} onChange={(v) => (setOne(null), pref.save({ view: v }))} />
        <span className="st-find">
          <SearchBox className="tb-search" label="Buscar tópico" value={q} onChange={setQ} />
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden /> {deck ? 'Grupo' : 'Tópico'}
          </Button>
        </span>
      </div>
      {adding && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('t') ?? '').trim(); if (t) onAdd(null, t); setAdding(false) }}>
          <input autoFocus name="t" className="input" maxLength={300} aria-label={deck ? 'Novo grupo' : 'Novo tópico grande'} placeholder={deck ? 'Nome do grupo' : 'Nome do tópico (vira um capítulo do livro)'} onKeyDown={(e) => e.key === 'Escape' && setAdding(false)} />
          <Button type="submit">Pôr</Button>
        </form>
      )}
      {single && (
        <button type="button" className="chip self-start" onClick={() => setOne(null)}>
          <ArrowLeft aria-hidden /> Todos
        </button>
      )}
      {view === 'tabela' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <PillMenu label="Status" value={st} neutral="" options={[{ value: '', label: 'Todos' }, ...PICK]} onChange={setSt} />
            <PillMenu label="Grupo" value={gr} neutral="" options={[{ value: '', label: 'Todos' }, ...groups.map((g) => ({ value: g.key, label: g.title, color: g.color }))]} onChange={setGr} />
          </div>
          <NotionTable<Row> label="Tópicos" rows={rows} columns={columns} rowKey={(r) => r.n.id} icon={(r) => <Symbol n={r.n} up={data.byId.get(r.n.parentId ?? '')} actions={actions} />} searchText={(r) => nodeText(r.n)} countLabel={(n) => (n === 1 ? '1 tópico' : `${n} tópicos`)} defaults={{ group: 'grupo' }} stored={pref.value.table} onStore={(table) => pref.save({ table })} />
        </>
      ) : single ? (
        <div className="stm is-one">{card(single, true)}</div>
      ) : view === 'cartoes' ? (
        <div className="stc">
          {found.map((g) => (
            <article key={g.key} className="stc-c" style={{ '--nc': g.color } as CSSProperties}>
              {g.node ? <Symbol n={g.node} actions={actions} /> : <Glyph name="🔖" />}
              {g.node && pen(g.node)}
              <button type="button" className="st-name" onClick={() => (g.items.length || !g.node ? setOne(g.key) : onOpen(g.node))}>
                {g.title}
              </button>
              <Bar done={doneOf(g)} total={nodesOf(g).length} />
              <small>{g.items.length === 1 ? '1 tópico' : `${g.items.length} tópicos`} · {doneOf(g)} {doneOf(g) === 1 ? 'concluído' : 'concluídos'}</small>
            </article>
          ))}
        </div>
      ) : (
        <div className="stm">{found.map((g) => card(g, false))}</div>
      )}
      {!found.length && <p className="text-muted">{q.trim() ? 'Nenhum tópico com esse nome.' : 'Os capítulos do livro aparecem aqui para estudar.'}</p>}
      <NodeDialog n={edit ? (data.byId.get(edit) ?? null) : null} data={data} actions={actions} onClose={() => setEdit(null)} />
    </section>
  )
}
interface Row { n: SpiritNode; g: Group; order: number }

/* ---------- Bruxaria e Pombagira: os dois livros ---------- */

function chapters(book: SpiritBook, data: SpiritData): Group[] {
  const flat = (id: string, depth: number): Group['items'] => (data.kids.get(id) ?? []).filter(isTopic).flatMap((n) => [{ n, depth }, ...flat(n.id, depth + 1)])
  return (data.kids.get(`raiz:${book}`) ?? []).filter(isTopic).map((n, i) => ({ key: n.id, title: n.title, node: n, color: n.color ?? COLORS[i % COLORS.length]!, items: flat(n.id, 0) }))
}

export function BookStudies({ area, data, actions, onOpen }: Props & { area: Area }) {
  const [book, setBook] = useState<'grimorio' | 'sombras'>('grimorio')
  const both = useMemo(() => ({ grimorio: chapters(`${area}-grimorio`, data), sombras: chapters(`${area}-sombras`, data) }), [area, data])
  const name = { grimorio: 'Grimório', sombras: 'Livro das Sombras' }
  const bookId = `${area}-${book}` as SpiritBook
  return (
    <>
      <div className="bks" role="group" aria-label="Livro">
        {(['grimorio', 'sombras'] as const).map((b) => {
          const all = both[b].flatMap(nodesOf)
          const done = all.filter((n) => n.study === 'estudado').length
          const I = b === 'grimorio' ? Star : Moon
          return (
            <button key={b} type="button" className="bk" aria-pressed={book === b} onClick={() => setBook(b)}>
              <span className="bk-i"><I aria-hidden /></span>
              <b>{name[b]}</b>
              <small>{all.length} tópicos · {done} {done === 1 ? 'concluído' : 'concluídos'}</small>
              <Bar done={done} total={all.length} />
            </button>
          )
        })}
      </div>
      <Board key={book} groups={both[book]} data={data} actions={actions} onOpen={onOpen} onAdd={(g, t) => actions.addInside(g?.node ?? null, bookId, g ? 'pagina' : 'capitulo', t)} lastCol={textCol<Row>('livro', 'Livro', () => name[book], { hiddenByDefault: true })} />
    </>
  )
}

/* ---------- Tarô e Baralho Cigano: carta por carta ---------- */

export function DeckStudies({ deck, data, actions, onOpen }: Props & { deck: Deck }) {
  const groups = useMemo(() => {
    const cards = data.cards(deck)
    const caps = data.of('capitulo', deck)
    const list = caps.map((n) => ({ node: n as SpiritNode | null, title: n.title, key: n.id, items: cards.filter((c) => c.parentId === n.id) })).filter((g) => g.items.length)
    const loose = cards.filter((c) => !c.parentId || !caps.some((g) => g.id === c.parentId))
    if (loose.length) list.push({ node: null, title: 'Cartas', key: 'cartas', items: loose })
    const ways = data.of('metodo', deck)
    if (ways.length) list.push({ node: null, title: 'Tipos de tiragem', key: 'metodos', items: ways })
    return list.map((g, i): Group => ({ ...g, color: g.node?.color ?? COLORS[i % COLORS.length]!, items: g.items.map((n) => ({ n, depth: 0 })) }))
  }, [data, deck])
  const add = (g: Group | null, title: string) => {
    if (!g) return actions.add({ book: deck, kind: 'capitulo', title })
    const like = g.items[0]?.n
    return actions.add({ book: deck, kind: like?.kind ?? 'carta', title, parentId: g.node?.id ?? null, templateId: like?.templateId ?? null, fields: (like?.fields ?? []).map((f) => ({ ...f, value: '', photos: undefined })) })
  }
  return <Board deck groups={groups} data={data} actions={actions} onOpen={onOpen} onAdd={add} lastCol={textCol<Row>('significado', 'Significado', (r) => r.n.summary ?? '')} />
}
