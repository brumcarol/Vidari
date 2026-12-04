import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { Book } from '@/domain/entities'
import { bookCounts, bookStatusPatch, booksToReview, logPage, readingPct, readingYear } from '@/domain/books'
import { topGenresOf } from '@/domain/genres'
import { fmtRating } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { PageHeader } from '../common/PageHeader'
import { Poster } from '../watch/parts'

const EMPTY: never[] = []

/** Biblioteca: o resumo das leituras, com atalhos para Livros, Estante e Avaliações. */
export function LibraryPage() {
  const page = pageByKey('biblioteca')!
  const today = todayISO()
  const navigate = useNavigate()
  const books = useCollection('books').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const c = bookCounts(books)
  const pending = booksToReview(books, reviews)
  const written = reviews.filter((r) => r.status === 'feita' && r.targetType === 'livro').length
  const reading = books.filter((b) => b.status === 'lendo').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const year = today.slice(0, 4)
  const ys = readingYear(books, year)
  const tops = topGenresOf(genres, ys.done)

  const cards = [
    { to: '/biblioteca/livros', title: 'Livros', line: `${c.todos} ${c.todos === 1 ? 'livro' : 'livros'} · ${c.quero} para ler` },
    { to: '/biblioteca/estante', title: 'Estante', line: `${c.lido} ${c.lido === 1 ? 'livro lido' : 'livros lidos'}` },
    { to: '/biblioteca/avaliacoes', title: 'Avaliações', line: `${pending.length} para escrever · ${written} ${written === 1 ? 'escrita' : 'escritas'}` },
  ] as const

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="watch-cards">
          {cards.map((x, i) => (
            <Link key={x.to} to={x.to} className={i === 2 ? 'card watch-card is-soft' : 'card watch-card'}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="watch-card-title">{x.title}</span>
                <span className="text-sm text-muted">{x.line}</span>
              </span>
              <span className="btn btn-primary btn-sm" aria-hidden>
                Abrir →
              </span>
            </Link>
          ))}
        </div>

        <div className="grid gap-5 tablet:grid-cols-2">
          <section className="card flex flex-col gap-3" aria-label="Lendo agora">
            <span className="lab">Lendo agora</span>
            {reading.length === 0 && <p className="m-0 text-sm text-muted">Nenhum livro em andamento. Quando marcar um como Lendo, ele aparece aqui para você anotar a página.</p>}
            {reading.map((b) => (
              <Reading key={b.id} b={b} today={today} onOpen={() => void navigate({ to: '/biblioteca/livros', search: { b: b.id } })} />
            ))}
          </section>

          <section className="card flex flex-col gap-3" aria-label="O seu ano de leitura">
            <span className="lab">O seu {year}</span>
            <div className="grid grid-cols-3 gap-2">
              <div className="watch-stat">
                <b>{ys.lidos}</b>
                <span>{ys.lidos === 1 ? 'livro lido' : 'livros lidos'}</span>
              </div>
              <div className="watch-stat">
                <b>{ys.paginas.toLocaleString('pt-BR')}</b>
                <span>páginas</span>
              </div>
              <div className="watch-stat">
                <b>{ys.media ? `${fmtRating(ys.media)}★` : '—'}</b>
                <span>nota média</span>
              </div>
            </div>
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
          </section>
        </div>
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
        <b className="truncate text-sm">{b.title}</b>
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
