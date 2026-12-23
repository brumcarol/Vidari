import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CalendarPlus, Dices, Sparkles } from 'lucide-react'
import { Button, Dialog, PillGroup } from '@/design-system/components'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { DrawTarget } from '@/domain/entities'
import { bookStatusPatch } from '@/domain/books'
import { DRAW_KIND_LABELS, DRAW_NO_WANT, DRAW_VERB, drawCards, drawPool, pickCard, recentDraws, type DrawCard, type DrawKind } from '@/domain/draw'
import { isOutdoor, isRainy } from '@/domain/weather'
import { useWeather } from '../weather/useWeather'
import { topGenres } from '@/domain/genres'
import { hobbyStatusPatch } from '@/domain/hobbies'
import { platformsOf, statusPatch } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { newId } from '@/lib/id'
import { ScheduleDialog } from '../common/ScheduleDialog'
import { Poster } from '../watch/parts'
import { useOpenItem } from '../item/useOpenItem'
import { useMusic } from '../music/store'

const EMPTY: never[] = []
const KINDS: DrawKind[] = ['geral', 'filme', 'serie', 'livro', 'album', 'hobby']
/** Explorar sorteia só lugares; a Música, músicas ou álbuns. */
const kindsFor = (k: DrawKind): DrawKind[] => (k === 'lugar' ? ['lugar'] : k === 'musica' || k === 'album' ? ['musica', 'album'] : KINDS)
const EYEBROW = (k: DrawKind) => (k === 'lugar' ? 'Aonde ir' : k === 'musica' || k === 'album' ? 'O que ouvir' : 'O que ver, ler, ouvir ou praticar')
const TIMES = [
  { value: '', label: 'Tempo: qualquer' },
  { value: '90', label: 'até 1h30' },
  { value: '120', label: 'até 2h' },
  { value: '150', label: 'até 2h30' },
]
const PATH: Record<DrawTarget, { to: string; key: 't' | 'b' | 'h' }> = {
  filme: { to: '/assistir/filmes', key: 't' },
  serie: { to: '/assistir/series', key: 't' },
  livro: { to: '/biblioteca/livros', key: 'b' },
  hobby: { to: '/hobbies', key: 'h' },
  lugar: { to: '/explorar', key: 't' },
  musica: { to: '/ouvir/musica', key: 't' },
  album: { to: '/ouvir/musica', key: 't' },
}
/** Estes abrem a paginazinha (em vez de ir para a página da lista). */
const PEEK: Partial<Record<DrawTarget, 'lugar' | 'musica' | 'album'>> = { lugar: 'lugar', musica: 'musica', album: 'album' }
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** O dadinho de sortear: em Filmes, Séries, Livros e Hobbies (já com o tipo) e na página principal (Geral). `dice={false}` volta ao botão com texto. */
export function DrawButton({ kind = 'geral', size = 'sm', variant = 'ghost', dice = true, label = 'Sortear' }: { kind?: DrawKind; size?: 'sm'; variant?: 'ghost' | 'secondary'; /** só um dadinho, sem texto */ dice?: boolean ; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {dice ? (
        <button type="button" className="dice-btn" onClick={() => setOpen(true)} aria-label="Sortear" title="Sortear">
          <Dices aria-hidden="true" />
        </button>
      ) : (
      <Button size={size} variant={variant} className="draw-btn" onClick={() => setOpen(true)}>
        <Sparkles /> {label}
      </Button>
      )}
      <DrawDialog open={open} onOpenChange={setOpen} kind={kind} />
    </>
  )
}

/** A janelinha do Sorteio: escolher entre o quê, filtros, o baralho e a carta escolhida. */
export function DrawDialog({ open, onOpenChange, kind }: { open: boolean; onOpenChange: (o: boolean) => void; kind: DrawKind }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Sorteio" eyebrow={EYEBROW(kind)}>
      {open && <Game initial={kind} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Game({ initial, onClose }: { initial: DrawKind; onClose: () => void }) {
  const navigate = useNavigate()
  const today = todayISO()
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const placesAll = useCollection('places').data
  const tracksAll = useCollection('music_tracks').data
  const albumsAll = useCollection('music_albums').data
  const places = useMemo(() => (placesAll ?? EMPTY).filter((x) => !x.deletedAt), [placesAll])
  const tracks = useMemo(() => (tracksAll ?? EMPTY).filter((x) => !x.deletedAt), [tracksAll])
  const albums = useMemo(() => (albumsAll ?? EMPTY).filter((x) => !x.deletedAt), [albumsAll])
  const updatePlace = useUpdate('places')
  const openItem = useOpenItem()
  const { play } = useMusic()
  const genres = useCollection('genres').data ?? EMPTY
  const draws = useCollection('draws').data ?? EMPTY
  const insertDraw = useInsert('draws')
  const updateDraw = useUpdate('draws')
  const updateTitle = useUpdate('titles')
  const updateBook = useUpdate('books')
  const updateHobby = useUpdate('hobbies')
  const [kind, setKind] = useState<DrawKind>(initial)
  const [onlyWant, setOnlyWant] = useState(true)
  const [genreId, setGenreId] = useState('')
  const [time, setTime] = useState('')
  const [platform, setPlatform] = useState('')
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  const [card, setCard] = useState<DrawCard | null>(null)
  const [drawId, setDrawId] = useState<string | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [shuffling, setShuffling] = useState(false)
  const [count, setCount] = useState(0)
  const wToday = useWeather().day(today)
  const rainy = kindsFor(initial).includes('lugar') && !!wToday && isRainy(wToday)
  const [indoor, setIndoor] = useState(true)
  const [scheduling, setScheduling] = useState(false)
  const timer = useRef<number | null>(null)
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), [])

  const allCards = useMemo(() => drawCards({ titles, books, hobbies, genres, places, tracks, albums }, today), [titles, books, hobbies, genres, places, tracks, albums, today])
  // dia de chuva: só os lugares fechados entram (ela pode desligar)
  const cards = rainy && indoor ? allCards.filter((c) => { const p = places.find((x) => x.id === c.id); return !p || !isOutdoor(`${p.name} ${p.kind ?? ''} ${p.tags.join(' ')}`) }) : allCards
  const noWant = DRAW_NO_WANT.includes(kind as DrawTarget)
  const noGenre = kind === 'hobby' || kind === 'lugar'
  const filters = { kind, onlyWant: onlyWant && !noWant, genreId: noGenre ? '' : genreId, maxMinutes: (kind === 'geral' || kind === 'filme') && time ? Number(time) : null, platform: kind === 'geral' || kind === 'filme' || kind === 'serie' ? platform : '' }
  const pool = drawPool(cards, filters, genres, removed)
  const genreOptions = topGenres(genres).filter((g) => (kind === 'geral' ? true : g.appliesTo.includes((kind === 'album' ? 'musica' : kind) as never)))
  const platforms = platformsOf(titles.filter((t) => kind === 'geral' || t.kind === kind))
  const recent = recentDraws(draws).map((d) => ({ d, c: cards.find((c) => c.id === d.targetId) })).filter((x) => !!x.c)

  const reset = () => {
    setRemoved(new Set())
    setCard(null)
    setDrawId(null)
    setCount(0)
  }
  const draw = (again: boolean) => {
    const out = new Set(removed)
    if (again && card) out.add(card.id)
    setRemoved(out)
    const next = pickCard(drawPool(cards, filters, genres, out))
    setCard(null)
    setAccepted(false)
    if (!next) return setDrawId(null)
    setShuffling(true)
    timer.current = window.setTimeout(
      () => {
        setShuffling(false)
        setCard(next)
        setCount((n) => n + 1)
        setDrawId(insertDraw.mutate({ targetType: next.type, targetId: next.id, accepted: false }))
      },
      reduced() ? 0 : 650,
    )
  }
  const bora = () => {
    if (!card) return
    // lugar: Bora! marca a visita no Calendário (o lugar fica Planejado ao salvar)
    if (card.type === 'lugar') return setScheduling(true)
    if (card.type === 'musica' || card.type === 'album') {
      const url = card.type === 'musica' ? tracks.find((x) => x.id === card.id)?.url : albums.find((x) => x.id === card.id)?.url
      if (url) play(`${card.type === 'musica' ? 'track' : 'album'}:${card.id}`)
      else return openPage(card)
    } else if (card.type === 'filme' || card.type === 'serie') {
      const t = titles.find((x) => x.id === card.id)
      if (t && t.status !== 'assistindo') updateTitle.mutate({ id: t.id, patch: statusPatch(t, 'assistindo', today) })
    } else if (card.type === 'livro') {
      const b = books.find((x) => x.id === card.id)
      if (b && b.status !== 'lendo') updateBook.mutate({ id: b.id, patch: bookStatusPatch(b, 'lendo', today) })
    } else {
      const h = hobbies.find((x) => x.id === card.id)
      if (h && h.status !== 'praticando') updateHobby.mutate({ id: h.id, patch: hobbyStatusPatch(h, 'praticando', today) })
    }
    if (drawId) updateDraw.mutate({ id: drawId, patch: { accepted: true } })
    setAccepted(true)
  }
  /** a prática de hobby marcada daqui também aparece em "Na rotina", na página do hobby */
  const linkEvent = (c: DrawCard, eventId: string) => {
    if (c.type === 'lugar') {
      updatePlace.mutate({ id: c.id, patch: { visitEventId: eventId, status: 'planejado' } })
      if (drawId) updateDraw.mutate({ id: drawId, patch: { accepted: true } })
      setAccepted(true)
    } else linkHobbyEvent(c, eventId)
  }
  const linkHobbyEvent = (c: DrawCard, eventId: string) => {
    const h = c.type === 'hobby' ? hobbies.find((x) => x.id === c.id) : null
    if (h) updateHobby.mutate({ id: h.id, patch: { links: [...h.links, { id: newId().slice(0, 8), kind: 'agenda', label: '', url: '', eventId }] } })
  }
  const openPage = (c: DrawCard) => {
    const p = PATH[c.type]
    onClose()
    const peek = PEEK[c.type]
    if (peek) return openItem(peek, c.id)
    void navigate({ to: p.to, search: { [p.key]: c.id } })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="lab" id="draw-kinds">
          Sortear entre
        </span>
        <PillGroup active={kind} className="flex flex-wrap gap-1.5" role="group" aria-labelledby="draw-kinds">
          {kindsFor(initial).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => (setKind(k), setGenreId(''), setPlatform(''), reset())}>
              {DRAW_KIND_LABELS[k]}
            </button>
          ))}
        </PillGroup>
        <div className="flex flex-wrap items-center gap-2">
          {!noWant && (
            <label className="chip draw-check">
              <input type="checkbox" checked={onlyWant} onChange={(e) => (setOnlyWant(e.target.checked), reset())} /> {kind === 'lugar' ? 'Só onde ainda não fui' : 'Só o que está em “Quero”'}
            </label>
          )}
          {rainy && (
            <label className="chip draw-check">
              <input type="checkbox" checked={indoor} onChange={(e) => (setIndoor(e.target.checked), reset())} /> Chuva hoje: só lugar fechado
            </label>
          )}
          {!noGenre && genreOptions.length > 0 && (
            <select className="select-sm" aria-label="Gênero do sorteio" value={genreId} onChange={(e) => (setGenreId(e.target.value), reset())}>
              <option value="">Gênero: qualquer</option>
              {genreOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
          {(kind === 'geral' || kind === 'filme') && (
            <select className="select-sm" aria-label="Tempo do filme" value={time} onChange={(e) => (setTime(e.target.value), reset())}>
              {TIMES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          )}
          {(kind === 'geral' || kind === 'filme' || kind === 'serie') && platforms.length > 0 && (
            <select className="select-sm" aria-label="Plataforma do sorteio" value={platform} onChange={(e) => (setPlatform(e.target.value), reset())}>
              <option value="">Plataforma: qualquer</option>
              {platforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className={cn('draw-table', card && 'has-card')}>
        <div className={cn('draw-deck', shuffling && 'is-shuffling')} aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="draw-result" aria-live="polite">
          {card ? (
            <div className="draw-card" role="group" aria-label={`A carta escolhida: ${card.title}`}>
              <Poster src={card.image} title={card.title} className="draw-card-art" />
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="lab">A carta escolheu</span>
                <b className="draw-card-title">{card.title}</b>
                <span className="text-xs text-muted">{card.info}</span>
                {accepted ? (
                  <span className="text-sm font-semibold text-brand">{card.type === 'lugar' ? 'Bora! A visita está no Calendário.' : card.type === 'musica' || card.type === 'album' ? 'Bora! Tocando.' : `Bora! Agora está em ${DRAW_VERB[card.type]}.`}</span>
                ) : (
                  <Button size="sm" className="self-start" onClick={bora}>
                    {card.type === 'lugar' ? 'Bora! (marcar a visita)' : card.type === 'musica' || card.type === 'album' ? 'Bora! (tocar)' : `Bora! (marcar como ${DRAW_VERB[card.type]})`}
                  </Button>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => setScheduling(true)}>
                    <CalendarPlus /> Pôr no Calendário
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openPage(card)}>
                    Abrir a página
                  </Button>
                </div>
              </div>
            </div>
          ) : shuffling ? (
            <p className="m-0 text-sm text-muted">Embaralhando…</p>
          ) : pool.length === 0 ? (
            <p className="m-0 text-sm text-muted">
              {count > 0 ? 'Acabaram as cartas desta rodada. ' : 'Nenhuma carta com estes filtros. '}
              {onlyWant && !noWant ? 'Tente desmarcar o filtro de cima ou trocar os filtros.' : kind === 'lugar' ? 'Adicione lugares no Explorar.' : noWant ? 'Adicione músicas e álbuns na página Música.' : 'Adicione filmes, séries, livros ou hobbies nas páginas deles.'}
            </p>
          ) : (
            <p className="m-0 text-sm text-muted">
              {pool.length} {pool.length === 1 ? 'carta' : 'cartas'} no baralho. Toque em “Sortear”.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button className="draw-go" onClick={() => draw(!!card)} disabled={shuffling || (pool.length === 0 && !card)}>
          <Sparkles /> {card ? 'Sortear de novo' : 'Sortear'}
        </Button>
        <span className="text-xs text-muted">Sorteios: {count} · “Sortear de novo” tira essa carta da rodada.</span>
      </div>

      {recent.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="lab">Últimos sorteios</span>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Últimos sorteios">
            {recent.map(({ d, c }) => (
              <li key={d.id}>
                <button type="button" className="chip" onClick={() => openPage(c!)}>
                  {c!.title}
                  {d.accepted ? ' ✓' : ''}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {card && <ScheduleDialog open={scheduling} onOpenChange={setScheduling} title={card.type === 'lugar' ? `Visita: ${card.title}` : `${DRAW_KIND_LABELS[card.type]}: ${card.title}`} notes="Sorteio" eyebrow="Sorteio" repeat={card.type === 'hobby'} onCreated={(eventId) => linkEvent(card, eventId)} />}
    </div>
  )
}
