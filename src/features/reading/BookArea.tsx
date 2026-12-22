import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, CalendarRange, Clock, ListChecks, MessageSquareText, Pencil, Plus, Quote, Repeat, Star, Trash2 } from 'lucide-react'
import { useCollection, useRemove, useUpdate } from '@/data/hooks'
import { BOOK_STATUSES, type Book, type BookQuote, type BookStatus, type ReadingEntry } from '@/domain/entities'
import { BOOK_STATUS_LABELS, bookStatusPatch, readingPct } from '@/domain/books'
import { currentReadingNumber, finishedReadings, readingNumberAt, readingPoints } from '@/domain/journal'
import { findReview } from '@/domain/watch'
import { dayMonth, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { toast } from '@/design-system/components/Toaster'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { PrefNotes } from '../common/SectionedNote'
import { HardBook } from '../books/HardBook'
import { useCoverColor } from '../books/Spine'
import { EntryDialog, EntryView, IMPRESSION_TOPICS, oldNotes, type EntryTarget } from '../books/ReadingDiary'
import { Photo } from '../explore/PhotoField'
import { LogPanel } from '../item/LogPanel'
import { EntryDialog as QuoteDialog, type Entry, type EntryField } from '../watch/EntryDialog'
import { StarInput } from '../watch/parts'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { quotesOf, timelineOf, type AnyQuote, type TimelineItem } from './data'

type T = 'timeline' | 'entries' | 'quotes' | 'notes' | 'rereads' | 'review'
const OPTIONS: ViewOption<T>[] = [
  { id: 'timeline', label: 'Linha do tempo', icon: CalendarRange },
  { id: 'entries', label: 'Registros', icon: ListChecks },
  { id: 'quotes', label: 'Frases', icon: Quote },
  { id: 'notes', label: 'Impressões', icon: MessageSquareText },
  { id: 'rereads', label: 'Leituras', icon: Repeat },
  { id: 'review', label: 'Avaliação completa', icon: Star },
]
const ALL: T[] = OPTIONS.map((o) => o.id)

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const longDate = (iso: string) => `${Number(iso.slice(8, 10))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`
export const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`)

/** A área de um livro no Diário de leitura: a faixa com a capa (como na página do livro) e as abas, que ela reordena. */
export function BookArea({ book, entries, onBack, backLabel = 'Diário de leitura' }: { book: Book; entries: ReadingEntry[]; onBack: () => void; backLabel?: string }) {
  const reviews = useCollection('reviews').data ?? []
  const update = useUpdate('books')
  const today = todayISO()
  const views = usePageViews<T>('diario-leitura-livro', 'books', OPTIONS, ALL)
  const [tab, setTab] = useState<T | null>(null)
  const cur = tab && views.enabled.includes(tab) ? tab : views.enabled[0]!
  const [target, setTarget] = useState<EntryTarget | null>(null)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const patch = (p: Partial<Book>) => update.mutate({ id: book.id, patch: p })
  const review = findReview(reviews, { targetType: 'livro', targetId: book.id })
  const coverColor = useCoverColor(book.cover)
  const bc = coverColor ?? book.spine.color ?? '#4a3566'
  const pct = readingPct(book)
  const sorted = useMemo(() => [...entries].sort((a, b) => b.date.localeCompare(a.date) || (b.page ?? 0) - (a.page ?? 0) || b.createdAt.localeCompare(a.createdAt)), [entries])
  const points = readingPoints(book, entries)
  const pages = points.reduce((s, p) => s + p.read, 0)
  const minutes = entries.reduce((s, e) => s + (e.minutes ?? 0), 0)
  const n = currentReadingNumber(book)
  const write = () => setWriter({ ref: { targetType: 'livro', targetId: book.id }, label: book.title, kindLabel: 'Livro', poster: book.cover, finishedOn: book.finishedOn, ratingBookId: book.id })
  const reread = () => {
    if (!window.confirm(`Começar a ${n + 1}ª leitura de “${book.title}”? A leitura que terminou fica guardada em Leituras, com os registros dela.`)) return
    const log = book.readLog ?? []
    const done = book.finishedOn && !log.some((r) => r.date === book.finishedOn) ? [...log, { id: newId().slice(0, 8), date: book.finishedOn, withWhom: null, note: null }] : log
    patch({ readLog: done.sort((a, b) => a.date.localeCompare(b.date)), status: 'lendo', startedOn: today, finishedOn: null, currentPage: 0 })
    toast({ message: `${n + 1}ª leitura começada. Bons registros!` })
  }
  const notYet = book.status !== 'lido' && !review && 'A avaliação abre quando você terminar o livro: marque como Lido e ela aparece aqui.'
  const facts = [
    book.startedOn ? `Começou em ${dayMonth(book.startedOn)}` : null,
    book.finishedOn ? `terminou em ${dayMonth(book.finishedOn)}` : null,
    n > 1 ? `${n}ª leitura` : null,
  ].filter(Boolean)

  return (
    <article className="item-page rd-area" style={{ '--c': `color-mix(in oklab, ${bc} 72%, #1a1020)` } as CSSProperties} aria-label={`Diário de leitura: ${book.title}`}>
      <header className="bk-hero" style={{ '--bc': bc } as CSSProperties}>
        <button type="button" className="item-back bk-back" onClick={onBack}>
          <ArrowLeft aria-hidden /> {backLabel}
        </button>
        <div className="bk-hero-in">
          <div className="bk-hero-book">
            <HardBook book={book} color={bc} />
          </div>
          <div className="bk-hero-text">
            <span className="bk-kind">{['Diário de leitura', book.seriesName ? `${book.seriesName}${book.seriesOrder ? `, ${book.seriesOrder}º` : ''}` : null].filter(Boolean).join(' · ')}</span>
            <h1 className="bk-title">{book.title}</h1>
            <p className="bk-sub">{[book.author, book.pages ? `${book.pages} páginas` : null].filter(Boolean).join(' · ')}</p>
            <StarInput value={book.rating} onChange={(rating) => patch({ rating })} label="Nota do livro" size="sm" />
            <div className="bk-btns">
              <select className="bk-status" aria-label="Status" value={book.status} onChange={(e) => patch(bookStatusPatch(book, e.target.value as BookStatus, today))}>
                {BOOK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {BOOK_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              <button type="button" className="bk-btn is-main" onClick={() => setTarget({ entry: null })}>
                <Plus aria-hidden /> Registro de leitura
              </button>
              <button type="button" className="bk-btn" onClick={() => setTarget({ entry: null, topic: IMPRESSION_TOPICS[0] })}>
                <Plus aria-hidden /> Impressão
              </button>
              {(book.status === 'lido' || review) && (
                <button type="button" className="bk-btn" onClick={write}>
                  {review ? (review.status === 'rascunho' ? 'Continuar a avaliação' : 'Editar a avaliação') : 'Escrever avaliação'}
                </button>
              )}
              {book.status === 'lido' && (
                <button type="button" className="bk-btn" onClick={reread}>
                  <Repeat aria-hidden /> Começar releitura
                </button>
              )}
              <Link to={'/biblioteca/livros' as never} search={{ b: book.id } as never} className="bk-btn">
                <Pencil aria-hidden /> Na Biblioteca
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="bk-body">
        <div className="bk-left">
          {facts.length > 0 && <p className="bk-reading">{facts.join(' · ')}</p>}
        </div>
        <section className="bk-right" aria-label="A leitura">
          <div className="rd-stats">
            <div className="rd-stat">
              <b>{pct != null ? `${pct}%` : book.currentPage ? `p. ${book.currentPage}` : '—'}</b>
              <small>{book.status === 'lido' ? 'lido' : book.currentPage ? `página ${book.currentPage}${book.pages ? ` de ${book.pages}` : ''}` : 'progresso'}</small>
            </div>
            <div className="rd-stat">
              <b>{pages}</b>
              <small>páginas registradas</small>
            </div>
            <div className="rd-stat">
              <b>{new Set(points.map((p) => p.date)).size}</b>
              <small>dias com leitura</small>
            </div>
            <div className="rd-stat">
              <b>{minutes ? hm(minutes) : '—'}</b>
              <small>tempo de leitura</small>
            </div>
          </div>
          {pct != null && book.status !== 'lido' && (
            <span className="rd-prog" role="progressbar" aria-label="Progresso da leitura" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${pct}%` }} />
            </span>
          )}
        </section>
      </div>

      <div className="rd-tabs-row">
        <ViewTabs options={OPTIONS} enabled={views.enabled} value={cur} onChange={setTab} label="Partes do livro no Diário de leitura" />
        <ViewsMenu pageLabel="a área do livro" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
      </div>
      <div className="rd-area-body">
        {cur === 'timeline' && <Timeline items={timelineOf(book, entries)} onEdit={(e) => setTarget({ entry: e })} />}
        {cur === 'entries' && <Entries book={book} entries={sorted.filter((e) => !e.topic)} onEdit={setTarget} />}
        {cur === 'quotes' && <Quotes book={book} entries={entries} patch={patch} onEditEntry={(e) => setTarget({ entry: e })} />}
        {cur === 'notes' && <Impressions book={book} entries={sorted.filter((e) => e.topic)} onEdit={setTarget} />}
        {cur === 'rereads' && <Readings book={book} entries={entries} patch={patch} onReread={reread} />}
        {cur === 'review' && <ReviewView type="livro" review={review} heading="Avaliação do livro" empty="Quando terminar, escreva com as perguntinhas guiadas: o que achou, como se sentiu, personagens, trecho favorito, notas por aspecto e mais." onWrite={write} notYet={notYet} />}
      </div>
      <EntryDialog book={book} entries={sorted} target={target} patch={patch} onClose={() => setTarget(null)} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </article>
  )
}

/* ---------- Linha do tempo ---------- */

export function TimelineCard({ it, onEdit, onBook }: { it: TimelineItem; onEdit?: (e: ReadingEntry) => void; /** na linha do tempo geral: o nome do livro abre a área dele */ onBook?: () => void }) {
  const book = onBook ? (
    <button type="button" className="rd-tl-book" onClick={onBook}>
      {it.book.title}
    </button>
  ) : null
  if (it.kind === 'start' || it.kind === 'finish')
    return (
      <li className="rd-tl-item is-mark">
        <div className="rd-tl-h">
          {longDate(it.date)} {book}
        </div>
        <b>{it.kind === 'start' ? (it.n > 1 ? `Começou a ${it.n}ª leitura` : 'Começou a ler') : it.n > 1 ? `Terminou a ${it.n}ª leitura` : 'Terminou o livro'}</b>
      </li>
    )
  if (it.kind === 'quote')
    return (
      <li className="rd-tl-item is-quote">
        <div className="rd-tl-h">
          {longDate(it.date)} <span className="rd-tag is-gold">frase</span> {it.quote.page ? `p. ${it.quote.page}` : ''} {book}
        </div>
        <p className="rd-tl-quote">“{it.quote.text}”</p>
      </li>
    )
  if (it.kind === 'old')
    return (
      <li className="rd-tl-item">
        <div className="rd-tl-h">
          {longDate(it.date)} <span className="rd-tag">progresso</span> {book}
        </div>
        <b>Chegou à página {it.page}</b>
        {it.note && <p className="m-0">{it.note}</p>}
      </li>
    )
  const e = it.e
  return (
    <li className="rd-tl-item">
      <div className="rd-tl-h">
        {longDate(e.date)}
        {e.topic ? <span className="rd-tag">{e.topic}</span> : <span className="rd-tag">registro</span>}
        {e.page != null && <span>{e.pageFrom != null ? `p. ${e.pageFrom}–${e.page}` : `até a p. ${e.page}`}</span>}
        {e.pageFrom != null && e.page != null && e.page > e.pageFrom && <span>· {e.page - e.pageFrom} páginas</span>}
        {e.minutes ? (
          <span>
            <Clock aria-hidden className="inline h-3 w-3" /> {hm(e.minutes)}
          </span>
        ) : null}
        {it.n > 1 && <span>· {it.n}ª leitura</span>}
        {book}
        {onEdit && (
          <button type="button" className="icon-btn icon-btn-sm ml-auto" aria-label={`Editar o registro de ${longDate(e.date)}`} onClick={() => onEdit(e)}>
            <Pencil aria-hidden />
          </button>
        )}
      </div>
      {e.body && <p className="rd-tl-body">{e.body}</p>}
      {e.reflections && <p className="rd-tl-body is-soft">{e.reflections}</p>}
      {e.feelings.length > 0 && (
        <div className="rd-feel">
          {e.feelings.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      )}
      {e.quotes.map((q) => (
        <p key={q.id} className="rd-tl-quote">
          “{q.text}”{q.page != null && <small> p. {q.page}</small>}
        </p>
      ))}
      {e.photos.length > 0 && (
        <div className="rd-photos">
          {e.photos.map((p) => (
            <Photo key={p} src={p} alt="Foto da leitura" />
          ))}
        </div>
      )}
    </li>
  )
}

function Timeline({ items, onEdit }: { items: TimelineItem[]; onEdit: (e: ReadingEntry) => void }) {
  if (!items.length) return <p className="card m-0 p-4 text-sm text-muted">A linha do tempo junta os registros, as impressões, as frases e as datas de começo e fim. Comece com “+ Registro de leitura”.</p>
  return (
    <ol className="rd-tl" aria-label="Linha do tempo">
      {items.map((it, i) => (
        <TimelineCard key={`${it.kind}-${i}`} it={it} onEdit={onEdit} />
      ))}
    </ol>
  )
}

/* ---------- Registros ---------- */

function Entries({ book, entries, onEdit }: { book: Book; entries: ReadingEntry[]; onEdit: (t: EntryTarget) => void }) {
  const olds = oldNotes(book, entries)
  const remove = useRemove('reading_entries')
  const pctOf = (p: number | null | undefined) => (p != null && book.pages ? Math.min(100, Math.round((p / book.pages) * 100)) : null)
  return (
    <section className="card rd" aria-label="Registros de leitura">
      <div className="rd-head">
        <span className="text-sm text-muted">{entries.length ? `${entries.length} ${entries.length === 1 ? 'registro' : 'registros'}, do mais novo ao mais antigo` : 'Nenhum registro ainda'}</span>
        <button type="button" className="btn btn-sm ml-auto" onClick={() => onEdit({ entry: null })}>
          <Plus className="h-4 w-4" aria-hidden /> Registro
        </button>
      </div>
      <ol className="rd-list is-line">
        {entries.map((e) => (
          <EntryView key={e.id} e={e} pct={pctOf(e.page)} onEdit={() => onEdit({ entry: e })} onRemove={() => window.confirm(`Excluir o registro de ${longDate(e.date)}? Fica na Lixeira por 30 dias.`) && remove.mutate(e, 'Registro excluído')} />
        ))}
        {olds.map((l) => (
          <li key={l.id} className="rd-item is-old">
            <div className="rd-when">
              <b>{longDate(l.date)}</b>
              <span>p. {l.page}</span>
              <span className="rd-tag">anotação antiga</span>
            </div>
            <div className="rd-actions">
              <button type="button" className="link-btn" onClick={() => onEdit({ entry: null, from: l })}>
                Escrever mais
              </button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ---------- Frases (as mesmas da página do livro) ---------- */

const QUOTE_FIELDS: EntryField[] = [
  { key: 'text', label: 'O trecho', type: 'textarea', required: true, max: 2000 },
  { key: 'page', label: 'Página', type: 'text', max: 20, placeholder: 'ex.: 112' },
  { key: 'note', label: 'Por que marcou', type: 'textarea', max: 1000 },
]

function Quotes({ book, entries, patch, onEditEntry }: { book: Book; entries: ReadingEntry[]; patch: (p: Partial<Book>) => void; onEditEntry: (e: ReadingEntry) => void }) {
  const [editing, setEditing] = useState<BookQuote | null>(null)
  const [creating, setCreating] = useState(false)
  const all = quotesOf(book, entries)
  const save = (v: Entry) => {
    const q: BookQuote = { ...(editing ?? {}), id: editing?.id ?? newId().slice(0, 8), text: v.text ?? '', page: v.page || undefined, note: v.note || undefined, date: editing?.date ?? todayISO() }
    patch({ quotes: editing ? book.quotes.map((x) => (x.id === editing.id ? q : x)) : [...book.quotes, q] })
  }
  const open = (q: AnyQuote) => (q.src === 'book' ? (setCreating(false), setEditing(q.q)) : onEditEntry(q.entry))
  return (
    <section aria-label="Frases favoritas" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">É a mesma lista das Frases da página do livro: mudar aqui muda lá.</span>
        <button type="button" className="btn btn-sm ml-auto" onClick={() => (setEditing(null), setCreating(true))}>
          <Plus className="h-4 w-4" aria-hidden /> Frase
        </button>
      </div>
      {!all.length && <p className="card m-0 p-4 text-sm text-muted">Os trechos que você quer guardar, com a página.</p>}
      <div className="rd-quotes">
        {all.map((q) => (
          <button key={q.key} type="button" className="rd-qc" onClick={() => open(q)}>
            <p>“{q.text}”</p>
            <span className="rd-qc-f">
              <span>{[q.page ? `p. ${q.page}` : null, q.note].filter(Boolean).join(' · ')}</span>
              <span>{q.date ? dayMonth(q.date) : ''}</span>
            </span>
          </button>
        ))}
      </div>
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
    </section>
  )
}

/* ---------- Impressões ---------- */

function Impressions({ book, entries, onEdit }: { book: Book; entries: ReadingEntry[]; onEdit: (t: EntryTarget) => void }) {
  const [topic, setTopic] = useState('')
  const remove = useRemove('reading_entries')
  const topics = [...new Set(entries.map((e) => e.topic!).filter(Boolean))]
  const shown = entries.filter((e) => !topic || e.topic === topic)
  return (
    <section aria-label="Impressões" className="flex flex-col gap-3">
      <div className="card flex flex-col gap-2 p-4">
        <span className="lab">Comentários e impressões gerais</span>
        <PrefNotes prefKey={`notas:livro:${book.id}`} />
        <span className="text-xs text-muted">São as mesmas Notas da página do livro.</span>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Assuntos">
        {['', ...topics].map((t) => (
          <button key={t || 'todas'} type="button" className={cn('filter-pill', topic === t && t && 'is-on')} aria-pressed={topic === t} onClick={() => setTopic(t)}>
            {t || 'Todas'}
          </button>
        ))}
        <span className="flex-1" />
        <select className="input input-sm w-auto" aria-label="Nova impressão sobre" value="" onChange={(e) => e.target.value && onEdit({ entry: null, topic: e.target.value })}>
          <option value="">+ Impressão sobre…</option>
          {IMPRESSION_TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {!shown.length ? (
        <p className="card m-0 p-4 text-sm text-muted">Anotações livres sobre personagens, acontecimentos, a escrita, teorias, expectativas, emoções, momentos favoritos e decepções.</p>
      ) : (
        <div className="rd-quotes">
          {shown.map((e) => (
            <div key={e.id} className="rd-qc-wrap">
              <button type="button" className="rd-qc is-note" onClick={() => onEdit({ entry: e })}>
                <span className="rd-tag">{e.topic}</span>
                <p className="is-plain">{e.body}</p>
                <span className="rd-qc-f">
                  <span>{e.reflections ? e.reflections.slice(0, 80) : ''}</span>
                  <span>{dayMonth(e.date)}</span>
                </span>
              </button>
              <button type="button" className="icon-btn icon-btn-sm rd-qc-x" aria-label={`Excluir a impressão de ${longDate(e.date)}`} onClick={() => window.confirm('Excluir esta impressão? Fica na Lixeira por 30 dias.') && remove.mutate(e, 'Impressão excluída')}>
                <Trash2 aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/* ---------- Leituras (releituras) ---------- */

function Readings({ book, entries, patch, onReread }: { book: Book; entries: ReadingEntry[]; patch: (p: Partial<Book>) => void; onReread: () => void }) {
  const done = finishedReadings(book)
  const points = readingPoints(book, entries)
  const cur = currentReadingNumber(book)
  const rows = [...done.map((r) => ({ n: r.n, end: r.date as string | null })), ...(book.status !== 'lido' && book.startedOn ? [{ n: cur, end: null }] : [])]
  return (
    <section aria-label="Leituras" className="flex flex-col gap-3">
      <div className="rd-readings">
        {rows.map((r) => {
          const mine = points.filter((p) => readingNumberAt(book, p.date) === r.n)
          const ents = entries.filter((e) => readingNumberAt(book, e.date) === r.n)
          return (
            <div key={r.n} className="card rd-reading">
              <b>{r.n}ª leitura</b>
              <small>{r.end ? `terminou em ${longDate(r.end)}` : `em andamento desde ${longDate(book.startedOn!)}`}</small>
              <span className="text-sm">
                {ents.length} {ents.length === 1 ? 'registro' : 'registros'} · {mine.reduce((s, p) => s + p.read, 0)} páginas
              </span>
            </div>
          )
        })}
        {!rows.length && <p className="card m-0 p-4 text-sm text-muted">Quando você terminar o livro, a leitura aparece aqui. Para reler, use “Começar releitura”: o histórico de cada leitura fica separado, sem cadastrar outro livro.</p>}
      </div>
      {book.status === 'lido' && (
        <button type="button" className="btn btn-ghost self-start" onClick={onReread}>
          <Repeat className="h-4 w-4" aria-hidden /> Começar releitura
        </button>
      )}
      <div className="card p-4">
        <span className="lab">Vezes que li (as mesmas da página do livro)</span>
        <LogPanel entries={book.readLog ?? []} onChange={(r) => patch({ readLog: r })} first="Primeira leitura" addLabel="Registrar uma leitura" empty="Cada vez que terminou o livro: a data, com quem (clube do livro?) e um comentário." />
      </div>
    </section>
  )
}
