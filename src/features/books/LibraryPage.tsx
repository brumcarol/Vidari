import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { Book } from '@/domain/entities'
import { bookCounts, bookStatusPatch, booksToReview, logPage, readingPct, readingYear } from '@/domain/books'
import { topGenresOf } from '@/domain/genres'
import { sagaBooks, sagaStatus } from '@/domain/sagas'
import { fmtRating } from '@/domain/watch'
import { dateShort, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { newId } from '@/lib/id'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { Poster, Stars } from '../watch/parts'
import { dayIndex } from '../watch/WatchPage'
import { DrawButton } from '../draw/DrawDialog'
import { PeekPencil } from '../calendar/ItemPencil'
import { HubPanel, PanelEmpty, PanelNums, WaitRail } from '../common/HubPanel'
import { usePreference } from '../prefs/usePreference'
import { HardBook } from './HardBook'

const EMPTY: never[] = []

/** Biblioteca: o resumo das leituras, com atalhos para Livros, Estante, Sagas e Avaliações. */
export function LibraryPage() {
  const page = pageByKey('biblioteca')!
  const today = todayISO()
  const navigate = useNavigate()
  const books = useCollection('books').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const c = bookCounts(books)
  const pending = booksToReview(books, reviews)
  const sagas = (useCollection('sagas').data ?? EMPTY).filter((x) => !x.deletedAt)
  const sagaSt = sagas.map((sg) => ({ sg, st: sagaStatus(sg, sagaBooks(books, sg.id)) }))
  const sagaPending = sagaSt.filter(({ sg, st }) => st === 'completa' && !reviews.some((r) => r.targetType === 'saga' && r.targetId === sg.id && r.status === 'feita')).length
  const sagaReading = sagaSt.filter((x) => x.st === 'lendo').length
  const written = reviews.filter((r) => r.status === 'feita' && ((r.targetType === 'livro' && books.some((b) => b.id === r.targetId)) || (r.targetType === 'saga' && sagas.some((x) => x.id === r.targetId)))).length
  const reading = books.filter((b) => b.status === 'lendo').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const year = today.slice(0, 4)
  const ys = readingYear(books, year)
  const tops = topGenresOf(genres, ys.done)
  const read = books.filter((b) => b.status === 'lido').sort((a, b) => (b.finishedOn ?? '').localeCompare(a.finishedOn ?? ''))
  const last = read.filter((b) => b.rating).slice(0, 12)
  const shelf = read.slice(0, 14)
  const quotes = books
    .flatMap((b) => b.quotes.filter((q) => q.text.trim()).map((q) => ({ b, q })))
    .sort((x, y) => y.b.updatedAt.localeCompare(x.b.updatedAt))
    .slice(0, 12)
  const open = (b: Book) => void navigate({ to: '/biblioteca/livros', search: { b: b.id } })

  const info = {
    'biblioteca-livros': `${c.todos} ${c.todos === 1 ? 'livro' : 'livros'} · ${c.quero} para ler`,
    'biblioteca-estante': `${c.lido} ${c.lido === 1 ? 'livro lido' : 'livros lidos'}`,
    'biblioteca-sagas': `${sagas.length} ${sagas.length === 1 ? 'saga' : 'sagas'} · ${sagaReading} em andamento`,
    'biblioteca-avaliacoes': `${pending.length + sagaPending} para escrever · ${written} ${written === 1 ? 'escrita' : 'escritas'}`,
  }

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <SubpageHub parent="biblioteca" label="Partes da Biblioteca" info={info} />
        <HubPanel
          pageKey="biblioteca"
          pageLabel="Biblioteca"
          tools={<DrawButton kind="livro" />}
          blocks={[
            { id: 'lendo', title: 'Lendo agora', size: 'g', fit: true, bare: 'hero', body: <OpenBook list={reading} today={today} onOpen={open} /> },
            {
              id: 'estante',
              title: 'Últimos lidos',
              label: 'Estante',
              size: 'g',
              fit: true,
              action: (
                <Link to="/biblioteca/estante" className="text-brand">
                  abrir a Estante ›
                </Link>
              ),
              body: shelf.length ? <ShelfBit books={shelf} onOpen={open} /> : <PanelEmpty>Os livros lidos aparecem aqui na prateleira.</PanelEmpty>,
            },
            {
              id: 'citacoes',
              title: 'Citações guardadas',
              w: 1.75,
              fit: true,
              body: <Quotes quotes={quotes} today={today} onOpen={open} />,
            },
            { id: 'meta', title: `Meta de ${year}`, label: 'Meta de leitura do ano', w: 1.25, fit: true, bare: 'hero', body: <ReadingGoal year={year} books={ys.done} done={ys.lidos} pages={ys.paginas} media={ys.media} /> },
            {
              id: 'ultimos',
              title: 'As últimas notas',
              label: 'Últimos lidos',
              w: 1.75,
              fit: true,
              body: last.length ? (
                <div className="p-rail" role="list" aria-label="Últimos lidos">
                  {last.map((b) => (
                    <button key={b.id} type="button" role="listitem" onClick={() => open(b)} aria-label={`Abrir ${b.title}`}>
                      <HardBook book={b} />
                      <b>{b.title}</b>
                      {b.rating ? <Stars value={b.rating} className="stars-sm" /> : null}
                      {b.finishedOn && <small>{dateShort(b.finishedOn)}</small>}
                    </button>
                  ))}
                </div>
              ) : (
                <PanelEmpty>Quando der nota a um livro lido, ele aparece aqui.</PanelEmpty>
              ),
            },
            {
              id: 'avaliar',
              title: 'Para avaliar',
              w: 1.25,
              fit: true,
              action: (
                <Link to={"/biblioteca/diario-de-leitura" as never} search={{ parte: "avaliacoes" } as never} className="text-brand">
                  abrir ›
                </Link>
              ),
              body: pending.length ? (
                <WaitRail
                  label="Livros para avaliar"
                  rows={pending.slice(0, 12).map((x) => ({ key: x.book.id, title: x.book.title, sub: [x.draft ? 'rascunho' : null, x.date ? dateShort(x.date) : null].filter(Boolean).join(' · '), art: <HardBook book={x.book} />, onOpen: () => void navigate({ to: '/biblioteca/diario-de-leitura' as never, search: { parte: 'avaliacoes' } as never }) }))}
                />
              ) : (
                <PanelEmpty>Nenhuma avaliação esperando.</PanelEmpty>
              ),
            },
            {
              id: 'ano',
              title: `O seu ${year}`,
              label: 'O seu ano de leitura',
              size: 'p',
              fit: true,
              hidden: true,
              body: (
                <>
                  <PanelNums
                    items={[
                      { n: ys.lidos, label: ys.lidos === 1 ? 'livro lido' : 'livros lidos' },
                      { n: ys.paginas.toLocaleString('pt-BR'), label: 'páginas' },
                      { n: ys.media ? `${fmtRating(ys.media)}★` : '—', label: 'nota média' },
                    ]}
                  />
                  <span className="text-xs text-muted">
                    {tops.length ? (
                      <>
                        Gêneros mais lidos: {tops.map((g) => `${g.genre.name} (${g.count})`).join(' · ')} ·{' '}
                        <Link to="/generos" className="text-brand">
                          ver Gêneros
                        </Link>
                      </>
                    ) : (
                      'Os gêneros mais lidos aparecem aqui quando você ligar gêneros aos livros que terminou.'
                    )}
                  </span>
                </>
              ),
            },
          ]}
        />
      </div>
    </>
  )
}

/** O livro da vez aberto (23/12): numa página, o livro de capa dura de verdade; na outra, onde ela está, para anotar. */
function OpenBook({ list, today, onOpen }: { list: Book[]; today: string; onOpen: (b: Book) => void }) {
  const update = useUpdate('books')
  const [picked, setPicked] = useState<string | null>(null)
  const [page, setPage] = useState('')
  const [note, setNote] = useState('')
  const insertEntry = useInsert('reading_entries')
  const b = list.find((x) => x.id === picked) ?? list[0]
  if (!b)
    return (
      <div className="obook is-empty">
        <div className="obook-r">
          <small>Lendo agora</small>
          <h3>Nenhum livro aberto</h3>
          <p>Nenhum livro em andamento. Quando marcar um como Lendo, ele aparece aqui para você anotar a página.</p>
        </div>
      </div>
    )
  const pct = readingPct(b)
  const save = () => {
    const n = Number(page)
    if (!page.trim() || !Number.isFinite(n)) return
    update.mutate({ id: b.id, patch: logPage(b, n, today, newId().slice(0, 8)) })
    // com comentário, vira também um registro no Diário de leitura
    if (note.trim()) insertEntry.mutate({ bookId: b.id, date: today, page: Math.min(n, b.pages ?? n), pageFrom: b.currentPage ?? null, minutes: null, topic: null, chapter: null, body: note.trim(), feelings: [], liked: null, disliked: null, reflections: null, quotes: [], photos: [] })
    setPage('')
    setNote('')
  }
  const others = list.filter((x) => x.id !== b.id)
  return (
    <div className="obook">
      <div className="obook-l">
        <button type="button" className="obook-cover" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title}`}>
          <HardBook book={b} />
        </button>
      </div>
      <div className="obook-r">
        <small>Lendo agora</small>
        <span className="flex min-w-0 items-start gap-1.5">
          <h3>{b.title}</h3>
          <PeekPencil tipo="livro" id={b.id} title={b.title} />
        </span>
        {b.author && <p>{b.author}</p>}
        <div className="obook-n">
          {b.currentPage ? (
            <>
              <b>{b.currentPage}</b>
              <span>{[b.pages ? `de ${b.pages} páginas` : 'páginas lidas', pct !== null ? `${pct}%` : null].filter(Boolean).join(' · ')}</span>
            </>
          ) : (
            <span>ainda sem página anotada</span>
          )}
        </div>
        <span className="obook-bar" aria-hidden>
          <i style={{ width: `${pct ?? 0}%` }} />
        </span>
        <div className="obook-up">
          <input
            inputMode="numeric"
            placeholder="página"
            aria-label={`Página em que estou em ${b.title}`}
            value={page}
            onChange={(e) => setPage(e.target.value.replace(/\D/g, '').slice(0, 5))}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
          <input className="is-note" placeholder="um comentário (opcional)" aria-label={`Comentário sobre ${b.title}`} value={note} maxLength={4000} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          <Button size="sm" onClick={save} disabled={!page.trim()}>
            Anotar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: b.id, patch: bookStatusPatch(b, 'lido', today) })}>
            Terminei
          </Button>
        </div>
        {others.length > 0 && (
          <ul className="obook-more" aria-label="Também lendo">
            <li aria-hidden>
              <small>Também lendo</small>
            </li>
            {others.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => (setPicked(x.id), setPage(''), setNote(''))} aria-label={`Abrir nas páginas: ${x.title}`}>
                  <Poster src={x.cover} title={x.title} className="poster-xs" />
                  <b>{x.title}</b>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** Uma citação de cada vez, grande; a do dia primeiro, e “outra” passa para a próxima. */
function Quotes({ quotes, today, onOpen }: { quotes: { b: Book; q: Book['quotes'][number] }[]; today: string; onOpen: (b: Book) => void }) {
  const [step, setStep] = useState(0)
  if (!quotes.length)
    return <PanelEmpty>As frases que você guardar na página de cada livro aparecem aqui.</PanelEmpty>
  const { b, q } = quotes[(dayIndex(today, quotes.length) + step) % quotes.length]!
  return (
    <div className="big-quote">
      <button type="button" className="bq-cover" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title}`}>
        <HardBook book={b} />
      </button>
      <div>
        <p>Frase que você guardou de {b.title}</p>
        <blockquote className={cn(q.text.length > 160 && 'is-long')}>“{q.text}”</blockquote>
        <p>
          {q.page ? <span>página {q.page}</span> : null}
          {quotes.length > 1 && (
            <button type="button" onClick={() => setStep((n) => n + 1)}>
              ver outra frase ›
            </button>
          )}
        </p>
      </div>
    </div>
  )
}

/** A meta de livros do ano: ela escolhe o número e a barrinha anda sozinha com os livros terminados. */
function ReadingGoal({ year, books, done, pages, media }: { year: string; books: Book[]; done: number; pages: number; media: number | null }) {
  const { value, save } = usePreference<{ goals: Record<string, number> }>('meta-leitura', { goals: {} })
  const goal = value.goals[year] ?? 0
  const [draft, setDraft] = useState('')
  const set = () => {
    const n = Number(draft)
    if (!draft.trim() || !Number.isFinite(n)) return
    save({ goals: { ...value.goals, [year]: n } })
    setDraft('')
  }
  return (
    <div className="goal-pile">
      <div className="goal-tx">
        <h3>
          <b>{done}</b> {done === 1 ? 'livro lido' : 'livros lidos'} em {year}
        </h3>
        <p>{[`${pages.toLocaleString('pt-BR')} páginas`, media ? `nota média ${fmtRating(media)}` : null].filter(Boolean).join(' · ')}</p>
        {goal > 0 && (
          <>
            <span className="goal-bar" role="img" aria-label={`${done} de ${goal} livros da meta`}>
              <i style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
            </span>
            <p>{done >= goal ? `Meta de ${goal} livros alcançada!` : `Meta de ${goal} livros: faltam ${goal - done}`}</p>
          </>
        )}
        <div className="goal-set">
          <input className="input input-sm" inputMode="numeric" placeholder={goal ? String(goal) : 'meta'} aria-label={`Meta de livros em ${year}`} value={draft} onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), set())} />
          <Button size="sm" variant="secondary" onClick={set} disabled={!draft.trim()}>
            {goal ? 'Mudar meta' : 'Pôr meta'}
          </Button>
        </div>
      </div>
      <ol className="goal-months" aria-label={`Livros lidos em ${year}, por mês`}>
        {MONTHS.map((m, i) => {
          const mine = books.filter((b) => Number(b.finishedOn!.slice(5, 7)) === i + 1)
          return (
            <li key={m} aria-label={`${m}: ${mine.length}`} title={mine.map((b) => b.title).join(', ') || undefined}>
              <span aria-hidden>
                {mine.length > 7 && <em>+{mine.length - 7}</em>}
                {mine.slice(0, 7).map((b, k) => (
                  <i key={b.id} style={{ width: `${76 + ((i * 7 + k * 11) % 24)}%`, background: PILE[(i * 3 + k) % PILE.length] }} />
                ))}
              </span>
              <small>{m}</small>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const PILE = ['#24485a', '#7a2f3d', '#2f5a48', '#33305a', '#8fb3c7', '#5a3a2e', '#a9563f', '#4b2f56']

/** Um pedacinho da Estante: os últimos lidos de capa dura, na prateleira (23/12: eram as lombadas). */
function ShelfBit({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  return (
    <div className="wood-case">
      <div className="wood-row is-hard" role="list" aria-label="Últimos lidos na prateleira">
        {books.map((b) => (
          <button key={b.id} type="button" role="listitem" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title}`} title={b.title}>
            <HardBook book={b} />
          </button>
        ))}
      </div>
    </div>
  )
}
