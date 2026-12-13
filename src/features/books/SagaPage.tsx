import { ExpandText } from '@/features/common/ExpandText'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, GripVertical, Pencil, Plus, X } from 'lucide-react'
import { Button, Dialog, EmptyState, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import type { Book, Saga } from '@/domain/entities'
import { BOOK_MEDIA_LABELS, BOOK_STATUS_LABELS, readingPct, SHELF_POSE_LABELS } from '@/domain/books'
import { genrePair } from '@/domain/genres'
import { findReview } from '@/domain/watch'
import { dayMonth } from '@/lib/format'
import { cn } from '@/lib/cn'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { PosterField, Stars } from '../watch/parts'
import { ReviewMini } from '../reviews/ReviewMini'
import { FavStar } from '../common/FavStar'
import { ItemPage, ItemTabs } from '../item/ItemShell'
import { cleanLinks, LinkListField, type NamedLink } from '../common/LinkListField'
import { moveItem } from '../music/MusicDialogs'
import { HardBook, sagaAsBook, type HardLike } from './HardBook'
import { useCoverColor } from './Spine'
import { sagaBooks, sagaFinishedOn, sagaStats, sagaStatus, sagaTotal, SAGA_STATUS_LABELS } from '@/domain/sagas'

const fmt = (n: number) => n.toLocaleString('pt-BR')
const monthYear = (d: string) => `${d.slice(5, 7)}/${d.slice(0, 4)}`
type SagaTab = 'livros' | 'avaliacao' | 'citacoes' | 'tempo'

/**
 * A página da saga (prévia de 09/12, versão completa): a faixa em cima, como a do livro, com os livros de capa dura,
 * o progresso e os botões; e as abas Livros (a lista em ordem, com o que falta, e o livro escolhido do lado),
 * Avaliação da saga, Citações (as de todos os livros) e Linha do tempo.
 */
export function SagaPage({ sagaId, picked, onPick, onBack, onOpenBook, backLabel = 'Sagas' }: { sagaId: string; picked?: string; onPick: (bookId: string) => void; onBack: () => void; onOpenBook: (id: string) => void; backLabel?: string }) {
  const sq = useCollection('sagas')
  const saga = (sq.data ?? []).find((x) => x.id === sagaId && !x.deletedAt) ?? null
  const all = useCollection('books').data ?? []
  const genres = useCollection('genres').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const update = useUpdate('sagas')
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState<SagaTab>('livros')
  const books = saga ? sagaBooks(all, saga.id) : []
  const first = books[0] ?? null
  const fromCover = useCoverColor(saga?.cover ?? first?.cover)
  if (!saga)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="card">
          <EmptyState title={sq.isLoading ? 'Carregando…' : 'Esta saga não existe mais'}>
            <Button className="mt-3" onClick={onBack}>
              Voltar
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  const st = sagaStats(books, genres)
  const total = sagaTotal(saga, books)
  const status = sagaStatus(saga, books)
  const book = books.find((b) => b.id === picked) ?? books.find((b) => b.status === 'lendo') ?? books[0] ?? null
  const reading = books.find((b) => b.status === 'lendo') ?? null
  const next = reading ?? books.find((b) => b.status !== 'lido' && b.status !== 'abandonado') ?? null
  const sagaReview = findReview(reviews, { targetType: 'saga', targetId: saga.id })
  const author = saga.author ?? books.find((b) => b.author)?.author ?? null
  const gColor = first ? genrePair(genres, first.genreIds).genre?.color : null
  const bc = fromCover ?? gColor ?? '#5b3b78'
  const writeSaga = () => setWriter({ ref: { targetType: 'saga', targetId: saga.id }, label: saga.name, kindLabel: 'Saga', poster: saga.cover ?? first?.cover ?? null, finishedOn: sagaFinishedOn(books) })
  const quotes = books.flatMap((b) => b.quotes.map((q) => ({ b, q })))
  const pct = st.pages ? (st.pagesRead / st.pages) * 100 : total ? (st.read / total) * 100 : 0
  // na faixa: a capa da saga (se tiver) e os primeiros livros, de pé
  const standing: (HardLike & { genreIds?: string[] })[] = [...(saga.cover ? [sagaAsBook(saga, first)] : []), ...books].slice(0, 3)
  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Saga: ${saga.name}`}>
      <header className="bk-hero sg-hero" style={{ '--bc': bc } as React.CSSProperties}>
        <button type="button" className="item-back bk-back" onClick={onBack}>
          <ArrowLeft aria-hidden /> {backLabel}
        </button>
        <div className="sg-hero-in">
          <div className="sg-hero-books" aria-hidden>
            {standing.length ? standing.map((b) => <HardBook key={b.id} book={b} color={genrePair(genres, b.genreIds ?? []).genre?.color} />) : <span className="sg-hero-empty" />}
          </div>
          <div className="bk-hero-text">
            <span className="bk-kind">
              Saga · {total} {total === 1 ? 'livro' : 'livros'} · {st.read} {st.read === 1 ? 'lido' : 'lidos'} · {SAGA_STATUS_LABELS[status]}
            </span>
            <h1 className="bk-title">{saga.name}</h1>
            <p className="bk-sub">{[author?.split(',')[0], st.genre, st.years].filter(Boolean).join(' · ')}</p>
            <div className="sg-bar" aria-hidden>
              <i style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <p className="bk-sub sg-prog">
              {st.read} de {total} {total === 1 ? 'livro lido' : 'livros lidos'}
              {st.pages ? ` · ${fmt(st.pagesRead)} de ${fmt(st.pages)} páginas` : ''}
              {sagaReview?.rating ? (
                <>
                  {' · '}
                  <Stars value={sagaReview.rating} className="stars-sm" />
                </>
              ) : null}
            </p>
            {saga.synopsis && <ExpandText text={saga.synopsis} className="sg-syn" lines={3} />}
            <div className="bk-btns">
              {next && (
                <button type="button" className="bk-btn is-main" onClick={() => onOpenBook(next.id)}>
                  {reading ? 'Continuar' : 'Começar'}: livro {next.seriesOrder ?? books.indexOf(next) + 1}
                </button>
              )}
              {(status === 'completa' || sagaReview) && (
                <button type="button" className="bk-btn" onClick={writeSaga}>
                  {sagaReview ? (sagaReview.status === 'rascunho' ? 'Continuar a avaliação' : 'Editar a avaliação') : 'Escrever avaliação da saga'}
                </button>
              )}
              <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
                <Pencil aria-hidden /> Editar a saga
              </button>
              {saga.links.map((l, i) => (
                <a key={i} className="bk-btn" href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              ))}
              <FavStar className="bk-fav" on={saga.favorite} label={saga.name} onChange={(favorite) => update.mutate({ id: saga.id, patch: { favorite } })} />
            </div>
          </div>
        </div>
      </header>

      <div className="sg-tabs">
        <ItemTabs
          tabs={[
            { id: 'livros', label: `Livros · ${total}` },
            { id: 'avaliacao', label: 'Avaliação da saga' },
            { id: 'citacoes', label: `Citações · ${quotes.length}` },
            { id: 'tempo', label: 'Linha do tempo' },
          ]}
          value={tab}
          onChange={setTab}
          label="Partes da saga"
        />
      </div>

      {tab === 'livros' && (
        <div className="saga-page">
          <div className="saga-main">
            <ReviewMini review={sagaReview} title="Minha avaliação da saga" onAll={sagaReview ? () => setTab('avaliacao') : undefined} onWrite={writeSaga} notYet={!sagaReview && status !== 'completa' && 'A avaliação da saga abre quando você terminar todos os livros.'} />
            <section aria-label="Os livros da saga" className="flex flex-col gap-1">
              <div className="saga-sec">
                <h2>Os livros da saga</h2>
                {books.length > 1 && <span className="sg-hint">toque para ver do lado</span>}
              </div>
              <ol className="sg-vols" aria-label="Escolher o livro">
                {books.map((b, i) => {
                  const p = readingPct(b)
                  return (
                    <li key={b.id}>
                      <button type="button" className="sg-vol" aria-pressed={b.id === book?.id} onClick={() => onPick(b.id)} aria-label={`Livro ${b.seriesOrder ?? i + 1}: ${b.title}`}>
                        <span className="sg-num">{b.seriesOrder ?? i + 1}</span>
                        <HardBook book={b} color={genrePair(genres, b.genreIds).genre?.color} className="hc-xs" />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <b>{b.title}</b>
                          <small>
                            {b.status === 'lido' ? ['Lido', b.finishedOn ? `em ${monthYear(b.finishedOn)}` : null, b.pages ? `${b.pages} páginas` : null].filter(Boolean).join(' · ') : b.status === 'lendo' ? `Lendo${b.currentPage && b.pages ? ` · página ${b.currentPage} de ${b.pages}` : ''}` : BOOK_STATUS_LABELS[b.status]}
                          </small>
                          {b.status === 'lendo' && p !== null && (
                            <span className="goal-bar sg-vol-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
                              <i style={{ width: `${p}%` }} />
                            </span>
                          )}
                        </span>
                        {b.rating ? <Stars value={b.rating} className="stars-sm" /> : <span className="sg-pill">{BOOK_STATUS_LABELS[b.status]}</span>}
                      </button>
                    </li>
                  )
                })}
                {Array.from({ length: total - books.length }, (_, i) => (
                  <li key={`falta-${i}`}>
                    <div className="sg-vol is-ghost">
                      <span className="sg-num">{books.length + i + 1}</span>
                      <span className="sg-ghost-cover" aria-hidden />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <b>Livro {books.length + i + 1}</b>
                        <small>Ainda não está na sua Biblioteca</small>
                      </span>
                      <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                        <Plus /> Pôr livro
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
              {books.length === 0 && <p className="item-empty">Nenhum livro nesta saga ainda. Toque em Editar a saga para pôr os livros.</p>}
            </section>
          </div>
          {book && <BookSide book={book} n={books.indexOf(book) + 1} total={total} onOpen={() => onOpenBook(book.id)} onWrite={setWriter} />}
        </div>
      )}

      {tab === 'avaliacao' && (
        <div className="sg-pane">
          <ReviewView type="saga" review={sagaReview} heading="Review da saga" empty="Quando terminar todos os livros, escreva com as perguntinhas guiadas: o que achou da saga, personagens, o livro favorito, como se sentiu e a nota." onWrite={writeSaga} notYet={!sagaReview && status !== 'completa' && 'A avaliação da saga abre quando você terminar todos os livros.'} />
        </div>
      )}

      {tab === 'citacoes' && (
        <section className="sg-pane card flex flex-col gap-3" aria-label="Citações da saga">
          {quotes.length === 0 ? (
            <p className="item-empty">As frases que você guardar na página de cada livro da saga aparecem aqui juntas.</p>
          ) : (
            <ul className="panel-quotes">
              {quotes.map(({ b, q }) => (
                <li key={`${b.id}-${q.id}`}>
                  <blockquote>“{q.text}”</blockquote>
                  <button type="button" className="text-xs text-muted" onClick={() => onOpenBook(b.id)}>
                    {b.title}
                    {q.page ? `, p. ${q.page}` : ''}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'tempo' && (
        <section className="sg-pane card" aria-label="Linha do tempo">
          {books.length === 0 ? (
            <p className="item-empty">Sem livros ainda.</p>
          ) : (
            <ol className="sg-time">
              {books.map((b) => (
                <li key={b.id} className={cn(b.status === 'lido' && 'is-done', b.status === 'lendo' && 'is-now')}>
                  <button type="button" onClick={() => onOpenBook(b.id)}>
                    <b>{b.title}</b>
                  </button>
                  <small>
                    {b.startedOn && b.finishedOn
                      ? `${dayMonth(b.startedOn)} → ${dayMonth(b.finishedOn)} de ${b.finishedOn.slice(0, 4)}`
                      : b.finishedOn
                        ? `terminou em ${dayMonth(b.finishedOn)} de ${b.finishedOn.slice(0, 4)}`
                        : b.startedOn
                          ? `desde ${dayMonth(b.startedOn)} · ${BOOK_STATUS_LABELS[b.status].toLowerCase()}`
                          : BOOK_STATUS_LABELS[b.status]}
                  </small>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <SagaDialog saga={saga} open={editing} onOpenChange={setEditing} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}

/** O lado direito: o livro escolhido. */
function BookSide({ book, n, total, onOpen, onWrite }: { book: Book; n: number; total: number; onOpen: () => void; onWrite: (t: WriterTarget) => void }) {
  const genres = useCollection('genres').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const { genre, sub } = genrePair(genres, book.genreIds)
  const review = findReview(reviews, { targetType: 'livro', targetId: book.id })
  const pct = readingPct(book) ?? (book.status === 'lido' ? 100 : 0)
  const read = book.status === 'lido' ? (book.pages ?? 0) : (book.currentPage ?? 0)
  const write = () => onWrite({ ref: { targetType: 'livro', targetId: book.id }, label: book.title, kindLabel: 'Livro', poster: book.cover, finishedOn: book.finishedOn, ratingBookId: book.id })
  const times = (book.readLog ?? []).length
  const info = [
    { k: 'Gênero', v: [genre?.name, sub?.name].filter(Boolean).join(' › ') || '—' },
    { k: 'Editora', v: book.publisher ?? '—' },
    { k: 'Formato', v: [book.bookFormat ? BOOK_MEDIA_LABELS[book.bookFormat] : null, book.coverType === 'capa_dura' ? 'capa dura' : book.coverType === 'brochura' ? 'brochura' : null].filter(Boolean).join(', ') || '—' },
    { k: 'Idioma', v: book.language ?? '—' },
    { k: 'Leitura', v: book.startedOn && book.finishedOn ? `${dayMonth(book.startedOn)} a ${dayMonth(book.finishedOn)}` : book.startedOn ? `desde ${dayMonth(book.startedOn)}` : '—' },
    { k: 'Releituras', v: times > 1 ? `${times - 1} ${times - 1 === 1 ? 'vez' : 'vezes'}` : 'nenhuma' },
    { k: 'Onde comprei', v: book.boughtAt ?? '—' },
    { k: 'Emprestado', v: book.lentTo ? `para ${book.lentTo}` : '—' },
    { k: 'Na estante', v: SHELF_POSE_LABELS[book.shelfPose] },
    { k: 'Citações salvas', v: String(book.quotes.length) },
  ]
  return (
    <aside className="saga-side" aria-label="O livro escolhido">
      <span className="saga-kick">
        Livro {book.seriesOrder ?? n} de {total}
      </span>
      <h2 className="saga-side-title">
        <button type="button" onClick={onOpen}>
          {book.title}
        </button>
      </h2>
      <div className="saga-caps">
        <span>{BOOK_STATUS_LABELS[book.status]}</span>
        {book.year && <span>{book.year}</span>}
      </div>
      {book.pages ? (
        <div className="flex flex-col gap-1">
          <p className="saga-pg">
            <b>{fmt(read)}</b> / {fmt(book.pages)} páginas · {pct}%
          </p>
          <span className="goal-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
            <i style={{ width: `${pct}%` }} />
          </span>
        </div>
      ) : null}
      <ReviewMini review={review} onAll={review ? onOpen : undefined} onWrite={write} notYet={!review && book.status !== 'lido' && 'A avaliação abre quando você terminar o livro.'} />
      <h3 className="saga-side-h">Informações</h3>
      <dl className="saga-info">
        {info.map((r) => (
          <div key={r.k}>
            <dt>{r.k}</dt>
            <dd>{r.v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="saga-side-h">Sinopse</h3>
      {book.synopsis ? <ExpandText text={book.synopsis} className="saga-side-syn" lines={6} /> : <p className="item-empty">Sem sinopse.</p>}
      <h3 className="saga-side-h">Links</h3>
      <div className={cn('bk-links')}>
        {(book.links ?? []).map((l, i) => (
          <a key={i} href={l.url} target="_blank" rel="noopener noreferrer">
            {l.label} ↗
          </a>
        ))}
        <button type="button" className="bk-link-btn" onClick={onOpen}>
          Abrir a página do livro ›
        </button>
      </div>
    </aside>
  )
}

/** Editar (ou criar) a saga: capa, nome, autora, quantos livros tem, sinopse, links e os livros em ordem. */
export function SagaDialog({ saga, open, onOpenChange, onCreated }: { saga: Saga | null; open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={saga ? 'Editar a saga' : 'Nova saga'} eyebrow="Biblioteca › Saga">
      {open && <SagaForm key={saga?.id ?? 'nova'} saga={saga} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function SagaForm({ saga, onDone, onCreated }: { saga: Saga | null; onDone: () => void; onCreated?: (id: string) => void }) {
  const all = (useCollection('books').data ?? []).filter((b) => !b.deletedAt)
  const insert = useInsert('sagas')
  const update = useUpdate('sagas')
  const remove = useRemove('sagas')
  const updateBook = useUpdate('books')
  const uploaded = useRef<string[]>([])
  const initial = saga ? sagaBooks(all, saga.id) : []
  const [name, setName] = useState(saga?.name ?? '')
  const [author, setAuthor] = useState(saga?.author ?? '')
  const [cover, setCover] = useState<string | null>(saga?.cover ?? null)
  const [totalText, setTotalText] = useState(saga?.totalBooks ? String(saga.totalBooks) : '')
  const [synopsis, setSynopsis] = useState(saga?.synopsis ?? '')
  const [links, setLinks] = useState<NamedLink[]>(saga?.links ?? [])
  const [ids, setIds] = useState<string[]>(initial.map((b) => b.id))
  const [adding, setAdding] = useState('')
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const items = ids.map((id) => all.find((b) => b.id === id)).filter((b): b is Book => !!b)
  const others = all.filter((b) => !ids.includes(b.id)).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  const move = (from: number, to: number) => setIds(moveItem(ids, from, to))

  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim().replace(/\s+/g, ' ').slice(0, 200)
    if (!n) return setError('Dê o nome da saga.')
    const t = totalText.trim()
    const total = t ? Number(t) : null
    if (total !== null && (!Number.isInteger(total) || total < 1 || total > 200)) return setError('Quantos livros: um número de 1 a 200.')
    const ln = cleanLinks(links)
    if (ln.error) return setError(ln.error)
    if (saga?.cover && saga.cover !== cover) void deletePhoto(saga.cover)
    const data = { name: n, author: author.trim() || null, cover, totalBooks: total, synopsis: synopsis.trim() || null, links: ln.links }
    const id = saga ? (update.mutate({ id: saga.id, patch: data }), saga.id) : insert.mutate({ ...data, favorite: false, position: Date.now() })
    // os livros: a ordem vira o número na saga; os que saíram deixam de estar nela
    items.forEach((b, i) => {
      if (b.sagaId !== id || b.seriesOrder !== i + 1 || b.seriesName !== n) updateBook.mutate({ id: b.id, patch: { sagaId: id, seriesName: n, seriesOrder: i + 1 } })
    })
    for (const b of initial) if (!ids.includes(b.id)) updateBook.mutate({ id: b.id, patch: { sagaId: null, seriesName: null, seriesOrder: null } })
    if (!saga) onCreated?.(id)
    onDone()
  }
  const del = () => {
    if (!saga) return
    for (const b of initial) updateBook.mutate({ id: b.id, patch: { sagaId: null, seriesName: null, seriesOrder: null } })
    remove.mutate(saga, 'Saga excluída')
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome da saga" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoFocus={!saga} />
      <TextField label="Autora ou autor" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={300} />
      <PosterField label="Capa da saga (opcional; sem ela usa a do 1º livro)" value={cover} onChange={setCover} folder="capas" onUploaded={(r) => uploaded.current.push(r)} />
      <TextField label="Quantos livros a saga tem" inputMode="numeric" value={totalText} onChange={(e) => setTotalText(e.target.value.replace(/\D/g, '').slice(0, 3))} hint="Opcional. Os que ainda não estão na Biblioteca aparecem tracejados." />
      <TextArea label="Sinopse da saga" value={synopsis} onChange={(e) => setSynopsis(e.target.value)} maxLength={6000} />

      <section className="flex flex-col gap-1.5" aria-label="Os livros da saga">
        <span className="field-label">Os livros da saga · {items.length}</span>
        {items.length > 0 && (
          <ol className="pl-order" aria-label="Ordem dos livros">
            {items.map((b, i) => (
              <li
                key={b.id}
                className={cn('pl-item', drag === i && 'is-drag', over === i && drag !== i && 'is-over')}
                draggable
                onDragStart={(e) => (setDrag(i), e.dataTransfer.setData('text/plain', String(i)))}
                onDragOver={(e) => (e.preventDefault(), setOver(i))}
                onDragLeave={() => setOver((o) => (o === i ? null : o))}
                onDrop={(e) => {
                  e.preventDefault()
                  if (drag != null) move(drag, i)
                  setDrag(null)
                  setOver(null)
                }}
                onDragEnd={() => (setDrag(null), setOver(null))}
              >
                <GripVertical className="pl-grip h-4 w-4" aria-hidden />
                <span className="pl-num">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{b.title}</span>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${b.title}`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${b.title}`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${b.title} da saga`} onClick={() => setIds(ids.filter((x) => x !== b.id))}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ol>
        )}
        {others.length > 0 && (
          <div className="flex flex-wrap items-end gap-2">
            <label className="field-label flex min-w-0 flex-1 flex-col gap-1">
              Pôr um livro da Biblioteca
              <select className="field-input" value={adding} onChange={(e) => setAdding(e.target.value)}>
                <option value="">Escolha o livro…</option>
                {others.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                    {b.sagaId ? ' (está em outra saga)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" variant="secondary" disabled={!adding} onClick={() => (setIds([...ids, adding]), setAdding(''))}>
              <Plus /> Pôr
            </Button>
          </div>
        )}
        {items.length > 1 && <p className="m-0 text-xs text-muted">Arraste pelo ⋮⋮ (ou use ↑ ↓) para mudar a ordem. O número de cada livro se ajusta sozinho.</p>}
      </section>

      <LinkListField label="Links (Goodreads, Skoob, onde comprar…)" value={links} onChange={setLinks} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      {confirming && saga && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl bg-[color:var(--v-surface-2)] p-3 text-sm">
          <span className="min-w-0 flex-1">Excluir a saga? Os livros continuam na Biblioteca, só deixam de estar nela. Ela fica na Lixeira por 30 dias.</span>
          <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>
            Não
          </Button>
          <Button size="sm" onClick={del}>
            Excluir
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {saga && !confirming && (
          <Button variant="ghost" className="mr-auto" onClick={() => setConfirming(true)}>
            Excluir a saga
          </Button>
        )}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit">{saga ? 'Salvar' : 'Criar saga'}</Button>
      </div>
    </form>
  )
}
