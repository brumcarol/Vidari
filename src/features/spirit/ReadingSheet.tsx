import { useCallback, useMemo, type CSSProperties } from 'react'
import { CalendarDays, Clock, Layers, MessageCircleQuestion, Plus, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { NoteBlock, SpiritCard, SpiritNode, SpiritRecord } from '@/domain/entities'
import { cardArt } from '@/domain/cards'
import { DECK_BOOKS } from '@/domain/spirit-catalog'
import { byOrder, newNode } from '@/domain/spirit'
import { newId } from '@/lib/id'
import { dateFriendly, todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { PhotoField } from '../explore/PhotoField'
import { NoteEditor } from '../studies/NoteEditor'
import { useAutosave } from '@/data/useAutosave'
import { LeafCards, SheetHead } from './BookSheet'
import { CardImg } from './CardImg'
import type { SpiritActions, SpiritData } from './data'
import { AutoText, Heading, PHOTOS } from './ui'

type Deck = 'taro' | 'cigano'
const str = (v: unknown) => (typeof v === 'string' ? v : '')
export const newReading = (deck: Deck): Partial<SpiritRecord> & Pick<SpiritRecord, 'kind'> => ({ id: newId(), kind: 'tiragem', area: deck, title: 'Nova tiragem', date: todayISO(), done: true })
export const readingsOf = (data: SpiritData, deck: Deck, q = '') =>
  data.records
    .filter((r) => r.kind === 'tiragem' && (r.area ?? 'taro') === deck)
    .filter((r) => !q.trim() || matchesQuery([r.title, ...Object.values(r.data), ...r.cards.flatMap((c) => [c.note, c.position, data.byId.get(c.cardId ?? '')?.title])].filter((x) => typeof x === 'string').join(' '), q))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt.localeCompare(a.createdAt))

/** A tiragem vista como uma folha do livro: a mesma capa, o mesmo ícone e a mesma cor das outras. */
function leafOfReading(r: SpiritRecord, deck: Deck, data: SpiritData): SpiritNode {
  const first = r.cards.map((c) => data.byId.get(c.cardId ?? '')).find((c) => c && (c.image || cardArt(c)))
  const look = (r.data.look ?? {}) as Record<string, unknown>
  return { ...newNode({ book: deck, kind: 'metodo', title: r.title || 'Tiragem' }), id: r.id, icon: str(r.data.icon) || '🔮', color: str(r.data.color) || DECK_BOOKS[deck].c1, favorite: r.favorite, look: r.photos[0] && !look.card ? { ...look, card: r.photos[0] } : look, meta: { carta: first?.id }, createdAt: r.createdAt, updatedAt: r.updatedAt } as SpiritNode
}

export function ReadingLeaves({ recs, data, onOpen, onNew, label }: { recs: SpiritRecord[]; data: SpiritData; onOpen: (id: string) => void; onNew?: () => void; label: string }) {
  return (
    <section aria-label={label}>
      <Heading title={label} count={recs.length}>
        {onNew && (
          <Button size="sm" onClick={onNew}>
            <Plus aria-hidden /> Tiragem
          </Button>
        )}
      </Heading>
      {recs.length ? (
        <LeafCards label={label} onOpen={(n) => onOpen(n.id)} items={recs.map((r) => ({ n: leafOfReading(r, r.area === 'cigano' ? 'cigano' : 'taro', data), sub: [r.date ? dateFriendly(r.date) : null, data.byId.get(r.nodeId ?? '')?.title].filter(Boolean).join(' · ') }))} />
      ) : (
        <p className="text-muted">Cada tiragem vira uma folha, com a pergunta, as cartas em cada posição e o que você leu nelas.</p>
      )}
    </section>
  )
}

const TEXTS = [['interpretacao', 'Interpretação'], ['resultado', 'Resultado'], ['relato', 'Relato']] as const
const NONE: NoteBlock[] = []

/** A folha de uma tiragem (29/12): capa, título, propriedades, as cartas em cada posição e o texto livre, como nos outros livros. */
export function ReadingSheet({ r, deck, data, actions, onOpen, onGone, onTurn }: { r: SpiritRecord; deck: Deck; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; onGone: () => void; onTurn: (id: string) => void }) {
  const leaf = leafOfReading(r, deck, data)
  const put = (p: Partial<SpiritRecord>) => actions.patchRecord(r.id, p)
  const note = (p: Record<string, unknown>) => put({ data: { ...r.data, ...p } })
  const setCard = (id: string, p: Partial<SpiritCard>) => put({ cards: r.cards.map((c) => (c.id === id ? { ...c, ...p } : c)) })
  // pelo índice: no Livro das Sombras, `of` só traz o que é dele, e os tipos moram no Grimório
  const methods = useMemo(() => [...data.byId.values()].filter((n) => n.kind === 'metodo' && n.book === deck).sort(byOrder), [data.byId, deck])
  const cards = useMemo(() => data.cards(deck), [data, deck])
  const all = readingsOf(data, deck)
  const i = all.findIndex((x) => x.id === r.id)
  // o alto da folha é o mesmo das outras: aqui o que muda vai para o registro
  const head = {
    ...actions,
    patch: (_: SpiritNode, p: Partial<SpiritNode>) => {
      const { title, favorite, look, icon, color } = p
      put({ ...(title !== undefined && { title }), ...(favorite !== undefined && { favorite }), ...((look || icon !== undefined || color !== undefined) && { data: { ...r.data, ...(look && { look }), ...(icon !== undefined && { icon }), ...(color !== undefined && { color }) } }) })
    },
    removeTree: () => actions.removeRecord(r),
  } as SpiritActions
  const pickMethod = (id: string) => {
    const pos = data.byId.get(id)?.meta.positions
    const empty = !r.cards.some((c) => c.cardId || c.note)
    put({ nodeId: id || null, ...(Array.isArray(pos) && empty && { cards: pos.map((p, k) => ({ id: newId().slice(0, 8), position: str(p) || `Posição ${k + 1}`, cardId: null, note: '' })) }) })
  }
  const save = useCallback(
    (blocks: NoteBlock[]) => actions.patchRecord(r.id, { data: { ...r.data, texto: blocks } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [r],
  )
  const [blocks, setBlocks] = useAutosave<NoteBlock[]>(Array.isArray(r.data.texto) ? (r.data.texto as NoteBlock[]) : NONE, save, 700)
  return (
    <>
      <article className="sb-sheet" aria-label={leaf.title} style={{ '--c': leaf.color } as CSSProperties}>
        <SheetHead alone n={leaf} actions={head} onEdit={() => undefined} onOpen={onOpen} onGone={onGone}>
          <div className="pg-props" role="group" aria-label="Propriedades da tiragem">
            <Row Ico={CalendarDays} name="Data">
              <input type="date" className="ntb-in" aria-label="Data" value={r.date ?? ''} onChange={(e) => put({ date: e.target.value || null })} />
            </Row>
            <Row Ico={Clock} name="Horário">
              <input type="time" className="ntb-in" aria-label="Horário" value={r.time ?? ''} onChange={(e) => put({ time: e.target.value || null })} />
            </Row>
            <Row Ico={Layers} name="Tipo de tiragem">
              <select className="pg-status" aria-label="Tipo de tiragem" value={r.nodeId ?? ''} onChange={(e) => pickMethod(e.target.value)} style={{ '--t': leaf.color } as CSSProperties}>
                <option value="">Livre</option>
                {methods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </Row>
            <Row Ico={MessageCircleQuestion} name="Pergunta">
              <AutoText key={`p-${r.id}`} label="Pergunta" placeholder="o que você perguntou" value={str(r.data.pergunta)} max={4000} onSave={(pergunta) => note({ pergunta })} />
            </Row>
          </div>
        </SheetHead>
        <div className="sh-body">
          <section aria-label="Cartas" className="rd-cards">
            <Heading title="Cartas" count={r.cards.length || undefined}>
              <Button size="sm" variant="secondary" onClick={() => put({ cards: [...r.cards, { id: newId().slice(0, 8), position: '', cardId: null, note: '' }] })}>
                <Plus aria-hidden /> Carta
              </Button>
            </Heading>
            <ul>
              {r.cards.map((c, k) => {
                const n = data.byId.get(c.cardId ?? '')
                return (
                  <li key={c.id}>
                    <AutoText single className="rd-pos" label={`Posição ${k + 1}`} placeholder={`posição ${k + 1}`} value={c.position} max={200} onSave={(position) => setCard(c.id, { position })} />
                    <button type="button" className={c.reversed ? 'rd-img is-inv' : 'rd-img'} disabled={!n} aria-label={n ? `Abrir ${n.title}` : `Posição ${k + 1} sem carta`} onClick={() => n && onOpen(n)}>
                      {n ? (n.image || cardArt(n) ? <CardImg n={n} /> : <b>{n.title}</b>) : <span>?</span>}
                    </button>
                    <select className="rd-pick" aria-label={`Carta ${k + 1}`} value={c.cardId ?? ''} onChange={(e) => setCard(c.id, { cardId: e.target.value || null })}>
                      <option value="">Escolher a carta</option>
                      {cards.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title}
                        </option>
                      ))}
                    </select>
                    {deck === 'taro' && n && (
                      <label className="rd-inv">
                        <input type="checkbox" checked={!!c.reversed} onChange={(e) => setCard(c.id, { reversed: e.target.checked })} /> invertida
                      </label>
                    )}
                    <AutoText className="rd-note" label={`O que a carta ${k + 1} diz`} placeholder="o que ela diz aqui" value={c.note} max={8000} onSave={(v) => setCard(c.id, { note: v })} />
                    <button type="button" className="icon-btn icon-btn-sm rd-x" aria-label={`Tirar a carta ${k + 1}`} onClick={() => put({ cards: r.cards.filter((x) => x.id !== c.id) })}>
                      <X aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
          {TEXTS.map(([k, label]) => (
            <section key={k} className="rd-text">
              <h2>{label}</h2>
              <AutoText key={r.id} label={label} placeholder="escreva aqui" value={str(r.data[k])} max={40000} onSave={(v) => note({ [k]: v })} />
            </section>
          ))}
          <section aria-label="Texto" className="sp-body">
            <NoteEditor blocks={blocks} onChange={setBlocks} label="Texto" />
          </section>
          <PhotoField label="Fotos da tiragem" value={r.photos} onChange={(photos) => put({ photos })} folder={PHOTOS} max={24} />
        </div>
      </article>
      <nav className="sb-turn" aria-label="Virar a página">
        {all[i - 1] ? <button type="button" onClick={() => onTurn(all[i - 1]!.id)}>‹ {all[i - 1]!.title || 'Tiragem'}</button> : <span />}
        {all[i + 1] && <button type="button" onClick={() => onTurn(all[i + 1]!.id)}>{all[i + 1]!.title || 'Tiragem'} ›</button>}
      </nav>
    </>
  )
}

const Row = ({ Ico, name, children }: { Ico: typeof Clock; name: string; children: React.ReactNode }) => (
  <div className="pg-prop">
    <span className="pg-prop-k">
      <Ico aria-hidden /> <span>{name}</span>
    </span>
    {children}
  </div>
)
