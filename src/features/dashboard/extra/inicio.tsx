import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { HeartHandshake, PenLine, Play } from 'lucide-react'
import { Card, Checkbox } from '@/design-system/components'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import type { Book, RoutineBlock, RoutineLog, ShopItem, Title } from '@/domain/entities'
import { eventsOn, useRoutineForDay, useToggleRoutine } from '@/domain/day'
import { useToggleEvent, useToggleWorkout } from '@/domain/calendar-hooks'
import { useTasks, useToggleTask } from '@/domain/hooks'
import { STATUSES } from '@/domain/statuses'
import { fmtBRL } from '@/domain/finance'
import { avgUnitPrice, foodPath, fmtMoney, fmtQty, restockQty, stockState } from '@/domain/food'
import { sessionsOnWeekday } from '@/domain/health'
import { readingPct } from '@/domain/books'
import { nextEpisode } from '@/domain/watch'
import { addDaysISO, formatHM, relativeDay, todayISO, toISODateInTZ, weekdayOfISO, dateShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { useOpenItem } from '@/features/item/useOpenItem'
import { usePeek } from '@/features/item/peek'
import { startWorkout, loadRun } from '@/features/health/runStore'
import { useHealthData } from '@/features/health/parts'
import { useStudySessions } from '@/features/studies/StudyCalendar'
import { useFinData } from '@/features/finance/useFinance'
import { useFood } from '@/features/food/useFood'
import { Poster } from '@/features/watch/parts'
import { minutesLabel, useWatchStops } from '@/features/watch/stops'
import { HardBook } from '@/features/books/HardBook'
import { SpineFace, useSpineFonts } from '@/features/books/Spine'
import { usePoemsData } from '@/features/poems/data'
import { poemHref } from '@/features/poems/cards'
import { chapterHref, lastJourney, useDiaryData } from '@/features/diary/data'
import { useJournal } from '@/features/journal/data'
import { XEmpty } from './shared'
import { LateToggle } from '@/features/common/LateToggle'
import { useBeautyDay } from '@/features/house/HouseToday'
import { lateLabel } from '@/domain/house'

/**
 * Os 12 blocos da página inicial (27/12, prévia aprovada). Todos do mesmo jeito: o quadradinho marca, o nome abre.
 * Cada bloco tem a altura do que mostra; tudo vem do que já está registrado nas páginas.
 */
const BuyDialog = lazy(() => import('@/features/food/Market').then((m) => ({ default: m.BuyDialog })))

function HomeCard({ page, title, count, to, children, icon }: { page: string; title: string; count?: ReactNode; to?: string; icon?: string; children: ReactNode }) {
  const tokens = useGlobalTokens()
  const p = pageByKey(page)!
  const color = pageIconColor(p, tokens)
  return (
    <Card
      className="hb"
      accent={color}
      icon={icon ?? iconOf(p, tokens)}
      title={
        <Link to={(to ?? p.path) as never} className="text-inherit no-underline hover:underline">
          {title}
        </Link>
      }
      headExtra={count ? <span className="hb-n">{count}</span> : undefined}
    >
      <div className="hb-list" style={{ '--c': color } as CSSProperties}>
        {children}
      </div>
    </Card>
  )
}

/** Uma linha: o quadradinho (se marca), a figura, o nome que abre e o que vem à direita. */
function Li({ name, sub, done, onCheck, checkLabel, pic, right, onOpen, color }: { name: string; sub?: ReactNode; done?: boolean; onCheck?: (v: boolean) => void; checkLabel?: string; pic?: ReactNode; right?: ReactNode; onOpen?: () => void; color?: string | null }) {
  return (
    <div className={cn('hb-li', done && 'is-done')} style={color ? ({ '--c': color } as CSSProperties) : undefined}>
      {onCheck && <Checkbox checked={!!done} onChange={onCheck} label={checkLabel ?? `Concluir: ${name}`} />}
      {pic}
      {onOpen ? (
        <button type="button" className="hb-go" onClick={onOpen}>
          <b>{name}</b>
          {sub && <small>{sub}</small>}
        </button>
      ) : (
        <span className="hb-go">
          <b>{name}</b>
          {sub && <small>{sub}</small>}
        </span>
      )}
      {right}
    </div>
  )
}

const ofTotal = (done: number, n: number) => (n ? `${done} de ${n}` : null)
type RoutineItem = { block: RoutineBlock; log: RoutineLog | null }
const routineSub = (b: RoutineBlock, minutes?: number | null) => [b.startTime ? formatHM(b.startTime) : 'quando quiser', minutes ? `${minutes} min` : null].filter(Boolean).join(', ')

function RoutineRows({ items, today }: { items: RoutineItem[]; today: string }) {
  const toggle = useToggleRoutine()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  return (
    <>
      {items.map(({ block, log }) => (
        <Li key={block.id} name={block.title} sub={routineSub(block)} done={!!log?.done} onCheck={(v) => toggle(block.id, today, log?.id ?? null, v)} onOpen={() => setTarget({ kind: 'routine', id: block.id, date: today })} />
      ))}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </>
  )
}

/** Beleza: toda a rotina de beleza de hoje (também a que tem mini rotina, como a Rotina matinal) e as tarefas de beleza com prazo hoje. */
export function BelezaHoje() {
  const today = todayISO()
  const { items } = useRoutineForDay(today)
  const { tasks } = useTasks()
  const toggleTask = useToggleTask()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const list = items.filter((i) => !i.block.houseTaskId && (!!i.block.beautyTaskId || i.block.pillar === 'beleza'))
  const extra = tasks.filter((t) => t.area === 'beleza' && t.dueDate === today && t.status !== 'cancelado' && (!STATUSES[t.status].closed || (t.completedAt != null && toISODateInTZ(new Date(t.completedAt)) === today)))
  const beauty = useBeautyDay()
  const openItem = useOpenItem()
  const toggle = useToggleRoutine()
  const done = list.filter((i) => i.log?.done).length + extra.filter((t) => STATUSES[t.status].closed).length
  return (
    <HomeCard page="beleza" title="Beleza" count={ofTotal(done, list.length + extra.length)}>
      <RoutineRows items={list} today={today} />
      {extra.map((t) => (
        <Li key={t.id} name={t.title} sub="tarefa de hoje" done={STATUSES[t.status].closed} onCheck={(v) => toggleTask(t, v)} onOpen={() => setTarget({ kind: 'task', id: t.id, date: today })} />
      ))}
      {!list.length && !extra.length && <XEmpty>Nenhum cuidado para hoje.</XEmpty>}
      <LateToggle count={beauty.late.length} shown={beauty.shown} onChange={beauty.setShown} word="atrasados" />
      {beauty.shown && beauty.late.map((l) => <Li key={`l-${l.block.id}`} name={l.task.title} sub={`atrasado · ${lateLabel(l)}`} done={false} onCheck={(v) => toggle(l.block.id, today, null, v)} onOpen={() => openItem('beleza', l.task.id)} />)}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </HomeCard>
  )
}

export function TreinosDeHoje() {
  const today = todayISO()
  const data = useHealthData()
  const toggle = useToggleWorkout()
  const open = useOpenItem()
  const list = sessionsOnWeekday(data.sessions, weekdayOfISO(today))
  const isDone = (id: string) => data.logs.some((l) => l.date === today && l.sessionId === id)
  return (
    <HomeCard page="saude-treinos" title="Treino" count={ofTotal(list.filter((s) => isDone(s.id)).length, list.length)}>
      {list.map((s) => {
        const done = isDone(s.id)
        return (
          <Li
            key={s.id}
            name={[s.modality, s.name].filter(Boolean).join(': ')}
            sub={[s.durationMin ? `${s.durationMin} min` : null, s.items.length ? `${s.items.length} ${s.items.length === 1 ? 'exercício' : 'exercícios'}` : null, s.time ? formatHM(s.time) : null].filter(Boolean).join(', ')}
            done={done}
            onCheck={(v) => toggle(s.id, today, v)}
            onOpen={() => open('treino', s.id)}
            right={
              !done && (
                <button type="button" className="hb-mini" onClick={() => startWorkout(s.id, today)} aria-label={`Iniciar treino: ${s.name}`}>
                  <Play aria-hidden /> {loadRun()?.sessionId === s.id ? 'Continuar' : 'Iniciar'}
                </button>
              )
            }
          />
        )
      })}
      {!list.length && <XEmpty>Nenhum treino marcado para hoje.</XEmpty>}
    </HomeCard>
  )
}

const between = (a: string, b: string) => {
  const m = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5))
  return m(b) - m(a)
}

export function EstudosDeHoje() {
  const today = todayISO()
  const { sessions, logs } = useStudySessions()
  const toggle = useToggleEvent()
  const open = useOpenItem()
  const list = eventsOn(sessions, today)
  const logOf = (id: string) => logs.find((l) => l.eventId === id && l.date === today && !l.deletedAt)
  return (
    <HomeCard page="estudos" title="Estudos de hoje" icon="graduation-cap" to="/pilares/estudos/calendario" count={ofTotal(list.filter((e) => logOf(e.id)?.done).length, list.length)}>
      {list.map((e) => {
        const log = logOf(e.id)
        const min = e.startTime && e.endTime ? between(e.startTime, e.endTime) : 0
        return <Li key={e.id} name={e.title} sub={[e.startTime ? formatHM(e.startTime) : 'quando quiser', min > 0 ? `${min} min` : null].filter(Boolean).join(', ')} done={!!log?.done} onCheck={(v) => toggle(e.id, today, log?.id ?? null, v)} onOpen={() => open('compromisso', e.id, today)} />
      })}
      {!list.length && <XEmpty>Nenhum estudo marcado para hoje.</XEmpty>}
    </HomeCard>
  )
}

/** A parte espiritual da rotina de hoje (ela continua também no bloco Rotina). */
export function EspiritualidadeHoje() {
  const today = todayISO()
  const { items } = useRoutineForDay(today)
  const list = items.filter((i) => i.block.spiritual || i.block.pillar === 'espiritualidade')
  return (
    <HomeCard page="espiritualidade" title="Espiritualidade" count={ofTotal(list.filter((i) => i.log?.done).length, list.length)}>
      <RoutineRows items={list} today={today} />
      {!list.length && <XEmpty>Nada da espiritualidade na rotina de hoje.</XEmpty>}
    </HomeCard>
  )
}

/** O que está acabando em casa: quanto comprar e quanto deve custar. Marcar registra a compra, lança em Finanças e volta ao estoque. */
export function AcabandoNoEstoque() {
  const food = useFood()
  const navigate = useNavigate()
  const [buy, setBuy] = useState<{ s: ShopItem; fresh: boolean } | null>(null)
  const rows = food.items
    .filter((i) => (i.kind === 'ingrediente' || i.kind === 'produto') && ['acabando', 'acabou'].includes(stockState(i)))
    .map((it) => {
      const qty = restockQty(it) || 1
      const unit = avgUnitPrice(food.moves, it.id)
      return { it, qty, price: unit != null ? Math.round(unit * qty * 100) / 100 : (it.priceEst ?? null) }
    })
  const total = rows.reduce((n, r) => n + (r.price ?? 0), 0)
  const start = (r: (typeof rows)[number]) => {
    // se já está nas Compras, é aquela linha que fica comprada (não vira duas)
    const old = food.shop.find((s) => s.status === 'pendente' && !s.listId && s.itemId === r.it.id)
    const now = new Date().toISOString()
    const s = old ?? ({ id: crypto.randomUUID(), kind: 'mercado', listId: null, itemId: r.it.id, name: r.it.name, category: r.it.marketCat ?? null, qty: r.qty, unit: r.it.unit ?? null, priceEst: r.price, origin: 'estoque', originId: r.it.id, sources: [], status: 'pendente', position: Date.now(), createdAt: now, updatedAt: now } as ShopItem)
    setBuy({ s, fresh: !old })
  }
  return (
    <HomeCard page="casa-estoque" title="Acabando no estoque" icon="package-open" count={total > 0 ? fmtMoney(total) : rows.length || null}>
      {rows.slice(0, 8).map((r) => (
        <Li key={r.it.id} name={r.it.name} sub={`comprar ${fmtQty(r.qty, r.it.unit)}`} done={false} checkLabel={`Comprei: ${r.it.name}`} onCheck={() => start(r)} onOpen={() => void navigate({ to: foodPath(r.it) as never, search: { item: r.it.id } as never })} right={r.price != null && <b className="hb-v">{fmtMoney(r.price)}</b>} />
      ))}
      {rows.length > 8 && <small className="text-muted">e mais {rows.length - 8}</small>}
      {rows.length ? <small className="hb-tip">Marcou, vai para Finanças e volta ao estoque.</small> : <XEmpty>Nada acabando. Entra aqui o que tem quantidade e mínimo anotados no Estoque.</XEmpty>}
      {buy && (
        <Suspense fallback={null}>
          <BuyDialog food={food} s={buy.s} fresh={buy.fresh} launchFirst onClose={() => setBuy(null)} />
        </Suspense>
      )}
    </HomeCard>
  )
}

const dueLabel = (due: string, today: string) => {
  const n = Math.round((Date.parse(due) - Date.parse(today)) / 86400000)
  if (n < 0) return `venceu ${n === -1 ? 'ontem' : `há ${-n} dias`}`
  return n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence em ${n} dias`
}

export function ProximasContas() {
  const { data } = useFinData()
  const update = useUpdate('fin_bills')
  const open = useOpenItem()
  const today = todayISO()
  const end = addDaysISO(today, 15)
  const list = data.bills.filter((b) => !b.deletedAt && b.dueDate <= end && (b.status !== 'paga' || b.paidDate === today)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  return (
    <HomeCard page="financas" title="Próximas contas" to="/pilares/financas/despesas-fixas" count="15 dias">
      {list.map((b) => (
        <Li key={b.id} name={b.name} sub={b.status === 'paga' ? 'paga hoje' : dueLabel(b.dueDate, today)} done={b.status === 'paga'} checkLabel={`${b.name}: paga`} onCheck={(v) => update.mutate({ id: b.id, patch: v ? { status: 'paga', paidDate: today } : { status: 'pendente', paidDate: null } })} onOpen={() => open('conta', b.id)} right={<b className="hb-v">{fmtBRL(b.amount)}</b>} />
      ))}
      {!list.length && <XEmpty>Nenhuma conta vence nos próximos 15 dias.</XEmpty>}
    </HomeCard>
  )
}

function Watching({ kind, page, title, empty }: { kind: Title['kind']; page: string; title: string; empty: string }) {
  const list = (useCollection('titles').data ?? []).filter((t) => t.status === 'assistindo' && t.kind === kind && !t.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const peek = usePeek((s) => s.open)
  const { stopOf } = useWatchStops()
  return (
    <HomeCard page={page} title={title} count={list.length || null}>
      {list.map((t) => {
        const next = kind === 'serie' ? nextEpisode(t.seasons) : null
        const min = stopOf(t.id, next?.episode.id)
        const where = min ? `parei em ${minutesLabel(min)}` : kind === 'serie' ? 'desde o começo' : 'começando'
        return (
          <Li
            key={t.id}
            name={t.title}
            sub={next ? `T${next.season.number}, episódio ${next.episode.number}, ${where}` : where}
            pic={
              <span className="hbk-pic">
                <Poster src={t.poster} title={t.title} className="poster-fill" plain />
              </span>
            }
            onOpen={() => peek({ tipo: 'titulo', id: t.id })}
          />
        )
      })}
      {!list.length && <XEmpty>{empty}</XEmpty>}
    </HomeCard>
  )
}
export const ContinueSerie = () => <Watching kind="serie" page="assistir-series" title="Continue a série" empty="Nenhuma série sendo assistida agora." />
export const ContinueFilme = () => <Watching kind="filme" page="assistir-filmes" title="Continue o filme" empty="Nenhum filme pela metade." />

const pageOf = (b: Book) => (b.pages ? `página ${b.currentPage ?? 0} de ${b.pages}` : b.currentPage ? `página ${b.currentPage}` : 'começando')

export function Lendo() {
  const books = (useCollection('books').data ?? []).filter((b) => b.status === 'lendo' && !b.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const peek = usePeek((s) => s.open)
  return (
    <HomeCard page="biblioteca" title="Lendo agora" icon="book-open" count={books.length || null}>
      {books.map((b) => (
        <Li
          key={b.id}
          name={b.title}
          sub={
            <>
              {pageOf(b)}
              {b.pages ? <i className="hbk-bar" style={{ '--v': `${readingPct(b) ?? 0}%` } as CSSProperties} aria-hidden /> : null}
            </>
          }
          pic={
            <span className="hbk-pic is-book" aria-hidden>
              <HardBook book={b} />
            </span>
          }
          onOpen={() => peek({ tipo: 'livro', id: b.id })}
        />
      ))}
      {!books.length && <XEmpty>Nenhum livro sendo lido agora.</XEmpty>}
    </HomeCard>
  )
}

export function EstanteDoMes() {
  useSpineFonts()
  const today = todayISO()
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${today}T12:00:00Z`))
  const books = (useCollection('books').data ?? []).filter((b) => b.status === 'lido' && b.finishedOn?.startsWith(today.slice(0, 7)) && !b.deletedAt).sort((a, b) => (a.finishedOn ?? '').localeCompare(b.finishedOn ?? ''))
  const peek = usePeek((s) => s.open)
  return (
    <HomeCard page="biblioteca" icon="library" title={`Minha estante de ${month}`} to="/biblioteca/estante" count={books.length ? `${books.length} ${books.length === 1 ? 'livro' : 'livros'}` : null}>
      {books.length ? (
        <div className="hb-shelf">
          {books.map((b) => {
            const w = Math.max(26, Math.min(44, Math.round((b.pages ?? 300) / 9)))
            const h = 104 + ((b.pages ?? 300) % 7) * 6
            return (
              <button key={b.id} type="button" className="hb-spine" style={{ width: w, height: h }} onClick={() => peek({ tipo: 'livro', id: b.id })} aria-label={`Abrir ${b.title}`} title={b.title}>
                <SpineFace book={b} w={w} h={h} />
              </button>
            )
          })}
        </div>
      ) : (
        <XEmpty>Os livros que você terminar em {month} aparecem aqui.</XEmpty>
      )}
    </HomeCard>
  )
}

const ago = (iso: string, today: string) => {
  const d = toISODateInTZ(new Date(iso))
  return relativeDay(d, today) ?? dateShort(d)
}

const firstLines = (body: string, n: number) => body.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, n)

export function ContinuarPoema() {
  const { poems } = usePoemsData()
  const today = todayISO()
  const p = poems.filter((x) => !x.archived && x.status === 'rascunho').sort((a, b) => b.editedAt.localeCompare(a.editedAt))[0]
  const lines = p ? p.body.split('\n').filter((l) => l.trim()).length : 0
  return (
    <HomeCard page="poemas" title="Continuar escrevendo" icon="feather" count="poema">
      {p ? (
        <Link to={poemHref(p.id) as never} search={{ modo: 'escrever' } as never} className="hb-poem">
          <span>{firstLines(p.body, 3).join('\n') || 'Ainda em branco.'}</span>
          <b>{p.title || 'Sem título'}</b>
          <small>
            mexi {ago(p.editedAt, today)}, {lines} {lines === 1 ? 'verso' : 'versos'}
          </small>
        </Link>
      ) : (
        <XEmpty>Nenhum poema em rascunho.</XEmpty>
      )}
    </HomeCard>
  )
}

export function EscreverHoje() {
  const today = todayISO()
  const j = useJournal()
  const last = lastJourney(useDiaryData())
  const navigate = useNavigate()
  return (
    <HomeCard page="diario-pessoal" title="Escrever hoje" icon="notebook-pen">
      <Li name="Diário" sub={j.written.includes(today) ? 'continuar o dia de hoje' : 'começar o dia de hoje'} pic={<PenLine aria-hidden className="hb-ico" />} onOpen={() => void navigate({ to: '/palavras/meu-diario/dia' as never, search: { d: today } as never })} />
      <Li name="Diário terapêutico" sub={last ? `continuar ${last.meta.title}, capítulo ${last.next}` : 'escolher uma jornada'} color="var(--v-pillar-beleza, #a8335f)" pic={<HeartHandshake aria-hidden className="hb-ico" />} onOpen={() => void navigate({ to: (last ? chapterHref(last.meta.key, last.next) : '/palavras/diario/jornadas') as never })} />
    </HomeCard>
  )
}
