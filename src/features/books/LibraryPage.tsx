import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { Book } from '@/domain/entities'
import { bookCounts, bookDims, bookStatusPatch, booksToReview, logPage, readingPct, readingYear } from '@/domain/books'
import { topGenresOf } from '@/domain/genres'
import { sagaBooks, sagaStatus } from '@/domain/sagas'
import { fmtRating } from '@/domain/watch'
import { dateShort, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { Poster } from '../watch/parts'
import { DrawButton } from '../draw/DrawDialog'
import { PeekPencil } from '../calendar/ItemPencil'
import { HubPanel, PanelEmpty, PanelNums, PanelRow } from '../common/HubPanel'
import { usePreference } from '../prefs/usePreference'
import { SpineFace, useSpineFonts } from './Spine'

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
  const written = reviews.filter((r) => r.status === 'feita' && (r.targetType === 'livro' || (r.targetType === 'saga' && sagas.some((x) => x.id === r.targetId)))).length
  const reading = books.filter((b) => b.status === 'lendo').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const year = today.slice(0, 4)
  const ys = readingYear(books, year)
  const tops = topGenresOf(genres, ys.done)
  const read = books.filter((b) => b.status === 'lido').sort((a, b) => (b.finishedOn ?? '').localeCompare(a.finishedOn ?? ''))
  const last = read.filter((b) => b.finishedOn).slice(0, 12)
  const shelf = read.slice(0, 22)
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
            {
              id: 'lendo',
              title: 'Lendo agora',
              size: 'm',
              body: (
                <>
                  {reading.length === 0 && <PanelEmpty>Nenhum livro em andamento. Quando marcar um como Lendo, ele aparece aqui para você anotar a página.</PanelEmpty>}
                  {reading.map((b) => (
                    <Reading key={b.id} b={b} today={today} onOpen={() => open(b)} />
                  ))}
                </>
              ),
            },
            {
              id: 'meta',
              title: `Meta de ${year}`,
              label: 'Meta de leitura do ano',
              size: 'm',
              body: <ReadingGoal year={year} done={ys.lidos} pages={ys.paginas} media={ys.media} />,
            },
            {
              id: 'estante',
              title: 'Estante',
              size: 'm',
              action: (
                <Link to="/biblioteca/estante" className="text-brand">
                  abrir ›
                </Link>
              ),
              body: shelf.length ? <ShelfBit books={shelf} onOpen={open} /> : <PanelEmpty>Os livros lidos aparecem aqui como lombadas.</PanelEmpty>,
            },
            {
              id: 'ultimos',
              title: 'Últimos lidos',
              size: 'm',
              body: last.length ? (
                <div className="panel-posters" role="list" aria-label="Últimos lidos">
                  {last.map((b) => (
                    <button key={b.id} type="button" role="listitem" onClick={() => open(b)} aria-label={`Abrir ${b.title}`}>
                      <Poster src={b.cover} title={b.title} className="poster-sm" />
                      <small>{b.title}</small>
                      <small className="text-muted">{[b.rating ? `${fmtRating(b.rating)}★` : null, b.finishedOn ? dateShort(b.finishedOn) : null].filter(Boolean).join(' · ')}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <PanelEmpty>Quando terminar um livro, ele aparece aqui.</PanelEmpty>
              ),
            },
            {
              id: 'citacoes',
              title: 'Citações guardadas',
              size: 'm',
              body: quotes.length ? (
                <ul className="panel-quotes" aria-label="Citações guardadas">
                  {quotes.map(({ b, q }) => (
                    <li key={`${b.id}-${q.id}`}>
                      <blockquote>“{q.text}”</blockquote>
                      <button type="button" className="text-xs text-muted" onClick={() => open(b)}>
                        {b.title}
                        {q.page ? `, p. ${q.page}` : ''}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <PanelEmpty>As citações que você guardar na página de cada livro aparecem aqui.</PanelEmpty>
              ),
            },
            {
              id: 'avaliar',
              title: 'Para avaliar',
              size: 'm',
              action: (
                <Link to={"/biblioteca/diario-de-leitura" as never} search={{ parte: "avaliacoes" } as never} className="text-brand">
                  abrir ›
                </Link>
              ),
              body: pending.length ? (
                pending.slice(0, 8).map((x) => <PanelRow key={x.book.id} media={<Poster src={x.book.cover} title={x.book.title} className="poster-xs" />} title={x.book.title} sub={[x.draft ? 'rascunho' : 'para escrever', x.date ? dateShort(x.date) : null].filter(Boolean).join(' · ')} onOpen={() => void navigate({ to: '/biblioteca/diario-de-leitura' as never, search: { parte: 'avaliacoes' } as never })} />)
              ) : (
                <PanelEmpty>Nenhuma avaliação esperando.</PanelEmpty>
              ),
            },
            {
              id: 'ano',
              title: `O seu ${year}`,
              label: 'O seu ano de leitura',
              size: 'p',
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

function Reading({ b, today, onOpen }: { b: Book; today: string; onOpen: () => void }) {
  const update = useUpdate('books')
  const [page, setPage] = useState('')
  const pct = readingPct(b)
  const save = () => {
    const n = Number(page)
    if (!page.trim() || !Number.isFinite(n)) return
    update.mutate({ id: b.id, patch: logPage(b, n, today, newId().slice(0, 8)) })
    setPage('')
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="poster-btn" onClick={onOpen} aria-label={`Abrir ${b.title}`}>
        <Poster src={b.cover} title={b.title} className="poster-xs" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <b className="truncate text-sm">{b.title}</b>
          <PeekPencil tipo="livro" id={b.id} title={b.title} />
        </span>
        <span className="text-xs text-muted">{[b.currentPage ? `página ${b.currentPage}${b.pages ? ` de ${b.pages}` : ''}` : 'ainda sem página', pct !== null ? `${pct}%` : null].filter(Boolean).join(' · ')}</span>
        <span className="goal-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
          <i style={{ width: `${pct ?? 0}%` }} />
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <input className="input input-sm w-20" inputMode="numeric" placeholder="página" aria-label={`Página em que estou em ${b.title}`} value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, '').slice(0, 5))} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), save())} />
        <Button size="sm" variant="secondary" onClick={save} disabled={!page.trim()}>
          Anotar
        </Button>
        <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: b.id, patch: bookStatusPatch(b, 'lido', today) })}>
          Terminei
        </Button>
      </div>
    </div>
  )
}

/** A meta de livros do ano: ela escolhe o número e a barrinha anda sozinha com os livros terminados. */
function ReadingGoal({ year, done, pages, media }: { year: string; done: number; pages: number; media: number | null }) {
  const { value, save } = usePreference<{ goals: Record<string, number> }>('meta-leitura', { goals: {} })
  const goal = value.goals[year] ?? 0
  const [draft, setDraft] = useState('')
  const pct = goal ? Math.min(100, Math.round((done / goal) * 100)) : 0
  const set = () => {
    const n = Number(draft)
    if (!draft.trim() || !Number.isFinite(n)) return
    save({ goals: { ...value.goals, [year]: n } })
    setDraft('')
  }
  return (
    <>
      <div className="panel-goal">
        <b>{done}</b>
        <span>{goal ? `de ${goal} livros` : done === 1 ? 'livro lido' : 'livros lidos'}</span>
      </div>
      {goal > 0 && (
        <span className="goal-bar" style={{ '--p': 'var(--bc, var(--v-brand))' } as React.CSSProperties} role="img" aria-label={`${pct}% da meta`}>
          <i style={{ width: `${pct}%` }} />
        </span>
      )}
      <span className="text-xs text-muted">{[`${pages.toLocaleString('pt-BR')} páginas`, media ? `nota média ${fmtRating(media)}★` : null].filter(Boolean).join(' · ')}</span>
      <div className="flex items-center gap-1.5">
        <input className="input input-sm w-20" inputMode="numeric" placeholder={goal ? String(goal) : 'meta'} aria-label={`Meta de livros em ${year}`} value={draft} onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), set())} />
        <Button size="sm" variant="secondary" onClick={set} disabled={!draft.trim()}>
          {goal ? 'Mudar meta' : 'Pôr meta'}
        </Button>
      </div>
    </>
  )
}

/** Um pedacinho da Estante: as lombadas dos últimos lidos, em pé, do tamanho de verdade (em escala). */
function ShelfBit({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  useSpineFonts()
  return (
    <div className="panel-spines" role="list" aria-label="Lombadas dos últimos lidos">
      {books.map((b) => {
        const d = bookDims(b)
        const w = Math.max(9, Math.round(d.t * 7))
        const h = Math.round(d.h * 4.6)
        return (
          <button key={b.id} type="button" role="listitem" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title}`} title={b.title} style={{ width: w, height: h }}>
            <SpineFace book={b} w={w} h={h} />
          </button>
        )
      })}
    </div>
  )
}
