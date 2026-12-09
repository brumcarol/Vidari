import { Capsule } from '../common/Capsule'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Pencil, Plus } from 'lucide-react'
import { Button, PillGroup } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { BOOK_STATUSES, SHELF_POSES, type Book, type BookQuote, type BookStatus } from '@/domain/entities'
import { BOOK_MEDIA_LABELS, BOOK_STATUS_LABELS, bookDims, bookStatusPatch, logPage, pagesADay, pagesPerDay, readingDays, readingPct, SHELF_POSE_LABELS, SPINE_FONTS, spineLook } from '@/domain/books'
import { genreHue, genrePair } from '@/domain/genres'
import { findReview } from '@/domain/watch'
import { dayMonth, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { PhotoField } from '../explore/PhotoField'
import { EntryDialog, type Entry, type EntryField } from '../watch/EntryDialog'
import { Poster, StarInput, Stars } from '../watch/parts'
import { ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, SumCard } from '../item/ItemShell'
import { FavStar } from '../common/FavStar'
import { BookStatusChip } from '../catalog/StatusChips'
import { useInPeek } from '../item/peek'
import { LinksPanel } from '../links/LinksPanel'
import { LogPanel } from '../item/LogPanel'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { BookDialog } from './BookDialog'
import { SpineFace, useSpineFonts } from './Spine'

type Tab = 'resumo' | 'review' | 'ligacoes' | 'vezes' | 'diario' | 'citacoes' | 'estante'

/** A página do livro: informações, leitura, review guiada, diário, citações e o jeito dele na Estante. */
export function BookPage({ book, onBack }: { book: Book; onBack: () => void }) {
  const genres = useCollection('genres').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const update = useUpdate('books')
  const inPeek = useInPeek()
  const [tab, setTab] = useState<Tab>('resumo')
  const readLog = book.readLog ?? []
  const [editing, setEditing] = useState(false)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const today = todayISO()
  const { genre, sub } = genrePair(genres, book.genreIds)
  const patch = (p: Partial<Book>) => update.mutate({ id: book.id, patch: p })
  const pct = readingPct(book)
  const days = readingDays(book, today)
  const perDay = pagesADay(book, today)
  const write = () => setWriter({ ref: { targetType: 'livro', targetId: book.id }, label: book.title, kindLabel: 'Livro', poster: book.cover, finishedOn: book.finishedOn, ratingBookId: book.id })
  const tabs: { id: Tab; label: string }[] = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'review', label: 'Minha avaliação' },
    { id: 'ligacoes', label: 'Ligações' },
    { id: 'vezes', label: readLog.length ? `Vezes que li · ${readLog.length}` : 'Vezes que li' },
    { id: 'diario', label: 'Diário de leitura' },
    { id: 'citacoes', label: book.quotes.length ? `Frases · ${book.quotes.length}` : 'Frases' },
    { id: 'estante', label: 'Na estante' },
  ]

  const facts = [
    book.startedOn && book.finishedOn ? `de ${dayMonth(book.startedOn)} a ${dayMonth(book.finishedOn)}` : book.startedOn ? `desde ${dayMonth(book.startedOn)}` : null,
    days && book.startedOn ? `${days} ${days === 1 ? 'dia' : 'dias'}` : null,
    perDay ? `${perDay} páginas por dia` : null,
  ].filter(Boolean)
  return (
    <ItemPage color={genre?.color ?? `oklch(0.55 0.11 ${genreHue(genre?.name ?? book.title)})`} label={`Livro: ${book.title}`}>
      <ItemHero
        back={{ label: 'Livros', onClick: onBack }}
        kind={['Livro', book.year, genre?.name, sub?.name].filter(Boolean).join(' · ')}
        title={book.title}
        subtitle={
          <>
            {book.author ? `de ${book.author} ` : null}
            {book.rating ? <Stars value={book.rating} /> : null}
          </>
        }
        media={<Poster src={book.cover} title={book.title} className="poster-lg book-cover" />}
        peekInfo={{
          caps: (
            <>
              <BookStatusChip book={book} className="ph-cap is-main" />
              {book.rating ? (
                <span className="ph-cap">
                  <Stars value={book.rating} />
                </span>
              ) : null}
              {book.bookFormat && <Capsule text={BOOK_MEDIA_LABELS[book.bookFormat]} className="ph-cap" />}
            </>
          ),
          extra: book.status !== 'lido' ? <Progress book={book} pct={pct} onPage={(p) => patch(logPage(book, p, today, newId().slice(0, 8)))} /> : null,
          facts: [
            { k: 'Páginas', v: book.pages ? String(book.pages) : null },
            { k: 'Comecei', v: book.startedOn ? dayMonth(book.startedOn) : null },
            { k: 'Terminei', v: book.finishedOn ? dayMonth(book.finishedOn) : null },
            { k: 'Ritmo', v: perDay && book.status === 'lendo' ? `${perDay} páginas por dia` : null },
            { k: 'Série', v: book.seriesName ? `${book.seriesName}${book.seriesOrder ? ` (${book.seriesOrder}º)` : ''}` : null },
            { k: 'Editora', v: book.publisher },
            { k: 'Emprestado', v: book.lentTo ? `para ${book.lentTo}` : null },
          ],
          text: book.synopsis,
        }}
        facts={[
          { k: 'Status', v: BOOK_STATUS_LABELS[book.status] },
          ...(book.pages ? [{ k: 'Páginas', v: book.status === 'lendo' && book.currentPage ? `${book.currentPage} de ${book.pages} (${pct}%)` : String(book.pages) }] : []),
          ...(facts.length ? [{ k: 'Leitura', v: facts.join(' · ') }] : []),
        ]}
        actions={
          <>
            <FavStar on={!!book.favorite} label={book.title} onChange={(favorite) => patch({ favorite })} />
            <Button size="sm" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
          </>
        }
      />

      {book.status !== 'lido' && !inPeek && (
        <div className="item-panel">
          <Progress book={book} pct={pct} onPage={(p) => patch(logPage(book, p, today, newId().slice(0, 8)))} />
        </div>
      )}

      <ItemTabs tabs={tabs} value={tab} onChange={setTab} label="Partes do livro" />

      <ItemBody
        main={
          <>
            {tab === 'resumo' && (
              <>
                <Panel title="Sinopse">{book.synopsis ? <p className="item-prose">{book.synopsis}</p> : <p className="item-empty">Sem sinopse. Toque em Editar para escrever.</p>}</Panel>
                <div className="sum-grid">
                  <SumCard n={book.rating ? `${String(book.rating).replace('.', ',')}★` : '—'} label="minha nota" onClick={() => setTab('review')} />
                  <SumCard n={book.pages ? `${pct}%` : '—'} label="lido" onClick={() => setTab('diario')} />
                  <SumCard n={String(book.quotes.length)} label={book.quotes.length === 1 ? 'frase guardada' : 'frases guardadas'} onClick={() => setTab('citacoes')} />
                  <SumCard n={String(readLog.length)} label={readLog.length === 1 ? 'vez que li' : 'vezes que li'} onClick={() => setTab('vezes')} />
                </div>
                {(genre || sub) && (
                  <div className="flex flex-wrap gap-1.5">
                    {[genre, sub].filter((g): g is NonNullable<typeof g> => !!g).map((g) => (
                      <span key={g.id} className="cat-tag" style={{ '--c': g.color ?? `oklch(0.55 0.11 ${genreHue(g.name)})` } as React.CSSProperties}>
                        {g.name}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
            {tab === 'ligacoes' && (
              <Panel title="Ligações">
                <LinksPanel me={{ type: 'livro', id: book.id }} name="este livro" />
              </Panel>
            )}
            {tab === 'vezes' && (
              <Panel title="Vezes que li">
                <LogPanel entries={readLog} onChange={(r) => patch({ readLog: r })} first="Primeira leitura" addLabel="Registrar uma leitura" empty="Registre cada vez que leu o livro: a data em que terminou, com quem (clube do livro?) e um comentário." />
              </Panel>
            )}
            {tab === 'review' && (
              <ReviewView
                type="livro"
                review={findReview(reviews, { targetType: 'livro', targetId: book.id })}
                heading="Review do livro"
                empty="Quando terminar, escreva com as perguntinhas guiadas: o que achou, como se sentiu, personagens, trecho favorito, notas por aspecto e mais. Você pode pular qualquer pergunta."
                onWrite={write}
                notYet={book.status !== 'lido' && 'A avaliação abre quando você terminar o livro: marque como Lido e ela aparece aqui.'}
              />
            )}
            {tab === 'diario' && <JournalTab book={book} patch={patch} />}
            {tab === 'citacoes' && <QuotesTab book={book} patch={patch} />}
            {tab === 'estante' && <ShelfTab book={book} patch={patch} />}
          </>
        }
        side={
          <>
            <Panel title="Detalhes">
              <div className="flex flex-col gap-3">
                <select className="select-sm title-status self-start" aria-label="Status" value={book.status} onChange={(e) => patch(bookStatusPatch(book, e.target.value as BookStatus, today))}>
                  {BOOK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {BOOK_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
                <StarInput value={book.rating} onChange={(rating) => patch({ rating })} label="Nota do livro" size="sm" />
                <Props
                  rows={[
                    { k: 'Autor', v: book.author },
                    { k: 'Gênero', v: [genre?.name, sub?.name].filter(Boolean).join(' › ') },
                    { k: 'Páginas', v: book.pages ? String(book.pages) : null },
                    { k: 'Ano', v: book.year ? String(book.year) : null },
                    { k: 'Editora', v: book.publisher },
                    { k: 'Formato', v: book.bookFormat ? BOOK_MEDIA_LABELS[book.bookFormat] : null },
                    { k: 'Série', v: book.seriesName ? `${book.seriesName}${book.seriesOrder ? ` #${book.seriesOrder}` : ''}` : null },
                    { k: 'Emprestado', v: book.lentTo ? `para ${book.lentTo}` : null },
                  ]}
                />
                {book.status === 'lido' && (
                  <Link to="/biblioteca/estante" className="text-sm text-brand">
                    Ver na Estante ›
                  </Link>
                )}
              </div>
            </Panel>
            {book.synopsis && (
              <Panel title="Sinopse">
                <p className="item-prose text-sm">{book.synopsis}</p>
              </Panel>
            )}
          </>
        }
      />

      <BookDialog book={book} open={editing} onOpenChange={setEditing} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}

/** "Estou na página X de N", com a barrinha. */
function Progress({ book, pct, onPage }: { book: Book; pct: number | null; onPage: (p: number) => void }) {
  const [page, setPage] = useState(book.currentPage ? String(book.currentPage) : '')
  const save = () => {
    const n = Number(page)
    if (page.trim() && Number.isFinite(n) && n !== book.currentPage) onPage(n)
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="inline-flex items-center gap-1.5">
        Estou na página
        <input className="input input-sm w-20" inputMode="numeric" aria-label="Página em que estou" value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, '').slice(0, 5))} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), save())} />
        {book.pages ? <span className="text-muted">de {book.pages}</span> : null}
      </label>
      {pct !== null && (
        <>
          <span className="goal-bar w-32" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
            <i style={{ width: `${pct}%` }} />
          </span>
          <span className="text-xs font-semibold text-muted">{pct}%</span>
        </>
      )}
    </div>
  )
}

function JournalTab({ book, patch }: { book: Book; patch: (p: Partial<Book>) => void }) {
  const rows = pagesPerDay(book.readingLog).reverse()
  const [note, setNote] = useState<{ id: string; text: string } | null>(null)
  return (
    <section className="card flex flex-col gap-2">
      <span className="lab">Diário de leitura</span>
      {rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">Cada vez que você diz em que página está (“Estou na página”), o dia entra aqui com quantas páginas você leu. Dá para escrever uma notinha em cada dia.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Dias de leitura">
          {rows.map((l) => (
            <li key={l.id} className="ep flex-wrap">
              <b className="w-12 text-sm">{dayMonth(l.date)}</b>
              <span className="text-sm">
                até a página {l.page} <span className="text-xs text-muted">· {l.read} {l.read === 1 ? 'página' : 'páginas'}</span>
              </span>
              {note?.id === l.id ? (
                <input
                  className="input input-sm min-w-0 flex-1"
                  aria-label={`Nota de ${dayMonth(l.date)}`}
                  autoFocus
                  value={note.text}
                  maxLength={1000}
                  onChange={(e) => setNote({ id: l.id, text: e.target.value })}
                  onBlur={() => {
                    patch({ readingLog: book.readingLog.map((x) => (x.id === l.id ? { ...x, note: note.text.trim() || undefined } : x)) })
                    setNote(null)
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
              ) : (
                <button type="button" className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-xs text-muted" onClick={() => setNote({ id: l.id, text: l.note ?? '' })}>
                  {l.note ? `“${l.note}”` : '+ nota'}
                </button>
              )}
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar o dia ${dayMonth(l.date)}`} onClick={() => patch({ readingLog: book.readingLog.filter((x) => x.id !== l.id) })}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const QUOTE_FIELDS: EntryField[] = [
  { key: 'text', label: 'O trecho', type: 'textarea', required: true, max: 2000 },
  { key: 'page', label: 'Página', type: 'text', max: 20, placeholder: 'ex.: 112' },
  { key: 'note', label: 'Por que marcou', type: 'textarea', max: 1000 },
]

function QuotesTab({ book, patch }: { book: Book; patch: (p: Partial<Book>) => void }) {
  const [editing, setEditing] = useState<BookQuote | null>(null)
  const [creating, setCreating] = useState(false)
  const save = (v: Entry) => {
    const q = { id: editing?.id ?? newId().slice(0, 8), text: v.text ?? '', page: v.page ?? undefined, note: v.note ?? undefined }
    patch({ quotes: editing ? book.quotes.map((x) => (x.id === editing.id ? q : x)) : [...book.quotes, q] })
  }
  return (
    <section className="card flex flex-col gap-2">
      <span className="lab">Citações</span>
      {book.quotes.length === 0 && <p className="m-0 text-sm text-muted">Os trechos que você quer guardar, com a página.</p>}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Citações">
        {book.quotes.map((q) => (
          <li key={q.id}>
            <button type="button" className="writer-q book-quote w-full border-0 text-left" onClick={() => (setCreating(false), setEditing(q))}>
              <span className="whitespace-pre-line text-sm text-ink">“{q.text}”</span>
              <span className="text-xs text-muted">{[q.page ? `pág. ${q.page}` : null, q.note].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="ghost" className="self-start" onClick={() => (setEditing(null), setCreating(true))}>
        <Plus /> Citação
      </Button>
      <EntryDialog
        title={editing ? 'Editar citação' : 'Nova citação'}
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

/** O jeito do livro na Estante: posição, cor, letra, foto da lombada e a playlist. */
function ShelfTab({ book, patch }: { book: Book; patch: (p: Partial<Book>) => void }) {
  useSpineFonts()
  const look = spineLook(book)
  const d = bookDims(book)
  const [playlist, setPlaylist] = useState(book.spine.playlist ?? '')
  const setSpine = (p: Partial<Book['spine']>) => patch({ spine: { ...book.spine, ...p } })
  const scale = 9
  return (
    <section className="card flex flex-col gap-4">
      <span className="lab">Na estante</span>
      <div className="flex flex-wrap items-end gap-6">
        <div className="spine-preview" aria-label="Como a lombada fica">
          <span style={{ width: Math.max(6, d.t * scale), height: d.h * scale, display: 'block', position: 'relative' }}>
            <SpineFace book={book} w={Math.max(6, d.t * scale)} h={d.h * scale} />
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <span className="text-xs text-muted">
            {d.h} × {d.w} cm · {String(d.t).replace('.', ',')} cm de grossura{book.thicknessCm ? '' : ' (pelas páginas)'}. Para mudar o tamanho, use Editar informações.
          </span>
          {book.status !== 'lido' && <span className="text-xs text-muted">Ele vai para a Estante quando você marcar como Lido.</span>}
          <div className="seg self-start" role="group" aria-label="Posição na estante">
            {SHELF_POSES.map((p) => (
              <button key={p} type="button" className="seg-btn" aria-pressed={book.shelfPose === p} onClick={() => patch({ shelfPose: p, stackOn: p === 'deitado' ? book.stackOn : null })}>
                {SHELF_POSE_LABELS[p]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm">
              Cor da lombada
              <input type="color" className="color-input" value={look.color} onChange={(e) => setSpine({ color: e.target.value })} />
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              Cor das letras
              <input type="color" className="color-input" value={book.spine.ink ?? look.ink} onChange={(e) => setSpine({ ink: e.target.value })} />
            </label>
            {(book.spine.color || book.spine.ink) && (
              <Button size="sm" variant="ghost" onClick={() => setSpine({ color: undefined, ink: undefined })}>
                Voltar à cor da capa
              </Button>
            )}
          </div>
          <PillGroup active={look.font.id} className="flex flex-wrap gap-1.5" role="group" aria-label="Letra do título">
            {SPINE_FONTS.map((f, i) => (
              <button key={f.id} type="button" className="chip" aria-pressed={look.font.id === f.id} style={{ fontFamily: f.family, fontWeight: f.weight }} onClick={() => setSpine({ font: i })}>
                {f.label}
              </button>
            ))}
          </PillGroup>
          <PhotoField label="Foto da lombada de verdade (opcional)" value={book.spine.photo ? [book.spine.photo] : []} onChange={(v) => {
              if (book.spine.photo && book.spine.photo !== v[0]) void deletePhoto(book.spine.photo)
              setSpine({ photo: v[0] ?? null })
            }} folder="lombadas" max={1} />
        </div>
      </div>
      <label className="field">
        <span className="field-label">Playlist do livro</span>
        <input className="input" type="url" placeholder="https:// (Spotify, YouTube…)" value={playlist} maxLength={500} onChange={(e) => setPlaylist(e.target.value)} onBlur={() => /^https?:\/\//i.test(playlist.trim()) || !playlist.trim() ? setSpine({ playlist: playlist.trim() || undefined }) : setPlaylist(book.spine.playlist ?? '')} />
      </label>
      {book.spine.playlist && (
        <a href={book.spine.playlist} target="_blank" rel="noopener noreferrer" className="self-start text-sm font-semibold text-brand">
          Ouvir a playlist ↗
        </a>
      )}
    </section>
  )
}
