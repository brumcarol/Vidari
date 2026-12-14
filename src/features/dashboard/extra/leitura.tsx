import { useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection, useUpdate } from '@/data/hooks'
import { booksToReview, logPage, readingPct, readingYear, pagesADay } from '@/domain/books'
import { sagaBooks, sagaStatus, sagaTotal } from '@/domain/sagas'
import { episodeLabel, fmtRating, nextEpisode, episodeProgress, toWrite, watchNext, yearStats, reviewLabel } from '@/domain/watch'
import type { Book, Review } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { usePeek } from '@/features/item/peek'
import { Poster, Stars } from '@/features/watch/parts'
import { HardBook, sagaAsBook } from '@/features/books/HardBook'
import { SpineFace, useSpineFonts } from '@/features/books/Spine'
import { DrawButton } from '@/features/draw/DrawDialog'
import { ReviewWriter, type WriterTarget } from '@/features/watch/ReviewWriter'
import { dayIndex, XBar, XCard, XEmpty } from './shared'

/* ---------------- Assistir ---------------- */

export function ContinuarAssistindo() {
  const today = todayISO()
  const titles = (useCollection('titles').data ?? []).filter((t) => t.status === 'assistindo').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const update = useUpdate('titles')
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="assistir" title="Continuar assistindo">
      {titles.length === 0 ? (
        <XEmpty>Nada sendo assistido agora.</XEmpty>
      ) : (
        <ul className="xb-list">
          {titles.map((t) => {
            const next = t.kind === 'serie' ? nextEpisode(t.seasons) : null
            const p = episodeProgress(t.seasons)
            return (
              <li key={t.id} className="xb-media">
                <button type="button" className="poster-btn" onClick={() => peek({ tipo: 'titulo', id: t.id })} aria-label={`Abrir ${t.title}`}>
                  <Poster src={t.poster} title={t.title} className="poster-sm" />
                </button>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <b className="truncate">{t.title}</b>
                  <small className="text-muted">{t.kind === 'filme' ? 'Filme' : next ? `Próximo: ${episodeLabel(next.season.number, next.episode.number)} · ${p.watched} de ${p.total}` : p.total ? `${p.watched} de ${p.total} episódios` : 'Série'}</small>
                  {p.total > 0 && <XBar pct={(p.watched / p.total) * 100} label={`${t.title}: ${p.watched} de ${p.total} episódios`} />}
                  {next && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm self-start"
                      onClick={() => {
                        const patch = watchNext(t, today)
                        if (patch) update.mutate({ id: t.id, patch })
                      }}
                    >
                      +1 episódio
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </XCard>
  )
}

export function QueroVer() {
  const titles = (useCollection('titles').data ?? []).filter((t) => t.status === 'quero').sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.position - b.position)
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="assistir" title="Quero ver" tools={titles.length ? <DrawButton kind="geral" /> : null}>
      {titles.length === 0 ? (
        <XEmpty>A lista “Quero ver” está vazia.</XEmpty>
      ) : (
        <>
          <div className="xb-posters">
            {titles.slice(0, 12).map((t) => (
              <button key={t.id} type="button" className="poster-btn" onClick={() => peek({ tipo: 'titulo', id: t.id })} aria-label={`Abrir ${t.title}`} title={t.title}>
                <Poster src={t.poster} title={t.title} className="poster-fill" />
              </button>
            ))}
          </div>
          <small className="text-muted">
            {titles.length} na lista{titles.length > 12 ? ` · mostrando 12` : ''}
          </small>
        </>
      )}
    </XCard>
  )
}

function YearGrid({ cells }: { cells: { n: string; label: string }[] }) {
  return (
    <div className="xb-year">
      {cells.map((c) => (
        <div key={c.label}>
          <b>{c.n}</b>
          <small>{c.label}</small>
        </div>
      ))}
    </div>
  )
}

export function MeuAnoAssistir() {
  const year = todayISO().slice(0, 4)
  const titles = useCollection('titles').data ?? []
  const s = yearStats(titles, year)
  const min = s.done.reduce((n, t) => n + (t.kind === 'filme' ? (t.minutes ?? 0) : 0), 0)
  return (
    <XCard page="assistir" title={`Meu ano · ${year}`}>
      <YearGrid
        cells={[
          { n: String(s.filmes), label: s.filmes === 1 ? 'filme visto' : 'filmes vistos' },
          { n: String(s.series), label: s.series === 1 ? 'série terminada' : 'séries terminadas' },
          { n: s.media != null ? fmtRating(s.media) : '—', label: 'nota média' },
          { n: min ? `${Math.round(min / 60)}h` : '—', label: 'de filmes' },
        ]}
      />
    </XCard>
  )
}

/* ---------------- Biblioteca ---------------- */

function ReadingRow({ b }: { b: Book }) {
  const today = todayISO()
  const update = useUpdate('books')
  const peek = usePeek((s) => s.open)
  const [page, setPage] = useState('')
  const pct = readingPct(b)
  const perDay = pagesADay(b, today)
  const left = b.pages && b.currentPage != null && perDay ? Math.ceil((b.pages - b.currentPage) / perDay) : null
  const save = () => {
    const n = Number(page)
    if (!page || !Number.isFinite(n) || n < 0) return
    update.mutate({ id: b.id, patch: logPage(b, Math.round(n), today, newId().slice(0, 8)) })
    setPage('')
  }
  return (
    <li className="xb-media">
      <button type="button" className="xb-book" onClick={() => peek({ tipo: 'livro', id: b.id })} aria-label={`Abrir ${b.title}`}>
        <HardBook book={b} />
      </button>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="truncate">{b.title}</b>
        <small className="text-muted">{b.pages ? `página ${b.currentPage ?? 0} de ${b.pages} · ${pct ?? 0}%` : b.currentPage ? `página ${b.currentPage}` : 'começando'}</small>
        {b.pages ? <XBar pct={pct ?? 0} label={`${b.title}: ${pct ?? 0}%`} /> : null}
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <label className="text-xs font-semibold text-muted" htmlFor={`pg-${b.id}`}>
            Estou na página
          </label>
          <input id={`pg-${b.id}`} className="xb-input" inputMode="numeric" value={page} placeholder={String(b.currentPage ?? '')} onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))} />
          <button type="submit" className="btn btn-secondary btn-sm" disabled={!page}>
            Salvar
          </button>
        </form>
        {left != null && left > 0 && <small className="text-muted">No ritmo de agora, termina em {left} {left === 1 ? 'dia' : 'dias'}.</small>}
      </span>
    </li>
  )
}

export function LendoAgora() {
  const books = (useCollection('books').data ?? []).filter((b) => b.status === 'lendo').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <XCard page="biblioteca" title="Lendo agora">
      {books.length === 0 ? (
        <XEmpty>Nenhum livro sendo lido agora.</XEmpty>
      ) : (
        <ul className="xb-list">
          {books.map((b) => (
            <ReadingRow key={b.id} b={b} />
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function MiniEstante() {
  useSpineFonts()
  const year = todayISO().slice(0, 4)
  const books = useCollection('books').data ?? []
  const peek = usePeek((s) => s.open)
  const s = readingYear(books, year)
  const read = [...s.done].sort((a, b) => (a.finishedOn ?? '').localeCompare(b.finishedOn ?? ''))
  const estante = '/biblioteca/estante'
  return (
    <XCard page="biblioteca" title={`Mini estante · ${year}`} to={estante}>
      {read.length === 0 ? (
        <XEmpty>Nenhum livro lido em {year} ainda.</XEmpty>
      ) : (
        <>
          <div className="xb-shelf">
            {read.map((b, i) => {
              const h = 70 + ((b.pages ?? 300) % 5) * 5
              const w = Math.max(12, Math.min(24, Math.round((b.pages ?? 300) / 22)))
              return (
                <button key={b.id} type="button" className="xb-spine" style={{ width: w, height: h, '--i': i } as CSSProperties} onClick={() => peek({ tipo: 'livro', id: b.id })} aria-label={`Abrir ${b.title}`} title={b.title}>
                  <SpineFace book={b} w={w} h={h} />
                </button>
              )
            })}
          </div>
          <small className="text-muted">
            {s.lidos} {s.lidos === 1 ? 'lido' : 'lidos'} em {year} · {s.paginas.toLocaleString('pt-BR')} páginas
          </small>
        </>
      )}
    </XCard>
  )
}

export function SagasAndamento() {
  const books = useCollection('books').data ?? []
  const sagas = (useCollection('sagas').data ?? []).filter((s) => !s.deletedAt)
  const navigate = useNavigate()
  const going = sagas
    .map((sg) => ({ sg, vols: sagaBooks(books, sg.id) }))
    .filter((x) => sagaStatus(x.sg, x.vols) === 'lendo')
  return (
    <XCard page="biblioteca-sagas" title="Sagas em andamento">
      {going.length === 0 ? (
        <XEmpty>Nenhuma saga em andamento.</XEmpty>
      ) : (
        <ul className="xb-list">
          {going.map(({ sg, vols }) => {
            const total = sagaTotal(sg, vols)
            const read = vols.filter((b) => b.status === 'lido').length
            const next = vols.find((b) => b.status !== 'lido')
            return (
              <li key={sg.id}>
                <button type="button" className="xb-media xb-press" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'saga', id: sg.id } } as never)}>
                  <span className="xb-book">
                    <HardBook book={sagaAsBook(sg, vols[0])} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 text-left">
                    <b className="truncate">{sg.name}</b>
                    <small className="text-muted">
                      {read} de {total} lidos{next ? ` · próximo: ${next.title}` : ''}
                    </small>
                    <XBar pct={(read / total) * 100} label={`${sg.name}: ${read} de ${total}`} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </XCard>
  )
}

export function MeuAnoLeitura() {
  const year = todayISO().slice(0, 4)
  const books = useCollection('books').data ?? []
  const s = readingYear(books, year)
  const reading = books.filter((b) => b.status === 'lendo').length
  return (
    <XCard page="biblioteca" title={`Meu ano · ${year}`}>
      <YearGrid
        cells={[
          { n: String(s.lidos), label: s.lidos === 1 ? 'livro lido' : 'livros lidos' },
          { n: s.paginas.toLocaleString('pt-BR'), label: 'páginas' },
          { n: s.media != null ? fmtRating(s.media) : '—', label: 'nota média' },
          { n: String(reading), label: 'lendo agora' },
        ]}
      />
    </XCard>
  )
}

/* ---------------- Avaliações ---------------- */

type Pend = { key: string; label: string; sub: string; poster?: string | null; book?: Book; draft: boolean; date: string | null; target: WriterTarget }

export function ParaEscrever() {
  const titles = useCollection('titles').data ?? []
  const franchises = useCollection('franchises').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const books = useCollection('books').data ?? []
  const sagas = (useCollection('sagas').data ?? []).filter((s) => !s.deletedAt)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const list: Pend[] = []
  for (const p of toWrite(titles, franchises, reviews)) {
    const t = 'kind' in p.source ? p.source : null
    const poster = t?.poster ?? titles.find((x) => x.franchiseId === p.source.id)?.poster
    list.push({ key: JSON.stringify(p.ref), label: p.label, sub: p.kindLabel, poster, draft: p.draft, date: p.date, target: { ref: p.ref, label: p.label, kindLabel: p.kindLabel, poster, finishedOn: p.date, ratingTitleId: p.ref.targetType === 'filme' || p.ref.targetType === 'serie' ? p.ref.targetId : null } })
  }
  for (const p of booksToReview(books, reviews)) list.push({ key: `livro:${p.book.id}`, label: p.book.title, sub: 'Livro', book: p.book, draft: p.draft, date: p.date, target: { ref: { targetType: 'livro', targetId: p.book.id }, label: p.book.title, kindLabel: 'Livro', poster: p.book.cover, finishedOn: p.book.finishedOn ?? null, ratingBookId: p.book.id } })
  for (const sg of sagas) {
    const vols = sagaBooks(books, sg.id)
    if (sagaStatus(sg, vols) !== 'completa') continue
    const r = reviews.find((x) => x.targetType === 'saga' && x.targetId === sg.id)
    if (r?.status === 'feita') continue
    list.push({ key: `saga:${sg.id}`, label: sg.name, sub: 'Saga', book: sagaAsBook(sg, vols[0]) as Book, draft: r?.status === 'rascunho', date: null, target: { ref: { targetType: 'saga', targetId: sg.id }, label: sg.name, kindLabel: 'Saga', poster: sg.cover ?? vols[0]?.cover, finishedOn: null } })
  }
  list.sort((a, b) => Number(b.draft) - Number(a.draft) || (b.date ?? '').localeCompare(a.date ?? ''))
  return (
    <XCard page="avaliacoes" title={list.length ? `Para escrever · ${list.length}` : 'Para escrever'}>
      {list.length === 0 ? (
        <XEmpty>Nada esperando avaliação. ✨</XEmpty>
      ) : (
        <ul className="xb-list">
          {list.slice(0, 8).map((p) => (
            <li key={p.key} className="xb-media is-small">
              {p.book ? (
                <span className="xb-book is-xs">
                  <HardBook book={p.book} />
                </span>
              ) : (
                <Poster src={p.poster} title={p.label} className="poster-xs" />
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate">{p.label}</b>
                <small className="text-muted">{p.draft ? `${p.sub} · rascunho` : p.sub}</small>
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setWriter(p.target)}>
                {p.draft ? 'Continuar' : 'Escrever'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </XCard>
  )
}

/** As frases das avaliações prontas: cada resposta quebrada em frases de tamanho bom. */
export function phrasesOf(reviews: Review[]) {
  const out: { text: string; review: Review }[] = []
  for (const r of reviews) {
    if (r.status !== 'feita') continue
    for (const a of Object.values(r.answers)) {
      for (const s of a.split(/(?<=[.!?…])\s+|\n+/)) {
        const t = s.trim()
        if (t.length >= 25 && t.length <= 220) out.push({ text: t, review: r })
      }
    }
  }
  return out
}

export function FraseSua() {
  const today = todayISO()
  const reviews = useCollection('reviews').data ?? []
  const titles = useCollection('titles').data ?? []
  const franchises = useCollection('franchises').data ?? []
  const books = useCollection('books').data ?? []
  const sagas = useCollection('sagas').data ?? []
  const albums = useCollection('music_albums').data ?? []
  const places = useCollection('places').data ?? []
  const [shift, setShift] = useState(0)
  const all = phrasesOf([...reviews].sort((a, b) => a.id.localeCompare(b.id)))
  const pick = all.length ? all[(dayIndex(today, all.length) + shift) % all.length]! : null
  const r = pick?.review
  const name = !r
    ? ''
    : r.targetType === 'livro'
      ? `${books.find((b) => b.id === r.targetId)?.title ?? 'Livro'} · livro`
      : r.targetType === 'saga'
        ? `${sagas.find((s) => s.id === r.targetId)?.name ?? 'Saga'} · saga`
        : r.targetType === 'album'
          ? `${albums.find((a) => a.id === r.targetId)?.title ?? 'Álbum'} · álbum`
          : r.targetType === 'lugar'
            ? `${places.find((p) => p.id === r.targetId)?.name ?? 'Lugar'} · lugar`
            : (() => {
                const l = reviewLabel(r, titles, franchises)
                return `${l.label} · ${l.kind}`
              })()
  return (
    <XCard page="avaliacoes" title="Uma frase sua">
      {!pick ? (
        <XEmpty>Quando você escrever avaliações, uma frase sua aparece aqui a cada dia.</XEmpty>
      ) : (
        <figure className="xb-quote">
          <blockquote>“{pick.text}”</blockquote>
          <figcaption>
            {name}
            {r?.rating ? <Stars value={r.rating} className="ml-1.5" /> : null}
          </figcaption>
          {all.length > 1 && (
            <button type="button" className={cn('text-xs font-semibold text-brand')} onClick={() => setShift(shift + 1)}>
              Outra frase ›
            </button>
          )}
        </figure>
      )}
    </XCard>
  )
}
