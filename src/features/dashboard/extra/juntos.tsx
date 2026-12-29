import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Check, Feather, NotebookPen, Plus } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { pageByKey } from '@/config/navigation'
import { Icon } from '@/design-system/icons/Icon'
import { toast } from '@/design-system/components/Toaster'
import { Button, Dialog, TextField } from '@/design-system/components'
import type { Book, Title } from '@/domain/entities'
import { readingPct } from '@/domain/books'
import { episodeLabel, episodeProgress, nextEpisode, statusPatch, toggleEpisode } from '@/domain/watch'
import { MARKS, type DayMark } from '@/domain/day-marks'
import { addMonthsISO, dateShort, relativeDay, todayISO, toISODateInTZ } from '@/lib/format'
import { usePeek } from '@/features/item/peek'
import { Poster } from '@/features/watch/parts'
import { minutesLabel, useWatchStops } from '@/features/watch/stops'
import { HardBook } from '@/features/books/HardBook'
import { useReadPages } from '@/features/books/useReadPages'
import { usePoemsData } from '@/features/poems/data'
import { poemHref } from '@/features/poems/cards'
import { CoverArt } from '@/features/poems/look'
import { chapterHref, lastJourney, useDiaryData } from '@/features/diary/data'
import { useDayMarks, useOpenMark } from '@/features/calendar/useDayMarks'
import { HomeCard } from './inicio'
import { XEmpty } from './shared'

/** Uma coisa que está no meio: a capa abre, a barra mostra quanto falta e o botão já registra. */
function Item({ page, name, sub, pct, cover, onOpen, children }: { page: string; name: string; sub: string; pct?: number | null; cover: ReactNode; onOpen: () => void; children: ReactNode }) {
  const tokens = useGlobalTokens()
  return (
    <li style={{ '--c': pageIconColor(pageByKey(page)!, tokens) } as CSSProperties}>
      <button type="button" className="ct-cover" onClick={onOpen} aria-label={`Abrir ${name}`} tabIndex={-1}>
        {cover}
      </button>
      <button type="button" className="ct-name" onClick={onOpen}>
        <b>{name}</b>
        <small>{sub}</small>
      </button>
      {pct != null && (
        <i className="ct-bar" role="progressbar" aria-label={`Andamento de ${name}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <s style={{ width: `${pct}%` }} />
        </i>
      )}
      <span className="ct-acts">{children}</span>
    </li>
  )
}
const ago = (iso: string, today: string) => {
  const d = toISODateInTZ(new Date(iso))
  return relativeDay(d, today)?.toLowerCase() ?? dateShort(d)
}

/** Continuar (28/12): livro, série, filme, poema e jornada numa estante só, do mexido por último para trás. */
export function Continuar() {
  const today = todayISO()
  const tokens = useGlobalTokens()
  const navigate = useNavigate()
  const peek = usePeek((s) => s.open)
  const books = useCollection('books').data ?? []
  const titles = useCollection('titles').data ?? []
  const updateTitle = useUpdate('titles')
  const { stopOf } = useWatchStops()
  const { poems } = usePoemsData()
  const journey = lastJourney(useDiaryData())
  const readPages = useReadPages()
  const [ask, setAsk] = useState<Book | null>(null)

  const saw = (t: Title) => {
    const next = t.kind === 'serie' ? nextEpisode(t.seasons) : null
    const before = { seasons: t.seasons, status: t.status, startedOn: t.startedOn ?? null, finishedOn: t.finishedOn ?? null }
    updateTitle.mutate({ id: t.id, patch: next ? toggleEpisode(t, next.season.id, next.episode.id, today) : statusPatch(t, 'finalizado', today) })
    toast({ message: next ? `${t.title}: vi ${episodeLabel(next.season.number, next.episode.number)}.` : `${t.title}: terminei.`, action: { label: 'Desfazer', onClick: () => updateTitle.mutate({ id: t.id, patch: before }) } })
  }
  const rows: { at: string; key: string; el: ReactNode }[] = []
  for (const b of books) {
    if (b.status !== 'lendo' || b.deletedAt) continue
    rows.push({
      at: b.updatedAt, key: b.id,
      el: (
        <Item key={b.id} page="biblioteca" name={b.title} sub={b.pages ? `página ${b.currentPage ?? 0} de ${b.pages}` : b.currentPage ? `página ${b.currentPage}` : 'começando'} pct={readingPct(b)} cover={<span className="ct-book"><HardBook book={b} /></span>} onOpen={() => peek({ tipo: 'livro', id: b.id })}>
          <button type="button" className="chip" aria-label={`Li mais páginas de ${b.title}`} onClick={() => setAsk(b)}>
            <Plus aria-hidden /> páginas
          </button>
        </Item>
      ),
    })
  }
  for (const t of titles) {
    if (t.status !== 'assistindo' || t.deletedAt) continue
    const next = t.kind === 'serie' ? nextEpisode(t.seasons) : null
    const min = stopOf(t.id, next?.episode.id)
    const p = t.kind === 'serie' ? episodeProgress(t.seasons) : null
    rows.push({
      at: t.updatedAt, key: t.id,
      el: (
        <Item key={t.id} page={t.kind === 'serie' ? 'assistir-series' : 'assistir-filmes'} name={t.title} sub={[next ? `T${next.season.number}, episódio ${next.episode.number}` : t.kind === 'serie' ? 'série' : 'filme', min ? `parei em ${minutesLabel(min)}` : null].filter(Boolean).join(', ')} pct={p?.total ? Math.round((p.watched / p.total) * 100) : null} cover={<Poster src={t.poster} title={t.title} className="poster-fill" />} onOpen={() => peek({ tipo: 'titulo', id: t.id })}>
          <button type="button" className="chip" aria-label={next ? `Vi este episódio de ${t.title}` : `Terminei ${t.title}`} onClick={() => saw(t)}>
            <Check aria-hidden /> {next ? 'Vi este' : 'Terminei'}
          </button>
        </Item>
      ),
    })
  }
  const p = poems.filter((x) => !x.archived && x.status === 'rascunho').sort((a, b) => b.editedAt.localeCompare(a.editedAt))[0]
  if (p) {
    const go = () => void navigate({ to: poemHref(p.id) as never, search: { modo: 'escrever' } as never })
    rows.push({
      at: p.editedAt, key: p.id,
      el: (
        <Item key={p.id} page="poemas" name={p.title || 'Sem título'} sub={`rascunho, mexi ${ago(p.editedAt, today)}`} cover={p.cover ? <span className="ct-art"><CoverArt cover={p.cover} fallbackTitle={p.title ?? ''} size="sm" /></span> : <span className="ct-page">{p.body.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 4).join('\n') || 'Ainda em branco.'}</span>} onOpen={go}>
          <button type="button" className="chip" aria-label={`Escrever ${p.title || 'o poema sem título'}`} onClick={go}>
            <Feather aria-hidden /> Escrever
          </button>
        </Item>
      ),
    })
  }
  if (journey) {
    const go = () => void navigate({ to: chapterHref(journey.meta.key, journey.next) as never })
    const page = pageByKey('diario')!
    rows.push({
      at: journey.rec?.lastAt ?? journey.rec?.startedAt ?? '', key: journey.meta.key,
      el: (
        <Item key={journey.meta.key} page="diario" name={journey.meta.title} sub={`jornada, capítulo ${journey.next}`} pct={journey.pct} cover={<span className="ct-page is-solid"><Icon name={iconOf(page, tokens)} /></span>} onOpen={go}>
          <button type="button" className="chip" aria-label={`Continuar a jornada ${journey.meta.title}`} onClick={go}>
            <NotebookPen aria-hidden /> Continuar
          </button>
        </Item>
      ),
    })
  }
  rows.sort((a, b) => b.at.localeCompare(a.at))
  return (
    <HomeCard page="biblioteca" title="Continuar" icon="book-open" to="/biblioteca" count={rows.length || null}>
      {rows.length ? <ul className="ct-shelf" aria-label="O que está no meio">{rows.map((r) => r.el)}</ul> : <XEmpty>Nada no meio agora. Livro, série, filme, poema ou jornada que você começar aparece aqui.</XEmpty>}
      <Dialog open={!!ask} onOpenChange={(o) => !o && setAsk(null)} title={ask?.title ?? ''} eyebrow="Li agora">
        {ask && <Pages book={ask} onDone={(r) => (r && readPages(ask, r), setAsk(null))} />}
      </Dialog>
    </HomeCard>
  )
}

/** Quantas páginas a mais: os números que ela mais registra vêm primeiro. */
export function Pages({ book, onDone }: { book: Book; onDone: (r: { pages?: number; toPage?: number } | null) => void }) {
  const entries = useCollection('reading_entries').data
  const [to, setTo] = useState('')
  const usual = useMemo(() => {
    const n = new Map<number, number>()
    for (const e of entries ?? []) if (!e.deletedAt && e.page != null && e.pageFrom != null && e.page > e.pageFrom) n.set(e.page - e.pageFrom, (n.get(e.page - e.pageFrom) ?? 0) + 1)
    const top = [...n.entries()].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).map(([k]) => k)
    return [...new Set([...top.slice(0, 3), 5, 10, 20, 30])].slice(0, 5)
  }, [entries])
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (Number(to) > 0) onDone({ toPage: Number(to) })
      }}
    >
      <p className="m-0 text-sm text-muted">Você está na página {book.currentPage ?? 0}{book.pages ? ` de ${book.pages}` : ''}. Li mais:</p>
      <div className="flex flex-wrap gap-2">
        {usual.map((n) => (
          <button key={n} type="button" className="chip" onClick={() => onDone({ pages: n })}>
            {n} páginas
          </button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <TextField label="Ou parei na página" inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, '').slice(0, 5))} />
        <Button type="submit" disabled={!(Number(to) > (book.currentPage ?? 0))}>
          Guardar
        </Button>
      </div>
    </form>
  )
}

const TIMES: [number, string][] = [[1, 'Há um mês'], [6, 'Há seis meses'], [12, 'Há um ano']]
/** O que vale lembrar, na ordem: primeiro o que ela viveu, sem contas nem avisos de vencimento. */
const REMEMBER = ['lugar', 'diario', 'filme', 'serie', 'leitura', 'hobby', 'provei', 'look', 'poema', 'espiritual', 'treino', 'estudo', 'beleza', 'refeicao']
const worth = (marks: DayMark[]) => marks.filter((m) => REMEMBER.includes(m.kind)).sort((a, b) => REMEMBER.indexOf(a.kind) - REMEMBER.indexOf(b.kind)).flatMap((m) => m.items.map((x) => ({ m, x })))

/** Neste dia, em outros tempos (28/12): o que ela fez há um mês, seis meses e um ano. */
export function PastDays({ day, title }: { day: string; title?: string }) {
  const marks = useDayMarks()
  const open = useOpenMark()
  const list = TIMES.map(([n, label]) => ({ label, iso: addMonthsISO(day, -n) })).map((t) => ({ ...t, items: worth(marks(t.iso)) })).filter((t) => t.items.length)
  if (!list.length) return null
  const body = (
    <ul className="past" aria-label="Neste dia, em outros tempos">
      {list.map((t) => (
        <li key={t.iso}>
          <Link to={'/palavras/meu-diario/dia' as never} search={{ d: t.iso } as never} className="past-when">
            <b>{t.label}</b>
            <small>{dateShort(t.iso)}</small>
          </Link>
          <span>
            {t.items.slice(0, 4).map(({ m, x }, i) => (
              <button key={i} type="button" style={{ '--mk': MARKS[m.kind].color } as CSSProperties} onClick={() => open(x, t.iso)}>
                <i aria-hidden />
                <b>{x.title}</b>
                <small>{MARKS[m.kind].label}</small>
              </button>
            ))}
            {t.items.length > 4 && <small className="past-more">e mais {t.items.length - 4}</small>}
          </span>
        </li>
      ))}
    </ul>
  )
  return title ? (
    <section>
      <h3>{title}</h3>
      {body}
    </section>
  ) : (
    body
  )
}
export function NesteDia() {
  const today = todayISO()
  const marks = useDayMarks()
  const any = TIMES.some(([n]) => worth(marks(addMonthsISO(today, -n))).length)
  return (
    <HomeCard page="diario-pessoal" title="Neste dia, em outros tempos" icon="hourglass" to="/palavras/meu-diario">
      {any ? <PastDays day={today} /> : <XEmpty>O que você registrar hoje aparece aqui daqui a um mês, seis meses e um ano.</XEmpty>}
    </HomeCard>
  )
}
