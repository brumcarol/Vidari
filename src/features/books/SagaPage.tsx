import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { ExpandText } from '@/features/common/ExpandText'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, GripVertical, Pencil, Plus, X } from 'lucide-react'
import { Button, Dialog, EmptyState, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import type { Book, Saga } from '@/domain/entities'
import { BOOK_MEDIA_LABELS, BOOK_STATUS_LABELS, readingPct } from '@/domain/books'
import { genrePair } from '@/domain/genres'
import { findReview } from '@/domain/watch'
import { dayMonth } from '@/lib/format'
import { cn } from '@/lib/cn'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { Poster, PosterField, Stars } from '../watch/parts'
import { ReviewMini } from '../reviews/ReviewMini'
import { FavStar } from '../common/FavStar'
import { ItemHero, ItemPage, ItemTabs } from '../item/ItemShell'
import { useInPeek, useInSide, usePeek } from '../item/peek'
import { Link, useNavigate } from '@tanstack/react-router'
import { cleanLinks, LinkListField, type NamedLink } from '../common/LinkListField'
import { moveItem } from '../music/MusicDialogs'
import { HardBook, sagaAsBook, type HardLike } from './HardBook'
import { useCoverColor } from './Spine'
import { sagaBooks, sagaFinishedOn, sagaStats, sagaStatus, sagaTotal, SAGA_STATUS_LABELS } from '@/domain/sagas'
import { SectionedNote } from '../common/SectionedNote'

const fmt = (n: number) => n.toLocaleString('pt-BR')
const monthYear = (d: string) => `${d.slice(5, 7)}/${d.slice(0, 4)}`
type SagaTab = 'livros' | 'avaliacao' | 'citacoes' | 'tempo' | 'ligacoes' | 'notas'

/**
 * A página da saga (prévia aprovada em 14/12): igual às outras coisas. Tocar numa saga abre a paginazinha
 * (com “Abrir página ›”); a página grande fica em /ver/saga/<id>: a faixa com os livros de capa dura, a nota,
 * o progresso e os botões; “Sobre a saga” (autora, gêneros, livros, páginas, datas, formato, citações e sinopse);
 * e as abas Livros (cartões na ordem; tocar abre a paginazinha do livro), Avaliação completa, Citações,
 * Linha do tempo, Ligações e Notas.
 */
export function SagaPage({ sagaId, onBack, backLabel = 'Sagas' }: { sagaId: string; onBack: () => void; backLabel?: string }) {
  const sq = useCollection('sagas')
  const saga = (sq.data ?? []).find((x) => x.id === sagaId && !x.deletedAt) ?? null
  const all = useCollection('books').data ?? []
  const genres = useCollection('genres').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const update = useUpdate('sagas')
  const inPeek = useInPeek()
  const inSide = useInSide()
  const peek = usePeek((x) => x.open)
  const navigate = useNavigate()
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
  const reading = books.find((b) => b.status === 'lendo') ?? null
  const next = reading ?? books.find((b) => b.status !== 'lido' && b.status !== 'abandonado') ?? null
  const sagaReview = findReview(reviews, { targetType: 'saga', targetId: saga.id })
  const author = saga.author ?? books.find((b) => b.author)?.author ?? null
  const gColor = first ? genrePair(genres, first.genreIds).genre?.color : null
  const bc = fromCover ?? gColor ?? '#5b3b78'
  const writeSaga = () => setWriter({ ref: { targetType: 'saga', targetId: saga.id }, label: saga.name, kindLabel: 'Saga', poster: saga.cover ?? first?.cover ?? null, finishedOn: sagaFinishedOn(books) })
  const quotes = books.flatMap((b) => b.quotes.map((q) => ({ b, q })))
  const pct = st.pages ? (st.pagesRead / st.pages) * 100 : total ? (st.read / total) * 100 : 0
  const openBook = (id: string) => peek({ tipo: 'livro', id })
  const openBookFull = (id: string) => void navigate({ to: '/biblioteca/livros', search: { b: id } } as never)
  const numOf = (b: Book) => b.seriesOrder ?? books.indexOf(b) + 1
  const started = books.map((b) => b.startedOn ?? '').filter(Boolean).sort()[0] ?? null
  const finished = status === 'completa' ? sagaFinishedOn(books) : null
  const formats = [...new Set(books.map((b) => (b.bookFormat ? BOOK_MEDIA_LABELS[b.bookFormat] : null)).filter((x): x is string => !!x))]
  // os gêneros e subgêneros dos livros, sem repetir (o de cima primeiro)
  const gIds = [...new Set(books.flatMap((b) => b.genreIds))]
  const sagaGenres = gIds.map((id) => genres.find((g) => g.id === id && !g.deletedAt)).filter((g): g is NonNullable<typeof g> => !!g).sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId) || a.name.localeCompare(b.name, 'pt-BR'))
  const canWrite = status === 'completa' || !!sagaReview
  const writeLabel = sagaReview ? (sagaReview.status === 'rascunho' ? 'Continuar a avaliação' : 'Editar a avaliação') : 'Escrever avaliação da saga'
  const progText = `${st.read} de ${total} ${total === 1 ? 'livro lido' : 'livros lidos'}${st.pages ? ` · ${fmt(st.pagesRead)} de ${fmt(st.pages)} páginas` : ''}`
  const fav = (cls?: string) => <FavStar className={cls} on={saga.favorite} label={saga.name} onChange={(favorite) => update.mutate({ id: saga.id, patch: { favorite } })} />

  const compactHero = (
        <ItemHero
          back={{ label: backLabel, onClick: onBack }}
          kind="Saga"
          title={saga.name}
          subtitle={author ? `de ${author.split(',')[0]}` : undefined}
          media={<Poster src={saga.cover ?? first?.cover} title={saga.name} className="poster-lg book-cover" />}
          actions={
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
                <Pencil /> Editar a saga
              </Button>
              {fav()}
            </>
          }
          peekInfo={{
            caps: (
              <>
                <span className="ph-cap is-main">{SAGA_STATUS_LABELS[status]}</span>
                {st.genre && <span className="ph-cap">{st.genre}</span>}
                {sagaReview?.rating ? (
                  <span className="ph-cap">
                    <Stars value={sagaReview.rating} />
                  </span>
                ) : null}
              </>
            ),
            extra: (
              <div className="flex flex-col gap-1">
                <span className="goal-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
                  <i style={{ width: `${Math.min(100, pct)}%` }} />
                </span>
                <small className="text-muted">{progText}</small>
              </div>
            ),
            facts: [
              { k: 'Livros', v: `${st.read} de ${total} lidos` },
              { k: 'Agora', v: reading ? `${reading.title} (nº ${numOf(reading)})` : next ? `Próximo: ${next.title}` : null },
              { k: 'Anos', v: st.years },
              { k: 'Comecei', v: started ? monthYear(started) : null },
              { k: 'Terminei', v: finished ? monthYear(finished) : null },
            ],
            text: saga.synopsis,
          }}
        />
  )
  if (inPeek)
    return (
      <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Saga: ${saga.name}`}>
        {compactHero}
        <SagaDialog saga={saga} open={editing} onOpenChange={setEditing} />
      </ItemPage>
    )

  // na faixa: a capa da saga (se tiver) e os primeiros livros, de pé
  const standing: (HardLike & { genreIds?: string[] })[] = [...(saga.cover ? [sagaAsBook(saga, first)] : []), ...books].slice(0, 3)
  const about = [
    { k: 'Autora', v: author ?? '—' },
    { k: 'Livros', v: `${total} (${st.read} ${st.read === 1 ? 'lido' : 'lidos'})` },
    { k: 'Páginas', v: st.pages ? `${fmt(st.pagesRead)} de ${fmt(st.pages)}` : '—' },
    { k: 'Anos', v: st.years ?? '—' },
    { k: 'Comecei', v: started ? monthYear(started) : '—' },
    { k: 'Terminei', v: finished ? monthYear(finished) : '—' },
    { k: 'Formato', v: formats.join(' · ') || '—' },
  ]
  const since = started ? (finished ? `Lida de ${monthYear(started)} a ${monthYear(finished)}` : `Lendo desde ${monthYear(started)}`) : null
  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Saga: ${saga.name}`}>
      {inSide ? compactHero : (<header className="bk-hero sg-hero" style={{ '--bc': bc } as React.CSSProperties}>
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
            {sagaReview?.rating ? <Stars value={sagaReview.rating} className="sg-stars" /> : null}
            <div className="sg-bar" aria-hidden>
              <i style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <p className="bk-sub sg-prog">{progText}</p>
            <div className="bk-btns">
              <span className="sg-status">{SAGA_STATUS_LABELS[status]}</span>
              {next && (
                <button type="button" className="bk-btn is-main" onClick={() => openBookFull(next.id)}>
                  {reading ? 'Continuar' : 'Começar'}: livro {numOf(next)}
                </button>
              )}
              {canWrite && (
                <button type="button" className="bk-btn" onClick={writeSaga}>
                  {writeLabel}
                </button>
              )}
              <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
                <Pencil aria-hidden /> Editar a saga
              </button>
              {fav('bk-fav')}
            </div>
          </div>
        </div>
      </header>)}

      <div className="sg-top">
        <div className="sg-top-side">
          <ReviewMini review={sagaReview} title="Minha avaliação da saga" onAll={sagaReview ? () => setTab('avaliacao') : undefined} onWrite={writeSaga} notYet={!sagaReview && status !== 'completa' && 'A avaliação da saga abre quando você terminar todos os livros.'} />
          {since && <small className="sg-since">{since}</small>}
        </div>
        <section className="sg-about" aria-label="Sobre a saga">
          <h2>Sobre a saga</h2>
          <dl className="sg-facts">
            {about.slice(0, 1).map((r) => (
              <div key={r.k}>
                <dt>{r.k}</dt>
                <dd>{r.v}</dd>
              </div>
            ))}
            <div>
              <dt>Gênero</dt>
              <dd>
                {sagaGenres.length
                  ? sagaGenres.slice(0, 3).map((g, i) => (
                      <span key={g.id}>
                        {i > 0 && ' · '}
                        <Link to="/ver/$tipo/$id" params={{ tipo: 'genero', id: g.id } as never}>
                          {g.name}
                        </Link>
                      </span>
                    ))
                  : '—'}
              </dd>
            </div>
            {about.slice(1).map((r) => (
              <div key={r.k}>
                <dt>{r.k}</dt>
                <dd>{r.v}</dd>
              </div>
            ))}
          </dl>
          <h3>Sinopse</h3>
          {saga.synopsis ? <ExpandText text={saga.synopsis} className="sg-about-syn" lines={4} /> : <p className="item-empty">Sem sinopse. Toque em Editar a saga para escrever.</p>}
        </section>
      </div>

      <div className="sg-tabs" id="sg-tabs">
        <ItemTabs
          tabs={[
            { id: 'livros', label: `Livros · ${total}` },
            { id: 'avaliacao', label: 'Avaliação completa' },
            { id: 'citacoes', label: `Citações · ${quotes.length}` },
            { id: 'tempo', label: 'Linha do tempo' },
            { id: 'ligacoes', label: 'Ligações' },
            { id: 'notas', label: 'Notas' },
          ]}
          value={tab}
          onChange={setTab}
          label="Partes da saga"
        />
      </div>

      {tab === 'livros' && (
        <section className="sg-pane-wide card flex flex-col gap-3" aria-label="Os livros da saga">
          <div className="saga-sec">
            <h2>Os livros, na ordem</h2>
            {books.length > 0 && <span className="sg-hint">toque num livro para abrir a paginazinha dele</span>}
          </div>
          <ol className="sg-books" aria-label="Os livros da saga em ordem">
            {books.map((b) => {
              const p = readingPct(b)
              const n = numOf(b)
              return (
                <li key={b.id}>
                  <button type="button" className={cn('sg-book', b.status === 'lendo' && 'is-now', b.status === 'lido' && 'is-done')} onClick={() => openBook(b.id)} aria-label={`Livro ${n}: ${b.title}`}>
                    <HardBook book={b} color={genrePair(genres, b.genreIds).genre?.color} className="hc-xs" />
                    <span className="sg-book-text">
                      <span className="sg-book-top">
                        <span className="sg-book-n">Nº {n}</span>
                        {b.status === 'lendo' && <span className="sg-now">Lendo agora</span>}
                      </span>
                      <b>{b.title}</b>
                      <small>
                        {b.status === 'lido'
                          ? ['Lido', b.startedOn && b.finishedOn ? `${monthYear(b.startedOn)} a ${monthYear(b.finishedOn)}` : b.finishedOn ? `em ${monthYear(b.finishedOn)}` : null].filter(Boolean).join(' · ')
                          : b.status === 'lendo'
                            ? b.pages ? `Página ${b.currentPage ?? 0} de ${b.pages}` : 'Lendo'
                            : BOOK_STATUS_LABELS[b.status]}
                      </small>
                      {b.status === 'lendo' && p !== null && (
                        <span className="goal-bar sg-vol-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
                          <i style={{ width: `${p}%` }} />
                        </span>
                      )}
                      {b.rating ? <Stars value={b.rating} className="stars-sm" /> : null}
                      <small>{[b.pages ? `${b.pages} páginas` : null, b.quotes.length ? `${b.quotes.length} ${b.quotes.length === 1 ? 'citação' : 'citações'}` : null].filter(Boolean).join(' · ')}</small>
                    </span>
                  </button>
                </li>
              )
            })}
            {Array.from({ length: total - books.length }, (_, i) => (
              <li key={`falta-${i}`}>
                <div className="sg-book is-ghost">
                  <span className="sg-ghost-cover" aria-hidden />
                  <span className="sg-book-text">
                    <span className="sg-book-n">Nº {books.length + i + 1}</span>
                    <b>Livro {books.length + i + 1}</b>
                    <small>Ainda não está na sua Biblioteca</small>
                    <Button size="sm" variant="secondary" className="self-start" onClick={() => setEditing(true)}>
                      <Plus /> Pôr livro
                    </Button>
                  </span>
                </div>
              </li>
            ))}
          </ol>
          {books.length === 0 && <p className="item-empty">Nenhum livro nesta saga ainda. Toque em Editar a saga para pôr os livros.</p>}
        </section>
      )}

      {tab === 'avaliacao' && (
        <div className="sg-pane flex flex-col gap-4">
          <ReviewView type="saga" review={sagaReview} heading="Review da saga" empty="Quando terminar todos os livros, escreva com as perguntinhas guiadas: o que achou da saga, personagens, o livro favorito, como se sentiu e a nota." onWrite={writeSaga} notYet={!sagaReview && status !== 'completa' && 'A avaliação da saga abre quando você terminar todos os livros.'} />
          {books.some((b) => b.rating) && (
            <section className="card flex flex-col gap-2" aria-label="A nota de cada livro">
              <h2 className="item-panel-title">A nota de cada livro</h2>
              <ul className="sg-rates">
                {books.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => openBook(b.id)}>
                      <span className="sg-book-n">Nº {numOf(b)}</span> {b.title}
                    </button>
                    {b.rating ? <Stars value={b.rating} className="stars-sm" /> : <small className="text-muted">sem nota</small>}
                  </li>
                ))}
              </ul>
            </section>
          )}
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
                  <button type="button" className="text-xs text-muted" onClick={() => openBook(b.id)}>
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
                  <button type="button" onClick={() => openBook(b.id)}>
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

      {tab === 'ligacoes' && (
        <section className="sg-pane card flex flex-col gap-3" aria-label="Ligações da saga">
          <h2 className="item-panel-title">Links</h2>
          {saga.links.length ? (
            <div className="bk-links">
              {saga.links.map((l, i) => (
                <a key={i} href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              ))}
            </div>
          ) : (
            <p className="item-empty">Nenhum link ainda (site da autora, Skoob, onde comprar…). Ponha em Editar a saga.</p>
          )}
          <h2 className="item-panel-title">Gêneros</h2>
          {sagaGenres.length ? (
            <div className="bk-links">
              {sagaGenres.map((g) => (
                <Link key={g.id} to="/ver/$tipo/$id" params={{ tipo: 'genero', id: g.id } as never}>
                  {g.name}
                </Link>
              ))}
            </div>
          ) : (
            <p className="item-empty">Os gêneros dos livros da saga aparecem aqui.</p>
          )}
          <h2 className="item-panel-title">Os livros</h2>
          <div className="bk-links">
            {books.map((b) => (
              <button key={b.id} type="button" className="bk-link-btn" onClick={() => openBookFull(b.id)}>
                {b.title} ›
              </button>
            ))}
          </div>
        </section>
      )}

      {tab === 'notas' && <SagaNotes key={saga.id} value={saga.notes ?? ''} onSave={(notes) => update.mutate({ id: saga.id, patch: { notes: notes.trim() || null } })} />}

      <SagaDialog saga={saga} open={editing} onOpenChange={setEditing} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}

/** Notas da saga: um espaço livre, que salva quando você sai do campo. */
function SagaNotes({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  return (
    <section className="sg-pane card flex flex-col gap-2" aria-label="Notas">
      <p className="m-0 text-sm text-muted">Teorias, personagens favoritos, o que lembrar antes do próximo livro… Separe em seções se quiser. Salva sozinho quando você sai do campo.</p>
      <SectionedNote label="Notas da saga" initial={value} maxLength={4000} onSave={onSave} />
    </section>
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
  const flow = useCreateFlow('saga')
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
    if (!saga) return flow.after(id, () => (onCreated?.(id), onDone()), 'Saga criada')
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
        {!saga && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        {!saga && !onCreated && <AndOpenButton flow={flow} />}
        <Button type="submit">{saga ? 'Salvar' : 'Criar saga'}</Button>
      </div>
    </form>
  )
}
