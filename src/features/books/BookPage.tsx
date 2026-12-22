import { SpinePalette } from './SpinePalette'
import { Capsule } from '../common/Capsule'
import { useState } from 'react'
import { ArrowLeft, Pencil, Plus } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Button, PillGroup } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { BOOK_STATUSES, BOOK_VERSION_LABELS, SHELF_POSES, type Book, type BookQuote, type BookStatus } from '@/domain/entities'
import { BOOK_MEDIA_LABELS, BOOK_STATUS_LABELS, bookDims, bookStatusPatch, logPage, pagesADay, readingDays, readingPct, SHELF_POSE_LABELS, SPINE_FONTS, spineLook } from '@/domain/books'
import { genreHue, genrePair } from '@/domain/genres'
import { findReview } from '@/domain/watch'
import { dayMonth, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { PhotoField } from '../explore/PhotoField'
import { EntryDialog, type Entry, type EntryField } from '../watch/EntryDialog'
import { Poster, StarInput, Stars } from '../watch/parts'
import { ItemBody, ItemHero, ItemPage, ItemTabs, Panel } from '../item/ItemShell'
import { FavStar } from '../common/FavStar'
import { BookStatusChip } from '../catalog/StatusChips'
import { useInPeek, useInSide } from '../item/peek'
import { LinksPanel, LinkStrip } from '../links/LinksPanel'
import { LogPanel } from '../item/LogPanel'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { BookDialog } from './BookDialog'
import { diaryQuotes, ReadingDiary, useBookEntries } from './ReadingDiary'
import { SpineFace, useCoverColor, useSpineFonts } from './Spine'
import { HardBook } from './HardBook'
import { ReviewMini } from '../reviews/ReviewMini'

type Tab = 'diario' | 'citacoes' | 'review' | 'vezes' | 'ligacoes' | 'estante'

/** A página do livro: a faixa com a capa dura, a avaliação, as informações e, embaixo, o diário, as citações e o jeito dele na Estante. */
export function BookPage({ book, onBack, onSaga }: { book: Book; onBack: () => void; onSaga?: (sagaId: string) => void }) {
  const genres = useCollection('genres').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const sagas = useCollection('sagas').data ?? []
  const update = useUpdate('books')
  const inPeek = useInPeek()
  const inSide = useInSide()
  const [tab, setTab] = useState<Tab>('diario')
  const readLog = book.readLog ?? []
  const [editing, setEditing] = useState(false)
  const [newEntry, setNewEntry] = useState(false)
  const entries = useBookEntries(book.id)
  const dq = diaryQuotes(entries)
  const update_ = () => {
    setTab('diario')
    setNewEntry(true)
  }
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const today = todayISO()
  const { genre, sub } = genrePair(genres, book.genreIds)
  const saga = book.sagaId ? (sagas.find((x) => x.id === book.sagaId) ?? null) : null
  const sagaName = saga?.name ?? book.seriesName ?? null
  const review = findReview(reviews, { targetType: 'livro', targetId: book.id })
  const patch = (p: Partial<Book>) => update.mutate({ id: book.id, patch: p })
  const pct = readingPct(book)
  const days = readingDays(book, today)
  const perDay = pagesADay(book, today)
  const coverColor = useCoverColor(book.cover)
  const bc = coverColor ?? book.spine.color ?? genre?.color ?? spineLook(book).color
  const write = () => setWriter({ ref: { targetType: 'livro', targetId: book.id }, label: book.title, kindLabel: 'Livro', poster: book.cover, finishedOn: book.finishedOn, ratingBookId: book.id })
  const onPage = (p: number) => patch(logPage(book, p, today, newId().slice(0, 8)))
  const showAll = () => {
    setTab('review')
    requestAnimationFrame(() => document.getElementById('bk-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const tabs: { id: Tab; label: string }[] = [
    { id: 'diario', label: 'Diário de leitura' },
    { id: 'citacoes', label: book.quotes.length + dq.length ? `Frases · ${book.quotes.length + dq.length}` : 'Frases' },
    { id: 'review', label: 'Avaliação completa' },
    { id: 'vezes', label: readLog.length ? `Vezes que li · ${readLog.length}` : 'Vezes que li' },
    { id: 'ligacoes', label: 'Ligações' },
    { id: 'estante', label: 'Na estante' },
  ]
  const reading = [
    book.startedOn && book.finishedOn ? `Lido de ${dayMonth(book.startedOn)} a ${dayMonth(book.finishedOn)}` : book.startedOn ? `Lendo desde ${dayMonth(book.startedOn)}` : null,
    days && book.startedOn ? `${days} ${days === 1 ? 'dia' : 'dias'}` : null,
    perDay ? `${perDay} páginas por dia` : null,
  ].filter(Boolean)
  const kind = ['Livro', sagaName ? `${sagaName}${book.seriesOrder ? `, ${book.seriesOrder}º` : ''}` : null].filter(Boolean).join(' · ')
  const playlist = book.playlistUrl ?? book.spine.playlist ?? null
  const notYet = book.status !== 'lido' && 'A avaliação abre quando você terminar o livro: marque como Lido e ela aparece aqui.'

  const compactHero = (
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
            extra: book.status !== 'lido' ? <Progress book={book} pct={pct} onPage={onPage} /> : null,
            facts: [
              { k: 'Páginas', v: book.pages ? String(book.pages) : null },
              { k: 'Comecei', v: book.startedOn ? dayMonth(book.startedOn) : null },
              { k: 'Terminei', v: book.finishedOn ? dayMonth(book.finishedOn) : null },
              { k: 'Ritmo', v: perDay && book.status === 'lendo' ? `${perDay} páginas por dia` : null },
              { k: 'Saga', v: sagaName ? `${sagaName}${book.seriesOrder ? ` (${book.seriesOrder}º)` : ''}` : null },
              { k: 'Editora', v: book.publisher },
              { k: 'Emprestado', v: book.lentTo ? `para ${book.lentTo}` : null },
            ],
            text: book.synopsis,
          }}
          actions={
            <>
              <FavStar on={!!book.favorite} label={book.title} onChange={(favorite) => patch({ favorite })} />
              <Button size="sm" onClick={() => setEditing(true)} data-edit>
                <Pencil /> Editar
              </Button>
            </>
          }
        />
  )
  if (inPeek)
    return (
      <ItemPage color={genre?.color ?? `oklch(0.55 0.11 ${genreHue(genre?.name ?? book.title)})`} label={`Livro: ${book.title}`}>
        {compactHero}
        <BookDialog book={book} open={editing} onOpenChange={setEditing} />
      </ItemPage>
    )

  const info = [
    { k: 'Gênero', v: [genre?.name, sub?.name].filter(Boolean).join(' › ') },
    { k: 'Editora', v: book.publisher },
    { k: 'Formato', v: [book.bookFormat ? BOOK_MEDIA_LABELS[book.bookFormat] : null, book.coverType === 'capa_dura' ? 'capa dura' : book.coverType === 'brochura' ? 'brochura' : null].filter(Boolean).join(', ') },
    { k: 'Páginas', v: book.pages ? String(book.pages) : null },
    { k: 'Ano', v: book.year ? String(book.year) : null },
    { k: 'Idioma', v: book.language },
    { k: 'ISBN', v: book.isbn },
    { k: 'Onde comprei', v: book.boughtAt },
    { k: 'Emprestado', v: book.lentTo ? `para ${book.lentTo}` : null },
    { k: 'Na estante', v: book.status === 'lido' ? SHELF_POSE_LABELS[book.shelfPose] : null },
  ].filter((r) => r.v)

  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Livro: ${book.title}`}>
      {inSide ? compactHero : (<header className="bk-hero" style={{ '--bc': bc } as React.CSSProperties}>
        <button type="button" className="item-back bk-back" onClick={onBack}>
          <ArrowLeft aria-hidden /> Livros
        </button>
        <div className="bk-hero-in">
          <div className="bk-hero-book">
            <HardBook book={book} color={bc} />
          </div>
          <div className="bk-hero-text">
            <span className="bk-kind">{kind}</span>
            <h1 className="bk-title">{book.title}</h1>
            <p className="bk-sub">{[book.author, book.year, book.pages ? `${book.pages} páginas` : null].filter(Boolean).join(' · ')}</p>
            <StarInput value={book.rating} onChange={(rating) => patch({ rating })} label="Nota do livro" size="sm" />
            <div className="bk-btns">
              <select className="bk-status" aria-label="Status" value={book.status} onChange={(e) => patch(bookStatusPatch(book, e.target.value as BookStatus, today))}>
                {BOOK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {BOOK_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              {(book.status === 'lido' || review) && (
                <button type="button" className="bk-btn" onClick={write}>
                  {review ? (review.status === 'rascunho' ? 'Continuar a avaliação' : 'Editar a avaliação') : 'Escrever avaliação'}
                </button>
              )}
              <Link to={'/palavras/diario-de-leitura/meu-diario' as never} search={{ livro: book.id } as never} className="bk-btn">
                Diário de leitura ›
              </Link>
              {book.status !== 'lido' && (
                <button type="button" className="bk-btn is-main" onClick={update_}>
                  <Plus aria-hidden /> Atualizar leitura
                </button>
              )}
              {book.audiobookUrl && (
                <a className="bk-btn" href={book.audiobookUrl} target="_blank" rel="noopener noreferrer">
                  Ouvir audiobook ↗
                </a>
              )}
              {book.pdfUrl && (
                <a className="bk-btn" href={book.pdfUrl} target="_blank" rel="noopener noreferrer">
                  Abrir PDF ↗
                </a>
              )}
              {playlist && (
                <a className="bk-btn" href={playlist} target="_blank" rel="noopener noreferrer">
                  Tocar a playlist ↗
                </a>
              )}
              {book.kindle && <span className="bk-btn bk-tag">Kindle</span>}
              {book.sagaId && onSaga && (
                <button type="button" className="bk-btn" onClick={() => onSaga(book.sagaId!)}>
                  Ver a saga
                </button>
              )}
              <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
                <Pencil aria-hidden /> Editar
              </button>
              <FavStar className="bk-fav" on={!!book.favorite} label={book.title} onChange={(favorite) => patch({ favorite })} />
            </div>
          </div>
        </div>
      </header>)}

      <div className="bk-body">
        <div className="bk-left">
          <ReviewMini review={review} onAll={showAll} onWrite={write} notYet={!review && notYet} />
          {reading.length > 0 && <p className="bk-reading">{reading.join(' · ')}</p>}
        </div>
        <section className="bk-right" aria-label="Sobre o livro">
          {book.status !== 'lido' && (
            <div className="item-panel bk-progress">
              <Progress book={book} pct={pct} onPage={onPage} />
            </div>
          )}
          <h2 className="bk-h">Sobre o livro</h2>
          {info.length ? (
            <dl className="bk-info">
              {info.map((r) => (
                <div key={r.k}>
                  <dt>{r.k}</dt>
                  <dd>{r.v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="item-empty">Sem informações ainda. Toque em Editar para completar.</p>
          )}
          <h2 className="bk-h">Sinopse</h2>
          {book.synopsis ? <p className="item-prose">{book.synopsis}</p> : <p className="item-empty">Sem sinopse. Toque em Editar para escrever.</p>}
          <WhereToRead book={book} playlist={playlist} onEdit={() => setEditing(true)} />
        </section>
      </div>

      <LinkStrip me={{ type: 'livro', id: book.id }} title="Para ouvir junto" types={['musica', 'album', 'playlist']} onAll={() => setTab('ligacoes')} />
      <div id="bk-tabs">
        <ItemTabs tabs={tabs} value={tab} onChange={setTab} label="Partes do livro" />
      </div>

      <ItemBody
        main={
          <>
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
                review={review}
                heading="Review do livro"
                empty="Quando terminar, escreva com as perguntinhas guiadas: o que achou, como se sentiu, personagens, trecho favorito, notas por aspecto e mais. Você pode pular qualquer pergunta."
                onWrite={write}
                notYet={notYet}
              />
            )}
            {tab === 'diario' && <ReadingDiary book={book} patch={patch} openNew={newEntry} onOpenedNew={() => setNewEntry(false)} />}
            {tab === 'citacoes' && <QuotesTab book={book} patch={patch} diary={dq} onDiary={() => setTab('diario')} />}
            {tab === 'estante' && <ShelfTab book={book} patch={patch} />}
          </>
        }
      />

      <BookDialog book={book} open={editing} onOpenChange={setEditing} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}

/** “Onde ler e ouvir”: as versões que ela tem, o Kindle, audiobook, PDF, playlist e os outros links. */
function WhereToRead({ book, playlist, onEdit }: { book: Book; playlist: string | null; onEdit: () => void }) {
  const versions = book.versions ?? []
  const rows = [
    book.audiobookUrl ? { k: 'Audiobook', icon: '🎧', url: book.audiobookUrl } : null,
    book.pdfUrl ? { k: 'PDF', icon: '📄', url: book.pdfUrl } : null,
    playlist ? { k: 'Playlist', icon: '♫', url: playlist } : null,
  ].filter((x): x is { k: string; icon: string; url: string } => !!x)
  const others = book.links ?? []
  const empty = !versions.length && !book.kindle && !rows.length && !others.length
  return (
    <section className="bk-where" aria-label="Onde ler e ouvir">
      <div className="flex items-baseline gap-2">
        <h2 className="bk-h m-0">Onde ler e ouvir</h2>
        <button type="button" className="link-btn ml-auto" onClick={onEdit}>
          Editar
        </button>
      </div>
      {empty ? (
        <p className="item-empty">Versões que você tem, Kindle, audiobook, PDF e playlist. Toque em Editar para pôr.</p>
      ) : (
        <>
          {(versions.length > 0 || book.kindle) && (
            <div className="bk-where-tags">
              {versions.map((v) => (
                <span key={v} className="bk-where-tag">
                  ✓ {BOOK_VERSION_LABELS[v]}
                </span>
              ))}
              {book.kindle && <span className="bk-where-tag">✓ Tenho no Kindle</span>}
            </div>
          )}
          {(rows.length > 0 || others.length > 0) && (
            <ul className="bk-where-list">
              {rows.map((r) => (
                <li key={r.k}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    <span aria-hidden>{r.icon}</span> {r.k} <small>abrir ↗</small>
                  </a>
                </li>
              ))}
              {others.map((l, i) => (
                <li key={i}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer">
                    <span aria-hidden>🔗</span> {l.label} <small>outro link ↗</small>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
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

const QUOTE_FIELDS: EntryField[] = [
  { key: 'text', label: 'O trecho', type: 'textarea', required: true, max: 2000 },
  { key: 'page', label: 'Página', type: 'text', max: 20, placeholder: 'ex.: 112' },
  { key: 'who', label: 'Quem disse', type: 'text', max: 120, placeholder: 'o personagem (opcional)' },
  { key: 'note', label: 'Meu comentário', type: 'textarea', max: 1000 },
]

function QuotesTab({ book, patch, diary, onDiary }: { book: Book; patch: (p: Partial<Book>) => void; diary: ReturnType<typeof diaryQuotes>; onDiary: () => void }) {
  const [editing, setEditing] = useState<BookQuote | null>(null)
  const [creating, setCreating] = useState(false)
  const save = (v: Entry) => {
    const q: BookQuote = { ...(editing ?? {}), id: editing?.id ?? newId().slice(0, 8), text: v.text ?? '', page: v.page || undefined, who: v.who || undefined, note: v.note || undefined, date: editing?.date ?? todayISO() }
    patch({ quotes: editing ? book.quotes.map((x) => (x.id === editing.id ? q : x)) : [...book.quotes, q] })
  }
  return (
    <section className="card flex flex-col gap-2">
      <span className="lab">Citações</span>
      {book.quotes.length === 0 && !diary.length && <p className="m-0 text-sm text-muted">Os trechos que você quer guardar, com a página.</p>}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Citações">
        {book.quotes.map((q) => (
          <li key={q.id}>
            <button type="button" className="writer-q book-quote w-full border-0 text-left" onClick={() => (setCreating(false), setEditing(q))}>
              <span className="whitespace-pre-line text-sm text-ink">“{q.text}”</span>
              <span className="text-xs text-muted">{[q.page ? `pág. ${q.page}` : null, q.who ? `disse: ${q.who}` : null, q.note].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        ))}
        {diary.map(({ entry, q }) => (
          <li key={`${entry.id}:${q.id}`}>
            <button type="button" className="writer-q book-quote w-full border-0 text-left" onClick={onDiary}>
              <span className="whitespace-pre-line text-sm text-ink">“{q.text}”</span>
              <span className="text-xs text-muted">{[q.page != null ? `pág. ${q.page}` : null, `do diário, ${entry.date.split('-').reverse().slice(0, 2).join('/')}`].filter(Boolean).join(' · ')}</span>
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
  const saved = book.playlistUrl ?? book.spine.playlist ?? ''
  const [playlist, setPlaylist] = useState(saved)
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
            <div className="flex flex-col gap-1 text-sm">
              Cor da lombada
              <SpinePalette book={book} onChange={(spine) => patch({ spine })} />
            </div>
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
        <input className="input" type="url" placeholder="https:// (Spotify, YouTube…)" value={playlist} maxLength={500} onChange={(e) => setPlaylist(e.target.value)} onBlur={() => (/^https?:\/\//i.test(playlist.trim()) || !playlist.trim() ? patch({ playlistUrl: playlist.trim() || null, spine: { ...book.spine, playlist: undefined } }) : setPlaylist(saved))} />
      </label>
      {saved && (
        <a href={saved} target="_blank" rel="noopener noreferrer" className="self-start text-sm font-semibold text-brand">
          Ouvir a playlist ↗
        </a>
      )}
    </section>
  )
}
