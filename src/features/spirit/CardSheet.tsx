import { useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, Cloud, Minus, Plus, Sun, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { hasIcon, Icon } from '@/design-system/icons/Icon'
import { cardArt, cardAsks, fieldOf, layoutOf, marksOf, MEANING_GROUPS, newGroup, newMeaning, positionsOf, readingOf, spreadHow, spreadRead, SUIT_LOOK, suitOf, withField, type MeaningGroup, type Spot } from '@/domain/cards'
import type { SpiritNode } from '@/domain/entities'
import { colorOfWord } from '@/domain/sheet'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { Binder, SheetBlocks, SwapImage } from './Binder'
import { CardImg } from './CardImg'
import type { SpiritActions, SpiritData } from './data'
import { RecordList } from './NodeView'
import type { RecordDraft } from './RecordDialog'
import { StudyState } from './StudyBoard'
import { AutoText, FavHeart } from './ui'
import { newId } from '@/lib/id'

export type Deck = 'taro' | 'cigano'
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI']
export const numberOf = (n: SpiritNode) => (typeof n.meta.n === 'number' ? (n.meta.arcano === 'maior' ? (ROMAN[n.meta.n] ?? String(n.meta.n)) : String(n.meta.n)) : '')
const colorOfCard = (n: SpiritNode) => SUIT_LOOK[suitOf(n) ?? '']?.color ?? (n.book === 'cigano' ? '#5d6cae' : '#8a63bd')
const strs = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : [])

/** Os Significados do baralho: grupos do que observar no desenho, com as palavras dela. */
export function useMeanings(deck: Deck) {
  const pref = usePreference<{ groups: MeaningGroup[] }>(`${deck}-significados`, { groups: MEANING_GROUPS[deck] })
  return { groups: pref.value.groups, save: (groups: MeaningGroup[]) => pref.save({ groups }) }
}

const CARD_TABS = [{ id: 'significado', label: 'Significado' }, { id: 'invertida', label: 'Em pé e invertida' }, { id: 'simbolos', label: 'Símbolos' }, { id: 'interpretacao', label: 'Minha interpretação' }] as const
type CardTab = (typeof CARD_TABS)[number]['id']
/** O que já tinha na ficha antiga e não tem lugar próprio nas abas. */
const EXTRA = ['simbolismo', 'associacoes', 'combinacoes']

interface SheetProps { n: SpiritNode; data: SpiritData; actions: SpiritActions; tab: string | undefined; onTab: (t: string) => void; onBack: () => void; back: string; onFull: () => void; foot: React.ReactNode }

export function CardSheet({ n, actions, tab: raw, onTab, onBack, back, onFull, onMeanings, foot }: SheetProps & { onMeanings: () => void }) {
  const tab = (CARD_TABS.find((t) => t.id === raw)?.id ?? 'significado') as CardTab
  const deck = n.book as Deck
  const meta = (p: Record<string, unknown>) => actions.patch(n, { meta: { ...n.meta, ...p } })
  const field = (id: string, label: string, placeholder: string, className = 'shb-text') => <AutoText className={className} label={label} placeholder={placeholder} value={fieldOf(n, id)} onSave={(v) => actions.patch(n, { fields: withField(n, id, label, v) })} />
  const words = strs(n.meta.palavras)
  const extra = n.fields.filter((f) => (EXTRA.includes(f.id) || !KNOWN.includes(f.id)) && f.type !== 'fotos' && f.value.trim())
  const major = n.meta.arcano === 'maior'
  const left = (
    <>
      <div className="card-arc">
        {n.image || cardArt(n) ? <CardImg n={n} alt={n.title} /> : <span className="card-no">{numberOf(n) || '✦'}</span>}
        <SwapImage name={n.title} own={!!n.image} onChange={(image) => actions.patch(n, { image })} />
      </div>
      <span className="card-num">{numberOf(n)}</span>
      <h1 className="bnd-title">
        <AutoText single label="Nome" value={n.title} max={300} onSave={(v) => v.trim() && actions.patch(n, { title: v.trim() })} />
      </h1>
      <Words words={words} onChange={(palavras) => meta({ palavras })} />
      {field('significado-resumido', 'Significado resumido', 'o significado básico, em uma ou duas linhas', 'bnd-sum')}
      <dl className="bnd-dl">
        {deck === 'taro' && (
          <>
            <dt>{major ? 'Caminho' : 'Naipe'}</dt>
            <dd>{major ? <AutoText single label="Caminho" placeholder="escreva" value={typeof n.meta.caminho === 'string' ? n.meta.caminho : ''} max={200} onSave={(v) => meta({ caminho: v.trim() || undefined })} /> : suitOf(n)}</dd>
          </>
        )}
        <dt>Número</dt>
        <dd>{typeof n.meta.n === 'number' ? n.meta.n : '—'}</dd>
      </dl>
    </>
  )
  return (
    <>
      <div className="bnd-top">
        <button type="button" className="chip" onClick={onBack}>
          <ArrowLeft aria-hidden /> {back}
        </button>
        <span className="ml-auto flex items-center gap-2">
          <StudyState n={n} actions={actions} look="state" />
          <FavHeart on={n.favorite} label={n.title} onChange={(favorite) => actions.patch(n, { favorite })} />
        </span>
      </div>
      <Binder dark color={colorOfCard(n)} label={n.title} left={left} tabs={[...CARD_TABS]} tab={tab} onTab={onTab} foot={foot}>
        {tab === 'significado' ? (
          <div className="card-page">
            <div className="card-quo">
              <AutoText label="Frase de destaque" placeholder="a frase de destaque" value={typeof n.meta.frase === 'string' ? n.meta.frase : ''} onSave={(frase) => meta({ frase })} />
            </div>
            <div className="card-two">
              <section style={{ '--k': '#2f7a55' } as CSSProperties}>
                <h3><Sun aria-hidden /> Aspectos positivos</h3>
                {field('aspectos-positivos', 'Aspectos positivos', 'escreva aqui')}
              </section>
              <section style={{ '--k': '#a03d5c' } as CSSProperties}>
                <h3><Cloud aria-hidden /> Aspectos negativos</h3>
                {field('aspectos-negativos', 'Aspectos negativos', 'escreva aqui')}
              </section>
            </div>
            {field('significado-detalhado', 'Significado detalhado', 'o que a carta conta')}
            {extra.map((f) => (
              <section key={f.id}>
                <h3>{f.label}</h3>
                {field(f.id, f.label, 'escreva aqui')}
              </section>
            ))}
            <button type="button" className="chip" onClick={onFull}>
              Ver a página inteira <ArrowUpRight aria-hidden />
            </button>
          </div>
        ) : tab === 'invertida' ? (
          <div className="card-page">
            <div className="card-two">
              <section style={{ '--k': '#5b45a0' } as CSSProperties}>
                <h3><ArrowUp aria-hidden /> Em pé</h3>
                {field('significado-normal', 'Significado normal', 'escreva aqui')}
              </section>
              <section style={{ '--k': '#8a4a78' } as CSSProperties}>
                <h3><ArrowDown aria-hidden /> Invertida</h3>
                {field('significado-invertido', 'Significado invertido', 'escreva aqui')}
              </section>
            </div>
            <SheetBlocks key={n.id} blocks={cardAsks(n)} kinds={['texto']} addLabel={{ texto: 'Pergunta' }} onChange={(perguntas) => meta({ perguntas })} />
          </div>
        ) : tab === 'simbolos' ? (
          <CardSymbols n={n} actions={actions} deck={deck} onMeanings={onMeanings} />
        ) : (
          field('anotacoes', 'Anotações', 'O que eu percebo nesta carta')
        )}
      </Binder>
    </>
  )
}
const KNOWN = ['significado-resumido', 'significado-detalhado', 'significado-normal', 'significado-invertido', 'aspectos-positivos', 'aspectos-negativos', 'anotacoes']

/** As palavras-chave, em cápsulas claras na capa da folha. */
function Words({ words, onChange }: { words: string[]; onChange: (w: string[]) => void }) {
  const [v, setV] = useState('')
  const add = () => {
    const more = v.split(',').map((x) => x.trim()).filter((x) => x && !words.includes(x))
    if (more.length) onChange([...words, ...more])
    setV('')
  }
  return (
    <div className="card-words">
      {words.map((w) => (
        <span key={w}>
          {w}
          <button type="button" aria-label={`Tirar ${w}`} onClick={() => onChange(words.filter((x) => x !== w))}>
            <X aria-hidden />
          </button>
        </span>
      ))}
      <input value={v} aria-label="Nova palavra-chave" placeholder="+ palavra" maxLength={120} onChange={(e) => setV(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
    </div>
  )
}

/** Marcar o que aparece no desenho: o significado vem junto, com o link para mudar em Significados. */
function CardSymbols({ n, actions, deck, onMeanings }: { n: SpiritNode; actions: SpiritActions; deck: Deck; onMeanings: () => void }) {
  const { groups } = useMeanings(deck)
  const marks = marksOf(n)
  const set = (simbolos: string[]) => actions.patch(n, { meta: { ...n.meta, simbolos } })
  const reading = readingOf(groups, marks)
  return (
    <div className="card-page">
      <p className="shb-hint">Marque o que aparece na carta e o significado vem junto.</p>
      {groups.map((g) => (
        <section key={g.id} className="sym" style={{ '--c': g.color } as CSSProperties} aria-label={g.title}>
          <span className="sym-i">{hasIcon(g.icon) && <Icon name={g.icon} aria-hidden />}</span>
          <div>
            <h3>{g.title}</h3>
            <div className="caps">
              {g.items.map((x) => {
                const c = colorOfWord(x.t)
                return (
                  <button key={x.id} type="button" className="sym-chip" aria-pressed={marks.includes(x.id)} onClick={() => set(marks.includes(x.id) ? marks.filter((m) => m !== x.id) : [...marks, x.id])}>
                    {c && <i style={{ background: c }} aria-hidden />} {x.t}
                  </button>
                )
              })}
              {!g.items.length && <small className="text-muted">Ainda sem significados neste grupo.</small>}
            </div>
            {g.items.filter((x) => marks.includes(x.id)).map((x) => (
              <p key={x.id} className="sym-m">
                <b>{x.t}:</b> {x.m || 'sem significado escrito ainda.'}
              </p>
            ))}
          </div>
        </section>
      ))}
      <button type="button" className="chip self-start" onClick={onMeanings}>
        Ver e mudar em Significados <ArrowUpRight aria-hidden />
      </button>
      {reading && (
        <section className="sym-all" aria-label="O que o desenho está dizendo">
          <h3>O que o desenho está dizendo</h3>
          <p>{reading}</p>
          <button
            type="button"
            className="chip"
            onClick={() => {
              const cur = fieldOf(n, 'anotacoes')
              if (cur.includes(reading)) return toast({ message: 'Já está na sua interpretação.' })
              actions.patch(n, { fields: withField(n, 'anotacoes', 'Anotações', [cur, reading].filter(Boolean).join('\n\n')) })
              toast({ message: 'Copiado para a sua interpretação.' })
            }}
          >
            Levar para a minha interpretação
          </button>
        </section>
      )}
    </div>
  )
}

/* ---------- Significados ---------- */

export function Meanings({ deck }: { deck: Deck }) {
  const { groups, save } = useMeanings(deck)
  const put = (id: string, p: Partial<MeaningGroup>) => save(groups.map((g) => (g.id === id ? { ...g, ...p } : g)))
  const drop = (next: MeaningGroup[], message: string) => (save(next), toast({ message, action: { label: 'Desfazer', onClick: () => save(groups) } }))
  return (
    <section aria-label="Significados" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="shb-hint">O que observar em cada desenho. Tudo aqui dá para mudar.</p>
        <Button className="ml-auto" onClick={() => save([...groups, newGroup('Novo grupo', groups.length)])}>
          <Plus aria-hidden /> Grupo
        </Button>
      </div>
      <div className="mng">
        {groups.map((g) => (
          <article key={g.id} style={{ '--c': g.color } as CSSProperties} aria-label={g.title}>
            <header>
              {hasIcon(g.icon) && <Icon name={g.icon} aria-hidden />}
              <AutoText single label="Nome do grupo" value={g.title} max={200} onSave={(v) => v.trim() && put(g.id, { title: v.trim() })} />
              <button type="button" aria-label={`Tirar o grupo ${g.title}`} onClick={() => drop(groups.filter((x) => x.id !== g.id), `“${g.title}” saiu.`)}>
                <X aria-hidden />
              </button>
            </header>
            <ul>
              {g.items.map((x) => {
                const c = colorOfWord(x.t)
                const set = (p: Partial<typeof x>) => put(g.id, { items: g.items.map((y) => (y.id === x.id ? { ...y, ...p } : y)) })
                return (
                  <li key={x.id}>
                    <b>
                      {c && <i style={{ background: c }} aria-hidden />}
                      <AutoText single label="O que aparece" value={x.t} max={200} onSave={(v) => v.trim() && set({ t: v.trim() })} />
                      <button type="button" className="icon-btn icon-btn-sm st-pen" aria-label={`Tirar ${x.t}`} onClick={() => drop(groups.map((y) => (y.id === g.id ? { ...y, items: y.items.filter((z) => z.id !== x.id) } : y)), `“${x.t}” saiu.`)}>
                        <X aria-hidden />
                      </button>
                    </b>
                    <AutoText className="shb-text" label={`Significado de ${x.t}`} placeholder="o que significa" value={x.m} max={4000} onSave={(m) => set({ m })} />
                  </li>
                )
              })}
            </ul>
            <AddMeaning label={g.title} onAdd={(t) => put(g.id, { items: [...g.items, ...t.split(',').filter((y) => y.trim()).map(newMeaning)] })} />
          </article>
        ))}
      </div>
    </section>
  )
}
function AddMeaning({ label, onAdd }: { label: string; onAdd: (t: string) => void }) {
  const [v, setV] = useState('')
  return (
    <form className="shb-add" onSubmit={(e) => (e.preventDefault(), v.trim() && onAdd(v), setV(''))}>
      <input value={v} aria-label={`Novo significado em ${label}`} placeholder="o que aparece no desenho" maxLength={400} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="icon-btn icon-btn-sm" aria-label={`Pôr em ${label}`}>
        <Plus aria-hidden />
      </button>
    </form>
  )
}

/* ---------- Tipos de tiragem ---------- */

/** O desenho da mesa, com o lugar de cada carta. */
export function Table({ layout }: { layout: Spot[] }) {
  const c = layout.length
  const k = c > 7 ? 0.62 : c > 4 ? 0.8 : 1.25
  const [w, h] = [26 * k, 42 * k]
  return (
    <svg className="spread" viewBox="0 0 240 150" aria-hidden="true">
      {layout.map(([x, y], i) => {
        const cx = 120 + x * (c > 7 ? 37 : c < 4 ? 46 : 42)
        const cy = 75 + y * (c > 7 ? 34 : 38)
        const over = layout.findIndex(([a, b]) => a === x && b === y) < i
        return (
          <g key={i} transform={over ? `rotate(90 ${cx} ${cy})` : undefined}>
            <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={3.5} />
            <text x={cx} y={cy + 4 * k} fontSize={13 * k + 1}>
              {i + 1}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

const SPREAD_TABS = [{ id: 'fazer', label: 'Como fazer' }, { id: 'posicoes', label: 'As posições' }, { id: 'ler', label: 'Como interpretar' }, { id: 'interpretacao', label: 'Minha interpretação' }] as const

export function Spreads({ deck, data, actions, onOpen, onDraft }: { deck: Deck; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; onDraft: (d: RecordDraft) => void }) {
  const list = data.of('metodo', deck)
  return (
    <section aria-label="Tipos de tiragem" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="shb-hint">Como se faz e como se lê cada uma. As suas tiragens ficam no Livro das Sombras.</p>
        <span className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={() => onDraft({ kind: 'tiragem', area: deck })}>
            Registrar uma tiragem
          </Button>
          <Button onClick={() => onOpen({ id: actions.add({ book: deck, kind: 'metodo', title: 'Nova tiragem', meta: { positions: ['', '', ''] } }), book: deck } as SpiritNode)}>
            <Plus aria-hidden /> Tipo de tiragem
          </Button>
        </span>
      </div>
      <div className="spreads">
        {list.map((m) => (
          <button key={m.id} type="button" onClick={() => onOpen(m)}>
            <Table layout={layoutOf(m)} />
            <span>
              <b>{m.title}</b>
              <small>{positionsOf(m).length === 1 ? '1 carta' : `${positionsOf(m).length} cartas`}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function SpreadSheet({ n, data, actions, tab: raw, onTab, onBack, back, onFull, foot, onDraft, onRecord }: SheetProps & { onDraft: (d: RecordDraft) => void; onRecord: (id: string) => void }) {
  const tab = SPREAD_TABS.find((t) => t.id === raw)?.id ?? 'fazer'
  const pos = positionsOf(n)
  const meta = (p: Record<string, unknown>) => actions.patch(n, { meta: { ...n.meta, ...p } })
  const recs = data.records.filter((r) => r.nodeId === n.id).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const left = (
    <>
      <div className="spread-top">
        <Table layout={layoutOf(n)} />
      </div>
      <h1 className="bnd-title">
        <AutoText single label="Nome" value={n.title} max={300} onSave={(v) => v.trim() && actions.patch(n, { title: v.trim() })} />
      </h1>
      <dl className="bnd-dl">
        <dt>Cartas</dt>
        <dd className="flex items-center gap-2">
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Uma carta a menos" disabled={pos.length < 2} onClick={() => meta({ positions: pos.slice(0, -1) })}>
            <Minus aria-hidden />
          </button>
          {pos.length}
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Uma carta a mais" disabled={pos.length > 29} onClick={() => meta({ positions: [...pos, ''] })}>
            <Plus aria-hidden />
          </button>
        </dd>
        <dt>Bom para</dt>
        <dd>
          <AutoText label="Bom para" placeholder="escreva" value={n.summary ?? ''} max={8000} onSave={(v) => actions.patch(n, { summary: v.trim() || null })} />
        </dd>
      </dl>
      <div className="bnd-links">
        <button type="button" className="chip" onClick={() => onDraft({ kind: 'tiragem', area: n.book, nodeId: n.id, title: '', cards: pos.map((p, i) => ({ id: newId().slice(0, 8), position: p || `Posição ${i + 1}`, cardId: null, note: '' })) })}>
          <Plus aria-hidden /> Registrar uma
        </button>
      </div>
    </>
  )
  return (
    <>
      <div className="bnd-top">
        <button type="button" className="chip" onClick={onBack}>
          <ArrowLeft aria-hidden /> {back}
        </button>
        <span className="ml-auto flex items-center gap-2">
          <StudyState n={n} actions={actions} look="state" />
          <FavHeart on={n.favorite} label={n.title} onChange={(favorite) => actions.patch(n, { favorite })} />
        </span>
      </div>
      <Binder dark color="#7a62b4" label={n.title} left={left} tabs={[...SPREAD_TABS]} tab={tab} onTab={onTab} foot={foot}>
        {tab === 'fazer' ? (
          <div className="card-page">
            <SheetBlocks key={n.id} blocks={spreadHow(n)} kinds={['texto', 'lista']} addLabel={{ texto: 'Pergunta', lista: 'Lista' }} onChange={(como) => meta({ como })} />
            <button type="button" className="chip" onClick={onFull}>
              Ver a página inteira <ArrowUpRight aria-hidden />
            </button>
          </div>
        ) : tab === 'posicoes' ? (
          <ol className="spots">
            {pos.map((p, i) => (
              <li key={i}>
                <span>{i + 1}</span>
                <AutoText className={cn('shb-text')} label={`Posição ${i + 1}`} placeholder={`a posição ${i + 1} fala de…`} value={p} max={200} onSave={(v) => meta({ positions: pos.map((x, j) => (j === i ? v.trim() : x)) })} />
              </li>
            ))}
          </ol>
        ) : tab === 'ler' ? (
          <SheetBlocks key={n.id} blocks={spreadRead(n)} kinds={['texto']} addLabel={{ texto: 'Pergunta' }} onChange={(ler) => meta({ ler })} />
        ) : (
          <div className="card-page">
            <AutoText className="shb-text" label="Minha interpretação" placeholder="O que eu penso sobre esta tiragem" value={fieldOf(n, 'interpretacao')} onSave={(v) => actions.patch(n, { fields: withField(n, 'interpretacao', 'Minha interpretação', v) })} />
            {recs.length > 0 && (
              <section>
                <h3>As que eu já fiz</h3>
                <RecordList recs={recs} onOpen={(r) => onRecord(r.id)} />
              </section>
            )}
          </div>
        )}
      </Binder>
    </>
  )
}
