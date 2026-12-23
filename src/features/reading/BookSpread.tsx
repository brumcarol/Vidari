import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ChevronLeft, ChevronRight, ListChecks, Pencil, Plus, Quote, Repeat, Settings2, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { BOOK_STATUSES, type Book, type BookStatus, type ReadingEntry, type Review } from '@/domain/entities'
import { BOOK_STATUS_LABELS, bookStatusPatch } from '@/domain/books'
import { currentReadingNumber } from '@/domain/journal'
import { CUSTOM_PREFIX, stepsFor } from '@/domain/review-questions'
import { findReview } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { HardBook } from '../books/HardBook'
import { useCoverColor } from '../books/Spine'
import { EntryDialog, type EntryTarget } from '../books/ReadingDiary'
import { StarInput } from '../watch/parts'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { Entries, Quotes, Readings } from './BookArea'
import { quotesOf } from './data'
import { CUSTOM, FIELD_CATALOG, useCriteria, useCustomValues, useFields, type Criterion } from './prefs'

type T = 'list' | 'cards' | 'history'
const OPTIONS: ViewOption<T>[] = [
  { id: 'list', label: 'Registros', icon: ListChecks },
  { id: 'cards', label: 'Frases', icon: Quote },
  { id: 'history', label: 'Releituras', icon: Repeat },
]
const ALL: T[] = OPTIONS.map((o) => o.id)

/** Um pedaço da avaliação numa folha: o título da etapa, as estrelinhas ligadas a ela e as respostas. */
type Block = { key: string; title?: string; q?: string; a?: string; stars?: Criterion[]; /** a página da frase guardada */ page?: string | null }
/** Quantas letras cabem, mais ou menos, numa folha do livro aberto. */
const LEAF = 1500

/** A avaliação completa em blocos, na ordem das etapas; as estrelinhas aparecem junto da parte que falam dela. */
function reviewBlocks(r: Review | null, criteria: Criterion[]): Block[] {
  if (!r) return []
  const out: Block[] = []
  const used = new Set<string>()
  const starsFor = (ids: string[]) => {
    const list = criteria.filter((c) => c.id !== 'geral' && ids.includes(c.id) && !used.has(c.id))
    for (const c of list) used.add(c.id)
    return list.length ? list : undefined
  }
  for (const s of stepsFor('livro')) {
    const qa = s.questions.filter((q) => (q.type === 'feelings' ? r.feelings.length > 0 : ['short', 'long', 'choice', 'multi'].includes(q.type) && !!r.answers[q.id]?.trim()))
    if (!qa.length) continue
    out.push({ key: `s:${s.key}`, title: s.label, stars: starsFor([s.key]) })
    for (const q of qa) out.push({ key: q.id, q: q.label, a: q.type === 'feelings' ? r.feelings.join(', ') : r.answers[q.id]!, stars: starsFor([q.id]) })
  }
  const mine = Object.entries(r.answers).filter(([k, v]) => k.startsWith(CUSTOM_PREFIX) && v.trim())
  if (mine.length) {
    out.push({ key: 's:mine', title: 'As minhas perguntas' })
    for (const [k, v] of mine) out.push({ key: k, q: k.slice(CUSTOM_PREFIX.length), a: v })
  }
  return out
}

/** Divide os blocos em folhas (uma resposta muito longa continua na folha seguinte). */
function toLeaves(blocks: Block[]): Block[][] {
  const leaves: Block[][] = []
  let cur: Block[] = []
  let size = 0
  const push = () => {
    if (cur.length) leaves.push(cur)
    cur = []
    size = 0
  }
  for (const b of blocks) {
    const cost = (b.a?.length ?? 0) + (b.title ? 90 : 60) + (b.stars?.length ?? 0) * 45
    if (b.a && b.a.length > LEAF) {
      // resposta enorme: corta em pedaços pelas frases
      let rest = b.a
      let first = true
      while (rest.length) {
        const room = Math.max(300, LEAF - size - 60)
        let cut = rest.length <= room ? rest.length : rest.lastIndexOf(' ', room)
        if (cut < 100) cut = Math.min(rest.length, room)
        cur.push({ ...b, key: `${b.key}:${rest.length}`, q: first ? b.q : `${b.q} (continuação)`, a: rest.slice(0, cut).trim(), stars: first ? b.stars : undefined })
        size += cut + 60
        rest = rest.slice(cut)
        first = false
        if (rest.length) push()
      }
      continue
    }
    if (size + cost > LEAF && cur.length) push()
    cur.push(b)
    size += cost
  }
  push()
  return leaves
}

/** A página de um livro no Diário de leitura: o caderno aberto (capa, dados e estrelinhas | a avaliação) e, embaixo, registros, frases e releituras. */
export function BookDiaryPage({ book, entries, onBack, backLabel = 'Diário de leitura', compact }: { book: Book; entries: ReadingEntry[]; onBack?: () => void; backLabel?: string; /** paginazinha: só o caderno, numa coluna */ compact?: boolean }) {
  const reviews = useCollection('reviews').data ?? []
  const genresQ = useCollection('genres').data
  const update = useUpdate('books')
  const insertReview = useInsert('reviews')
  const updateReview = useUpdate('reviews')
  const today = todayISO()
  const views = usePageViews<T>('diario-leitura-caderno', 'books', OPTIONS, ALL)
  const [tab, setTab] = useState<T | null>(null)
  const cur = tab && views.enabled.includes(tab) ? tab : views.enabled[0]!
  const [target, setTarget] = useState<EntryTarget | null>(null)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const [editing, setEditing] = useState<'fields' | 'criteria' | null>(null)
  const [spread, setSpread] = useState(0)
  const criteria = useCriteria()
  const fields = useFields()
  const custom = useCustomValues(book.id)
  const patch = (p: Partial<Book>) => update.mutate({ id: book.id, patch: p })
  const review = findReview(reviews, { targetType: 'livro', targetId: book.id })
  const coverColor = useCoverColor(book.cover)
  const bc = coverColor ?? book.spine.color ?? '#4a3566'
  const genreNames = useMemo(() => new Map((genresQ ?? []).map((g) => [g.id, g.name])), [genresQ])
  const write = () => setWriter({ ref: { targetType: 'livro', targetId: book.id }, label: book.title, kindLabel: 'Livro', poster: book.cover, finishedOn: book.finishedOn, ratingBookId: book.id })
  const n = currentReadingNumber(book)
  const reread = () => {
    if (!window.confirm(`Começar a ${n + 1}ª leitura de “${book.title}”? A leitura que terminou fica guardada em Releituras, com os registros dela.`)) return
    const log = book.readLog ?? []
    const done = book.finishedOn && !log.some((r) => r.date === book.finishedOn) ? [...log, { id: newId().slice(0, 8), date: book.finishedOn, withWhom: null, note: null }] : log
    patch({ readLog: done.sort((a, b) => a.date.localeCompare(b.date)), status: 'lendo', startedOn: today, finishedOn: null, currentPage: 0 })
    toast({ message: `${n + 1}ª leitura começada. Bons registros!` })
  }
  /** Uma estrelinha: “Geral” é a nota do livro; as outras, as notas por aspecto da avaliação (cria a avaliação como começada, se ainda não houver). */
  const rate = (id: string, v: number | null) => {
    if (id === 'geral') {
      patch({ rating: v })
      if (review) updateReview.mutate({ id: review.id, patch: { rating: v } })
      return
    }
    const aspects = { ...(review?.aspects ?? {}) }
    if (v == null) delete aspects[id]
    else aspects[id] = v
    if (review) updateReview.mutate({ id: review.id, patch: { aspects } })
    else insertReview.mutate({ targetType: 'livro', targetId: book.id, season: null, episode: null, status: 'rascunho', rating: book.rating ?? null, feelings: [], answers: {}, aspects, links: [], finishedOn: book.finishedOn ?? null })
  }
  const valueOf = (id: string) => (id === 'geral' ? (book.rating ?? review?.rating ?? null) : (review?.aspects[id] ?? null))

  // depois da avaliação guiada, as frases guardadas (o começo sempre na folha seguinte)
  const written = toLeaves(reviewBlocks(review ?? null, criteria.list))
  const quotes = quotesOf(book, entries)
  const phrases = quotes.length ? toLeaves([{ key: 'f', title: 'Frases que guardei' }, ...quotes.map((x) => ({ key: `f:${x.key}`, a: `“${x.text}”`, page: x.page != null && x.page !== '' ? String(x.page) : '' }))]) : []
  const leaves = [...(written.length ? written : [[]]), ...phrases]
  // folha 1 = capa e dados; as outras, a avaliação. Cada “abertura” mostra duas folhas.
  const all = 1 + leaves.length
  const spreads = Math.ceil(all / 2)
  const at = Math.min(spread, spreads - 1)
  const leafAt = (i: number) => (i === 0 ? <InfoLeaf key="info" /> : <ReviewLeaf key={i} i={i} />)

  function InfoLeaf() {
    return (
      <section className="jn-leaf rdb-info" aria-label="O livro">
        <div className="rdb-top">
          <div className="rdb-cover">
            <HardBook book={book} color={bc} />
          </div>
          <div className="min-w-0">
            <h2 className="rdb-title">{book.title}</h2>
            <dl className="rdb-data">
              {fields.list.map((id) => {
                if (id.startsWith(CUSTOM)) {
                  const label = id.slice(CUSTOM.length)
                  return (
                    <div key={id}>
                      <dt>{label}</dt>
                      <dd>
                        <input className="rdb-custom" aria-label={label} defaultValue={custom.values[label] ?? ''} placeholder="escrever…" onBlur={(e) => e.target.value !== (custom.values[label] ?? '') && custom.set(label, e.target.value)} />
                      </dd>
                    </div>
                  )
                }
                const f = FIELD_CATALOG.find((x) => x.id === id)
                if (!f) return null
                const v = f.value(book, genreNames)
                return (
                  <div key={id}>
                    <dt>{f.label}</dt>
                    <dd className={cn(!v && 'is-empty')}>{v ?? '—'}</dd>
                  </div>
                )
              })}
            </dl>
            {!compact && (
              <button type="button" className="rdb-edit" onClick={() => setEditing('fields')}>
                <Settings2 aria-hidden /> Escolher os dados
              </button>
            )}
          </div>
        </div>
        <h3 className="rdb-h">Minhas notas</h3>
        <div className="rdb-stars" role="group" aria-label="Avaliação em estrelas">
          {criteria.list.map((c) => (
            <div key={c.id} className={cn('rdb-star', c.id === 'geral' && 'is-main')}>
              <span>{c.label}</span>
              <StarInput value={valueOf(c.id)} onChange={(v) => rate(c.id, v)} label={c.label} size="sm" />
            </div>
          ))}
        </div>
        {!compact && (
          <button type="button" className="rdb-edit" onClick={() => setEditing('criteria')}>
            <Settings2 aria-hidden /> Escolher as estrelinhas
          </button>
        )}
        <span className="jn-leaf-pn">1</span>
      </section>
    )
  }

  function ReviewLeaf({ i }: { i: number }) {
    const blocks = leaves[i - 1]?.length ? leaves[i - 1] : null
    const isPhrases = i > Math.max(1, written.length)
    return (
      <section className="jn-leaf rdb-review" aria-label={isPhrases ? `Frases que guardei, folha ${i}` : i === 1 ? 'Minha avaliação' : `Minha avaliação, folha ${i}`}>
        {i === 1 && (
          <div className="rdb-rhead">
            <h3 className="rdb-h">Minha avaliação</h3>
            {!compact && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={write}>
                <Pencil className="h-4 w-4" aria-hidden /> {!review ? 'Escrever' : review.status === 'rascunho' ? 'Continuar' : 'Editar'}
              </button>
            )}
          </div>
        )}
        {!blocks ? (
          <div className="rdb-empty">
            <p>{book.status === 'lido' ? 'Aqui vai o seu relato do livro, com as perguntas da avaliação completa: personagens, enredo, o mundo, os trechos, o final… Você pula o que quiser.' : 'Enquanto lê, vá registrando os trechos e as frases embaixo. A avaliação você escreve quando quiser: ela aparece aqui.'}</p>
            {!compact && (
              <button type="button" className="btn btn-primary btn-sm" onClick={write}>
                Escrever minha avaliação
              </button>
            )}
          </div>
        ) : (
          blocks.map((b) =>
            b.title ? (
              <div key={b.key} className="rdb-step">
                <h3>{b.title}</h3>
                {b.stars?.map((c) => (
                  <span key={c.id} className="rdb-inline-star">
                    {c.label} <StarInput value={valueOf(c.id)} onChange={(v) => rate(c.id, v)} label={`${c.label} (na avaliação)`} size="sm" />
                  </span>
                ))}
              </div>
            ) : b.page !== undefined ? (
              <blockquote key={b.key} className="rdb-phrase">
                {b.a}
                {b.page && <small>página {b.page}</small>}
              </blockquote>
            ) : (
              <p key={b.key} className="jn-leaf-qa">
                <span className="jn-leaf-q">
                  {b.q}
                  {b.stars?.map((c) => (
                    <span key={c.id} className="rdb-inline-star">
                      <StarInput value={valueOf(c.id)} onChange={(v) => rate(c.id, v)} label={`${c.label} (na avaliação)`} size="sm" />
                    </span>
                  ))}
                </span>
                {b.a}
              </p>
            ),
          )
        )}
        <span className="jn-leaf-pn">{i + 1}</span>
      </section>
    )
  }

  const pageIdx = compact ? [0, 1] : [at * 2, at * 2 + 1].filter((i) => i < all)
  return (
    <article className="rdb jn" style={{ '--bc': bc } as CSSProperties} aria-label={`Diário de leitura: ${book.title}`}>
      {!compact && (
        <div className="rdb-bar">
          {onBack && (
            <button type="button" className="jn-back" onClick={onBack}>
              <ArrowLeft aria-hidden /> {backLabel}
            </button>
          )}
          <span className="flex-1" />
          <select className="filter-pill rdb-status" aria-label="Status" value={book.status} onChange={(e) => patch(bookStatusPatch(book, e.target.value as BookStatus, today))}>
            {BOOK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {BOOK_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setTarget({ entry: null })}>
            <Plus className="h-4 w-4" aria-hidden /> Registro de leitura
          </button>
          {book.status === 'lido' && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={reread}>
              <Repeat className="h-4 w-4" aria-hidden /> Começar releitura
            </button>
          )}
          <Link to={'/biblioteca/livros' as never} search={{ b: book.id } as never} className="btn btn-ghost btn-sm">
            Na Biblioteca ›
          </Link>
        </div>
      )}
      <div className={cn('jn-spread rdb-spread', compact && 'is-compact')}>{pageIdx.map(leafAt)}</div>
      {!compact && spreads > 1 && (
        <div className="jn-nbbar rdb-flip" role="group" aria-label="Folhear a avaliação e as frases">
          <button type="button" className="jn-round" onClick={() => setSpread(at - 1)} disabled={at === 0} aria-label="Folhas anteriores">
            <ChevronLeft aria-hidden />
          </button>
          <span className="text-sm text-muted">
            folhas {at * 2 + 1}–{Math.min(all, at * 2 + 2)} de {all}
          </span>
          <button type="button" className="jn-round" onClick={() => setSpread(at + 1)} disabled={at >= spreads - 1} aria-label="Próximas folhas">
            <ChevronRight aria-hidden />
          </button>
        </div>
      )}
      {!compact && (
        <>
          <div className="rd-tabs-row">
            <ViewTabs options={OPTIONS} enabled={views.enabled} value={cur} onChange={setTab} label="Registros, frases e releituras" />
            <ViewsMenu pageLabel="o livro no Diário de leitura" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
          </div>
          <div className="rd-area-body">
            {cur === 'list' && <Entries book={book} entries={[...entries].filter((e) => !e.topic).sort((a, b) => b.date.localeCompare(a.date) || (b.page ?? 0) - (a.page ?? 0))} onEdit={setTarget} />}
            {cur === 'cards' && <Quotes book={book} entries={entries} patch={patch} onEditEntry={(e) => setTarget({ entry: e })} />}
            {cur === 'history' && <Readings book={book} entries={entries} patch={patch} onReread={reread} />}
          </div>
          <EntryDialog book={book} entries={entries} target={target} patch={patch} onClose={() => setTarget(null)} />
          <ReviewWriter target={writer} onClose={() => setWriter(null)} />
          {editing === 'criteria' && <CriteriaDialog list={criteria.list} onSave={criteria.save} onClose={() => setEditing(null)} />}
          {editing === 'fields' && <FieldsDialog list={fields.list} onSave={fields.save} onClose={() => setEditing(null)} />}
        </>
      )}
    </article>
  )
}

/** Escolher as estrelinhas: renomear, tirar, criar e mudar a ordem. Valem para todos os livros. */
function CriteriaDialog({ list, onSave, onClose }: { list: Criterion[]; onSave: (l: Criterion[]) => void; onClose: () => void }) {
  const [rows, setRows] = useState(list)
  const [name, setName] = useState('')
  const move = (i: number, d: -1 | 1) => {
    const r = [...rows]
    const [x] = r.splice(i, 1)
    r.splice(i + d, 0, x!)
    setRows(r)
  }
  const add = () => {
    const label = name.trim()
    if (!label) return
    setRows([...rows, { id: `c_${newId().slice(0, 6)}`, label }])
    setName('')
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="As estrelinhas" description="Valem para todos os livros do diário. “Geral” é a nota do livro.">
      <ol className="rdb-edit-list">
        {rows.map((c, i) => (
          <li key={c.id}>
            <input className="input input-sm" aria-label={`Nome: ${c.label}`} value={c.label} onChange={(e) => setRows(rows.map((x) => (x.id === c.id ? { ...x, label: e.target.value } : x)))} />
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${c.label}`} disabled={i === 0} onClick={() => move(i, -1)}>
              ↑
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${c.label}`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
              ↓
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${c.label}`} onClick={() => setRows(rows.filter((x) => x.id !== c.id))}>
              <Trash2 aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <input className="input input-sm flex-1" placeholder="Nova estrelinha (ex.: Romance)" aria-label="Nova estrelinha" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <button type="button" className="btn btn-sm" onClick={add}>
          <Plus className="h-4 w-4" aria-hidden /> Pôr
        </button>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary" onClick={() => (onSave(rows.filter((r) => r.label.trim()).map((r) => ({ ...r, label: r.label.trim() }))), onClose())}>
          Salvar
        </button>
      </div>
    </Dialog>
  )
}

/** Escolher os dados ao lado da capa: marcar os prontos, criar os seus e mudar a ordem. */
function FieldsDialog({ list, onSave, onClose }: { list: string[]; onSave: (l: string[]) => void; onClose: () => void }) {
  const [rows, setRows] = useState(list)
  const [name, setName] = useState('')
  const labelOf = (id: string) => (id.startsWith(CUSTOM) ? id.slice(CUSTOM.length) : (FIELD_CATALOG.find((f) => f.id === id)?.label ?? id))
  const move = (i: number, d: -1 | 1) => {
    const r = [...rows]
    const [x] = r.splice(i, 1)
    r.splice(i + d, 0, x!)
    setRows(r)
  }
  const add = () => {
    const label = name.trim()
    if (!label || rows.includes(CUSTOM + label)) return
    setRows([...rows, CUSTOM + label])
    setName('')
  }
  const off = FIELD_CATALOG.filter((f) => !rows.includes(f.id))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Os dados do livro" description="O que aparece ao lado da capa, em todos os livros do diário. Os que você criar, você escreve em cada livro.">
      <ol className="rdb-edit-list">
        {rows.map((id, i) => (
          <li key={id}>
            <span className="flex-1 text-sm">
              {labelOf(id)}
              {id.startsWith(CUSTOM) && <small className="text-muted"> (seu)</small>}
            </span>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${labelOf(id)}`} disabled={i === 0} onClick={() => move(i, -1)}>
              ↑
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${labelOf(id)}`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
              ↓
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${labelOf(id)}`} onClick={() => setRows(rows.filter((x) => x !== id))}>
              <Trash2 aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      {off.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pôr um dado pronto">
          {off.map((f) => (
            <button key={f.id} type="button" className="chip count-chip" onClick={() => setRows([...rows, f.id])}>
              + {f.label}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <input className="input input-sm flex-1" placeholder="Criar um dado (ex.: Onde comprei)" aria-label="Criar um dado" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <button type="button" className="btn btn-sm" onClick={add}>
          <Plus className="h-4 w-4" aria-hidden /> Criar
        </button>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary" onClick={() => (onSave(rows), onClose())}>
          Salvar
        </button>
      </div>
    </Dialog>
  )
}
