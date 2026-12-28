import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ChevronLeft, ChevronRight, Pencil, Plus, Repeat, Settings2, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { BOOK_STATUSES, type Book, type BookQuote, type BookStatus, type ReadingEntry, type Review } from '@/domain/entities'
import { daysBetween } from '@/domain/beauty'
import { BOOK_STATUS_LABELS, bookStatusPatch, readingPct } from '@/domain/books'
import { currentReadingNumber, MONTHS_SHORT } from '@/domain/journal'
import { CUSTOM_PREFIX, stepsFor } from '@/domain/review-questions'
import { findReview } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { useGrowing } from '../common/useGrowing'
import { cn } from '@/lib/cn'
import { Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { HardBook } from '../books/HardBook'
import { useCoverColor } from '../books/Spine'
import { EntryDialog, oldNotes, type EntryTarget } from '../books/ReadingDiary'
import { EntryDialog as QuoteDialog, type Entry } from '../watch/EntryDialog'
import { Photo } from '../explore/PhotoField'
import { StarInput, Stars } from '../watch/parts'
import { LinkChips } from '../reviews/MeLembra'
import { reviewStepCount, Writer, type WriterTarget } from '../watch/ReviewWriter'
import { hm, longDate, QUOTE_FIELDS, Readings } from './BookArea'
import { quotesOf, type AnyQuote } from './data'
import { CUSTOM, FIELD_CATALOG, useCriteria, useCustomValues, useFields, type Criterion } from './prefs'


/** “Li de 3 a 19 de dezembro de 2026”: o mês e o ano só se repetem quando mudam. */
const readingSpan = (a: string, b: string) => {
  const from = a === b ? '' : a.slice(0, 7) === b.slice(0, 7) ? String(Number(a.slice(8))) : a.slice(0, 4) === b.slice(0, 4) ? longDate(a).replace(/ de \d{4}$/, '') : longDate(a)
  return from ? `Li de ${from} a ${longDate(b)}` : `Li em ${longDate(b)}`
}

/** Um pedaço da avaliação numa folha: o título da etapa, as estrelinhas ligadas a ela e as respostas. */
type Block = { key: string; title?: string; q?: string; a?: string; stars?: Criterion[] }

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

const PAGES = ['Dia a dia', 'Avaliação', 'Frases', 'O livro'] as const
const [DIA, AV, FRASES, LIVRO] = [0, 1, 2, 3]
/** Onde cada livro abre: quem está lendo, no dia a dia (para registrar); os terminados, na avaliação. */
export const firstPage = (book: Pick<Book, 'status'>) => (book.status === 'lido' ? AV : DIA)
export const LAST_PAGE = LIVRO

/** Quem passa as páginas por fora (o fichário): depois da última página de um livro vem o próximo. */
export type BookPager = { page: number; onPage: (p: number) => void; label: string; onPrevBook?: () => void; onNextBook?: () => void }

/**
 * Um livro no Diário de leitura: a folha de cor com o livro à esquerda e as páginas à direita, com as divisórias do lado (27/12):
 * o dia a dia (os relatos de cada progresso), a avaliação, as frases (cada uma com o comentário dela) e os dados do livro.
 */
export function BookDiaryPage({ startWriting, onWriteOut, book, entries, onBack, backLabel = 'Diário de leitura', compact, pager }: { /** já abre escrevendo a avaliação */ startWriting?: boolean; /** na página do livro: só a avaliação pronta, igual aqui; escrever leva para o Diário de leitura */ onWriteOut?: () => void; book: Book; entries: ReadingEntry[]; onBack?: () => void; backLabel?: string; /** paginazinha: só o principal, sem editar */ compact?: boolean; pager?: BookPager }) {
  const reviews = useCollection('reviews').data ?? []
  const genresQ = useCollection('genres').data
  const update = useUpdate('books')
  const insertReview = useInsert('reviews')
  const updateReview = useUpdate('reviews')
  const today = todayISO()
  const growing = useGrowing()
  // quem está lendo cai direto no diário, para registrar; nos terminados, na avaliação
  const [own, setOwn] = useState(compact || startWriting || onWriteOut ? AV : firstPage(book))
  const at = onWriteOut ? AV : (pager?.page ?? own)
  const go = pager?.onPage ?? setOwn
  const [target, setTarget] = useState<EntryTarget | null>(null)
  const mine: WriterTarget = { ref: { targetType: 'livro', targetId: book.id }, label: book.title, kindLabel: 'Livro', poster: book.cover, finishedOn: book.finishedOn, ratingBookId: book.id, rating: book.rating }
  const [writer, setWriter] = useState<WriterTarget | null>(startWriting ? mine : null)
  const [editing, setEditing] = useState<'fields' | 'criteria' | null>(null)
  const criteria = useCriteria()
  const fields = useFields()
  const custom = useCustomValues(book.id)
  const patch = (p: Partial<Book>) => update.mutate({ id: book.id, patch: p })
  const review = findReview(reviews, { targetType: 'livro', targetId: book.id }) ?? null
  const coverColor = useCoverColor(book.cover)
  const bc = coverColor ?? book.spine.color ?? '#4a3566'
  const genreNames = useMemo(() => new Map((genresQ ?? []).map((g) => [g.id, g.name])), [genresQ])
  const [step, setStep] = useState(0)
  const steps = reviewStepCount('livro')
  const write = onWriteOut ?? (() => (setStep(0), setWriter(mine), go(AV)))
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
  const quotes = quotesOf(book, entries)
  // escrevendo, as setas passam as etapas da avaliação; depois da última vêm as frases
  const writing = at === AV && !!writer && !compact
  const prev = writing && step > 0 ? () => setStep(step - 1) : at > 0 ? () => go(at - 1) : pager?.onPrevBook
  const next = writing && step < steps - 1 ? () => setStep(step + 1) : at < LIVRO ? () => go(at + 1) : pager?.onNextBook
  const main = criteria.list.find((c) => c.id === 'geral')
  const general = valueOf('geral')
  const span = book.startedOn && book.finishedOn && book.finishedOn >= book.startedOn ? daysBetween(book.startedOn, book.finishedOn) + 1 : null
  const pct = readingPct(book)
  const data = (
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
        const v = f?.value(book, genreNames)
        // sem dado, sem linha: mostra só o que existe
        return f && v ? (
          <div key={id}>
            <dt>{f.label}</dt>
            <dd>{v}</dd>
          </div>
        ) : null
      })}
    </dl>
  )

  return (
    <article className={cn('rdb', compact && 'is-compact')} style={{ '--c': bc } as CSSProperties} aria-label={`Diário de leitura: ${book.title}`}>
      {!compact && !onWriteOut && (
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
      <div className="rdb-book">
      {!onWriteOut && (
        <div className="rdb-pages" role="tablist" aria-label="Páginas deste livro">
          {PAGES.map((p, i) => (
            <button key={p} type="button" role="tab" aria-selected={at === i} onClick={() => go(i)}>
              {p}
            </button>
          ))}
        </div>
      )}
      <div className={`rdiary rdb-open is-page-${at}`}>
        <aside className="rdiary-l">
          <div className="rdb-cover">
            <HardBook book={book} color={bc} />
          </div>
          <h2>{book.title}</h2>
          {main && (
            <div className="rdb-main">
              <StarInput value={general} onChange={(v) => rate('geral', v)} label={main.label} />
            </div>
          )}
          <div className="rdb-facts">
            {span ? <small>{`${readingSpan(book.startedOn!, book.finishedOn!)}, ${span} ${span === 1 ? 'dia' : 'dias'}`}</small> : book.startedOn && book.status === 'lendo' ? <small>Comecei em {longDate(book.startedOn)}</small> : null}
            {pct != null && book.status === 'lendo' && (
              <i className="rdb-log-bar" aria-hidden>
                <u style={{ width: `${pct}%` }} />
              </i>
            )}
            {book.pages ? <small>{[book.status === 'lendo' && book.currentPage ? `página ${book.currentPage} de ${book.pages}` : `${book.pages} páginas`, span ? `umas ${Math.max(1, Math.round(book.pages / span))} por dia` : null].filter(Boolean).join(', ')}</small> : null}
          </div>
          <div className="rdb-stars" role="group" aria-label="Avaliação em estrelas">
            {criteria.list
              .filter((c) => c.id !== 'geral' && (!compact || valueOf(c.id) != null))
              .map((c) => (
                <div key={c.id} className="rdb-star">
                  <span>{c.label}</span>
                  <StarInput value={valueOf(c.id)} onChange={(v) => rate(c.id, v)} label={c.label} size="sm" />
                </div>
              ))}
          </div>
          {!compact && (
            <div className="rdb-choose">
              <button type="button" className="rdb-edit" onClick={() => setEditing('criteria')}>
                <Settings2 aria-hidden /> Escolher as estrelinhas
              </button>
            </div>
          )}
        </aside>
        <div className="rdiary-r">
          <header>
            <h3 className="rdb-title">{PAGES[at]}</h3>
            {(!compact || onWriteOut) && at === AV && (
              <button type="button" className="btn btn-sm btn-secondary ml-auto" onClick={writing ? () => setWriter(null) : write}>
                <Pencil className="h-4 w-4" aria-hidden /> {writing ? 'Ver pronta' : !review ? 'Escrever' : review.status === 'rascunho' ? 'Continuar' : 'Editar'}
              </button>
            )}
          </header>
          <div className="rdb-body" ref={growing.ref} onInput={growing.onInput} key={at} role="tabpanel" aria-label={PAGES[at]}>
            {writing && <Writer key={book.id} target={writer} inline={{ step, onStep: setStep }} onClose={() => setWriter(null)} />}
            {at === AV && !writing && <ReviewPage review={review} criteria={criteria.list} valueOf={valueOf} onWrite={compact && !onWriteOut ? undefined : write} done={book.status === 'lido'} />}
            {at === FRASES && <QuotesPage book={book} quotes={quotes} patch={compact ? undefined : patch} onEditEntry={(e) => setTarget({ entry: e })} />}
            {at === DIA && <LogPage book={book} entries={entries} patch={patch} onReread={reread} onEdit={compact ? undefined : setTarget} />}
            {at === LIVRO && (
              <>
                {data}
                {!compact && (
                  <button type="button" className="rdb-edit self-start" onClick={() => setEditing('fields')}>
                    <Settings2 aria-hidden /> Escolher os dados
                  </button>
                )}
              </>
            )}
          </div>
          {!onWriteOut && <footer className="rdb-foot" role="group" aria-label="Passar as páginas">
            <button type="button" className="jn-round" onClick={prev} disabled={!prev} aria-label="Página anterior">
              <ChevronLeft aria-hidden />
            </button>
            <span>{writing ? `etapa ${step + 1} de ${steps}` : pager ? pager.label : `página ${at + 1} de ${PAGES.length}`}</span>
            <button type="button" className="jn-round" onClick={next} disabled={!next} aria-label="Próxima página">
              <ChevronRight aria-hidden />
            </button>
          </footer>}
        </div>
      </div>
      </div>
      {!compact && (
        <>
          <EntryDialog book={book} entries={entries} target={target} patch={patch} onClose={() => setTarget(null)} />
          {editing === 'criteria' && <CriteriaDialog list={criteria.list} onSave={criteria.save} onClose={() => setEditing(null)} />}
          {editing === 'fields' && <FieldsDialog list={fields.list} onSave={fields.save} onClose={() => setEditing(null)} />}
        </>
      )}
    </article>
  )
}

/** A avaliação escrita, como na página de ler das outras avaliações. */
function ReviewPage({ review, criteria, valueOf, onWrite, done }: { review: Review | null; criteria: Criterion[]; valueOf: (id: string) => number | null; onWrite?: () => void; done: boolean }) {
  const all = reviewBlocks(review, criteria)
  // a frase que resume fica em destaque no topo; etapa que só tinha ela não deixa um título solto
  const blocks = all.filter((b) => b.key !== 'frase').filter((b, i, l) => !b.title || (l[i + 1] && !l[i + 1]!.title))
  const phrase = review?.answers.frase?.trim()
  if (!all.length && !review?.links.length)
    return (
      <div className="rdb-none">
        <p>{done ? 'Aqui vai o que você achou do livro: personagens, enredo, o mundo, o final… Você pula o que quiser.' : 'Enquanto lê, guarde frases e relatos. A avaliação pode ficar para quando terminar.'}</p>
        {onWrite && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onWrite}>
            Escrever minha avaliação
          </button>
        )}
      </div>
    )
  return (
    <>
      {phrase && <p className="rdiary-q">“{phrase}”</p>}
      {blocks.map((b) => {
          const stars = b.stars?.filter((c) => valueOf(c.id) != null)
          return b.title ? (
            <div key={b.key} className="rdb-part">
              <h3>{b.title}</h3>
              {stars?.map((c) => (
                <span key={c.id}>
                  {c.label} <Stars value={valueOf(c.id)} />
                </span>
              ))}
            </div>
          ) : (
            <section key={b.key}>
              <h4 className="rdb-q">{b.q}</h4>
              <p>{b.a}</p>
            </section>
          )
        })}
      {!!review?.links.length && (
        <section>
          <h4 className="rdb-q">Me lembra</h4>
          <LinkChips links={review.links} />
        </section>
      )}
    </>
  )
}

/** Todas as frases guardadas, cada uma com o comentário dela. */
function QuotesPage({ book, quotes, patch, onEditEntry }: { book: Book; quotes: AnyQuote[]; patch?: (p: Partial<Book>) => void; onEditEntry: (e: ReadingEntry) => void }) {
  const [editing, setEditing] = useState<BookQuote | null>(null)
  const [creating, setCreating] = useState(false)
  const save = (v: Entry) => {
    const q: BookQuote = { ...(editing ?? {}), id: editing?.id ?? newId().slice(0, 8), text: v.text ?? '', page: v.page || undefined, who: v.who || undefined, note: v.note || undefined, date: editing?.date ?? todayISO() }
    patch?.({ quotes: editing ? book.quotes.map((x) => (x.id === editing.id ? q : x)) : [...book.quotes, q] })
  }
  const open = (q: AnyQuote) => (q.src === 'book' ? setEditing(q.q) : onEditEntry(q.entry))
  return (
    <>
      {!quotes.length && <p className="m-0 text-muted">Os trechos que você quer guardar, cada um com o seu comentário.</p>}
      <ul className="rdb-quotes" aria-label="Frases guardadas">
        {quotes.map((q) => (
          <li key={q.key}>
            <blockquote>“{q.text}”</blockquote>
            <small>
              {[q.src === 'book' && q.q.who ? q.q.who : null, q.page ? `página ${q.page}` : null, q.date ? longDate(q.date) : null].filter(Boolean).join(' · ')}
              {patch && (
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a frase “${q.text.slice(0, 40)}”`} onClick={() => open(q)}>
                  <Pencil aria-hidden />
                </button>
              )}
            </small>
            {q.note ? (
              <p>{q.note}</p>
            ) : (
              patch && (
                <button type="button" className="rdb-addnote" onClick={() => open(q)}>
                  + escrever o meu comentário
                </button>
              )
            )}
          </li>
        ))}
      </ul>
      {patch && (
        <>
          <button type="button" className="btn btn-primary btn-sm self-start" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Frase
          </button>
          <QuoteDialog
            title={editing ? 'Editar frase' : 'Nova frase'}
            eyebrow={book.title}
            fields={QUOTE_FIELDS}
            value={editing as unknown as Entry}
            open={!!editing || creating}
            onOpenChange={(o) => !o && (setEditing(null), setCreating(false))}
            onSave={save}
            onRemove={() => editing && patch({ quotes: book.quotes.filter((x) => x.id !== editing.id) })}
          />
        </>
      )}
    </>
  )
}

/** O dia a dia da leitura, um relato para cada progresso. */
function LogPage({ book, entries, patch, onEdit, onReread }: { book: Book; entries: ReadingEntry[]; patch: (p: Partial<Book>) => void; onEdit?: (t: EntryTarget) => void; onReread: () => void }) {
  const remove = useRemove('reading_entries')
  const olds = oldNotes(book, entries)
  const list = [...entries].sort((a, b) => b.date.localeCompare(a.date) || (b.page ?? 0) - (a.page ?? 0))
  const pct = (p: number | null | undefined) => (p != null && book.pages ? Math.min(100, Math.round((p / book.pages) * 100)) : null)
  const day = (iso: string) => (
    <span className="rdb-log-d">
      <b>{Number(iso.slice(8))}</b>
      <small>{MONTHS_SHORT[Number(iso.slice(5, 7)) - 1]}</small>
      <small>{iso.slice(0, 4)}</small>
    </span>
  )
  return (
    <>
      {onEdit && (
        <button type="button" className="btn btn-primary btn-sm self-start" onClick={() => onEdit({ entry: null })}>
          <Plus className="h-4 w-4" aria-hidden /> Registro de leitura
        </button>
      )}
      {!list.length && !olds.length && <p className="m-0 text-muted">Cada vez que você registrar o que leu, o seu relato aparece aqui.</p>}
      <ol className="rdb-log" aria-label="Relatos da leitura">
        {list.map((e) => {
          const p = pct(e.page)
          const more = [
            ['Gostei', e.liked],
            ['Não gostei', e.disliked],
            ['Impressões', e.reflections],
          ].filter((x): x is [string, string] => !!x[1])
          return (
            <li key={e.id}>
              {day(e.date)}
              <div>
                <div className="rdb-log-h">
                  <b>{e.topic ?? (e.page != null ? (e.pageFrom != null ? `Páginas ${e.pageFrom} a ${e.page}` : `Até a página ${e.page}`) : 'Relato')}</b>
                  <small>{[e.chapter, e.minutes ? hm(e.minutes) : null, p != null ? `${p}% do livro` : null].filter(Boolean).join(' · ')}</small>
                  {onEdit && (
                    <span className="ml-auto flex">
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar o registro de ${longDate(e.date)}`} onClick={() => onEdit({ entry: e })}>
                        <Pencil aria-hidden />
                      </button>
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir o registro de ${longDate(e.date)}`} onClick={() => window.confirm(`Excluir o registro de ${longDate(e.date)}? Fica na Lixeira por 30 dias.`) && remove.mutate(e, 'Registro excluído.')}>
                        <Trash2 aria-hidden />
                      </button>
                    </span>
                  )}
                </div>
                {p != null && (
                  <i className="rdb-log-bar" aria-hidden>
                    <u style={{ width: `${p}%` }} />
                  </i>
                )}
                {e.body && <p>{e.body}</p>}
                {more.map(([k, v]) => (
                  <p key={k} className="is-more">
                    <b>{k}</b> {v}
                  </p>
                ))}
                {e.quotes
                  .filter((q) => q.text.trim())
                  .map((q) => (
                    <blockquote key={q.id}>“{q.text}”</blockquote>
                  ))}
                {e.feelings.length > 0 && (
                  <div className="rdiary-feel">
                    {e.feelings.map((f) => (
                      <span key={f}>{f}</span>
                    ))}
                  </div>
                )}
                {e.photos.length > 0 && (
                  <div className="rd-photos">
                    {e.photos.map((x) => (
                      <Photo key={x} src={x} alt="Foto da leitura" />
                    ))}
                  </div>
                )}
              </div>
            </li>
          )
        })}
        {olds.map((l) => (
          <li key={l.id}>
            {day(l.date)}
            <div>
              <div className="rdb-log-h">
                <b>Até a página {l.page}</b>
                {onEdit && (
                  <button type="button" className="link-btn ml-auto" onClick={() => onEdit({ entry: null, from: l })}>
                    Escrever mais
                  </button>
                )}
              </div>
              {l.note && <p>{l.note}</p>}
            </div>
          </li>
        ))}
      </ol>
      {onEdit && (
        <details className="rdb-re">
          <summary>Releituras</summary>
          <Readings book={book} entries={entries} patch={patch} onReread={onReread} />
        </details>
      )}
    </>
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
