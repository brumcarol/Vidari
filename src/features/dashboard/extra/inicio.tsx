import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import { Button, Card, Checkbox } from '@/design-system/components'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import type { Book, ShopItem } from '@/domain/entities'
import { eventsOn } from '@/domain/day'
import { useToggleEvent } from '@/domain/calendar-hooks'
import { monthName } from '@/domain/favorites'
import { fmtBRL } from '@/domain/finance'
import { avgUnitPrice, foodPath, fmtMoney, fmtQty, restockQty, stockState } from '@/domain/food'
import { addDaysISO, formatHM, todayISO } from '@/lib/format'
import { openResearch, researchState, waitingLabel } from '@/domain/research'
import { cn } from '@/lib/cn'
import { useOpenItem } from '@/features/item/useOpenItem'
import { usePeek } from '@/features/item/peek'
import { useStudySessions } from '@/features/studies/StudyCalendar'
import { useFinData } from '@/features/finance/useFinance'
import { useFood } from '@/features/food/useFood'
import { SpineFace, useSpineFonts } from '@/features/books/Spine'
import { chapterHref, lastJourney, useDiaryData } from '@/features/diary/data'
import { useJournal } from '@/features/journal/data'
import { XEmpty } from './shared'

/**
 * Os blocos da página inicial (27/12, prévia aprovada). Todos do mesmo jeito: o quadradinho marca, o nome abre.
 * Cada bloco tem a altura do que mostra; tudo vem do que já está registrado nas páginas.
 */
const BuyDialog = lazy(() => import('@/features/food/Market').then((m) => ({ default: m.BuyDialog })))

export function HomeCard({ page, title, count, to, search, children, icon }: { page: string; title: string; count?: ReactNode; to?: string; search?: Record<string, string>; icon?: string; children: ReactNode }) {
  const tokens = useGlobalTokens()
  const p = pageByKey(page)!
  const color = pageIconColor(p, tokens)
  return (
    <Card
      className="hb"
      accent={color}
      icon={icon ?? iconOf(p, tokens)}
      title={
        <Link to={(to ?? p.path) as never} search={(search ?? {}) as never} className="text-inherit no-underline hover:underline">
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

/** O que ela guardou para pesquisar (29/12): o que já começou e, depois, o que espera há mais tempo, para nada ficar esquecido. */
export function QueroPesquisar() {
  const navigate = useNavigate()
  const list = openResearch((useCollection('study_topics').data ?? []).filter((t) => !t.deletedAt))
  const go = (t?: string) => navigate({ to: '/pilares/estudos/curiosidades', search: { v: 'pesquisar', ...(t ? { t } : {}) } } as never)
  return (
    <HomeCard page="estudos-curiosidades" title="Quero pesquisar" icon="sparkles" to="/pilares/estudos/curiosidades" search={{ v: 'pesquisar' }} count={list.length ? String(list.length) : undefined}>
      {list.slice(0, 5).map((t) => (
        <Li key={t.id} name={t.title} sub={[t.info.assunto, researchState(t) === 'em_andamento' ? 'pesquisando' : waitingLabel(t.createdAt)].filter(Boolean).join(', ')} onOpen={() => go(t.id)} />
      ))}
      {!list.length && <XEmpty>Viu alguma coisa interessante? Guarde para descobrir depois.</XEmpty>}
      <Button size="sm" variant="secondary" className="mt-3 self-start" onClick={() => go()}>
        Guardar um assunto
      </Button>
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
      <div className="hb-bills">
      {list.map((b) => {
        const paid = b.status === 'paga'
        return (
          <div key={b.id} className={cn('hb-bill', paid && 'is-paid', !paid && b.dueDate <= today && 'is-late')}>
            <span className="hb-day" aria-hidden>
              <b>{Number(b.dueDate.slice(8))}</b>
              <small>{monthName(b.dueDate.slice(0, 7)).slice(0, 3)}</small>
            </span>
            <button type="button" className="hb-go" onClick={() => open('conta', b.id)}>
              <b>{b.name}</b>
              <small>{paid ? 'paga hoje' : dueLabel(b.dueDate, today)}</small>
            </button>
            <b className="hb-v">{fmtBRL(b.amount)}</b>
            {paid ? (
              <button type="button" className="hb-pay is-paid" aria-label={`Desfazer: ${b.name} paga`} title="Desfazer" onClick={() => update.mutate({ id: b.id, patch: { status: 'pendente', paidDate: null } })}>
                <Check aria-hidden /> Paga
              </button>
            ) : (
              <button type="button" className="hb-pay" aria-label={`Pagar ${b.name}`} onClick={() => update.mutate({ id: b.id, patch: { status: 'paga', paidDate: today } })}>
                Pagar
              </button>
            )}
          </div>
        )
      })}
      </div>
      {!list.length && <XEmpty>Nenhuma conta vence nos próximos 15 dias.</XEmpty>}
    </HomeCard>
  )
}

/** As lombadas crescem até preencher a largura do bloco; quando não cabem, descem para outra prateleira. */
function Shelves({ books, onOpen }: { books: Book[]; onOpen: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth - 28)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const size = (b: Book) => ({ w: Math.max(26, Math.min(44, Math.round((b.pages ?? 300) / 9))), h: 104 + ((b.pages ?? 300) % 7) * 6 })
  const total = books.reduce((n, b) => n + size(b).w + 4, 0)
  const k = width ? Math.min(1.75, Math.max(1.15, width / total)) : 1
  const rows: Book[][] = [[]]
  let used = 0
  for (const b of books) {
    const w = size(b).w * k + 4
    if (width && used + w > width + 1 && rows.at(-1)!.length) {
      rows.push([])
      used = 0
    }
    rows.at(-1)!.push(b)
    used += w
  }
  return (
    <div ref={ref} className="hb-shelves">
      {rows.map((row, i) => (
        <div key={i} className="hb-shelf">
          {row.map((b) => {
            const w = Math.floor(size(b).w * k)
            const h = Math.round(size(b).h * k)
            return (
              <button key={b.id} type="button" className="hb-spine" style={{ width: w, height: h }} onClick={() => onOpen(b.id)} aria-label={`Abrir ${b.title}`} title={b.title}>
                <SpineFace book={b} w={w} h={h} />
              </button>
            )
          })}
        </div>
      ))}
    </div>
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
        <Shelves books={books} onOpen={(id) => peek({ tipo: 'livro', id })} />
      ) : (
        <XEmpty>Os livros que você terminar em {month} aparecem aqui.</XEmpty>
      )}
    </HomeCard>
  )
}

/** Escrever hoje: os dois diários como caderninhos fechados; tocar abre o de hoje. */
export function EscreverHoje() {
  const today = todayISO()
  const j = useJournal()
  const last = lastJourney(useDiaryData())
  const navigate = useNavigate()
  const book = (kind: 'dia' | 'terapia', name: string, state: string, go: () => void) => (
    <button type="button" className={`hb-nb is-${kind}`} onClick={go}>
      <span className="hb-nb-art" aria-hidden>
        {kind === 'dia' ? <NotebookMoon /> : <NotebookHeart />}
      </span>
      <b>{name}</b>
      <small>{state}</small>
    </button>
  )
  return (
    <HomeCard page="diario-pessoal" title="Escrever hoje" icon="notebook-pen">
      <div className="hb-nbs">
        {book('dia', 'Diário', j.written.includes(today) ? 'continuar o dia de hoje' : 'começar o dia de hoje', () => void navigate({ to: '/palavras/meu-diario/dia' as never }))}
        {book('terapia', 'Diário terapêutico', last ? `${last.meta.title}, capítulo ${last.next}` : 'escolher uma jornada', () => void navigate({ to: (last ? chapterHref(last.meta.key, last.next) : '/palavras/diario/jornadas') as never }))}
      </div>
    </HomeCard>
  )
}

/** Os desenhos das capas: a lua com as estrelas e o coração com o ramo. */
const NotebookMoon = () => (
  <svg viewBox="0 0 64 64">
    <path d="M41 45A20 20 0 1 1 33 11a16 16 0 0 0 8 34z" fill="currentColor" opacity=".92" />
    <g fill="currentColor">
      <path d="m46 14 1.6 4.4L52 20l-4.4 1.6L46 26l-1.6-4.4L40 20l4.4-1.6z" />
      <circle cx="54" cy="33" r="1.5" />
      <circle cx="37" cy="29" r="1.3" />
    </g>
  </svg>
)
const NotebookHeart = () => (
  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M32 50V30" />
    <path d="M32 30C26 25 19 20 19 13.500A6.500 6.500 0 0 1 32 11a6.500 6.500 0 0 1 13 2.500C45 20 38 25 32 30z" fill="currentColor" stroke="none" />
    <path d="M32 45c-7 0-11-3-12-9 7 0 11 3 12 9zM32 40c7 0 11-3 12-9-7 0-11 3-12 9z" fill="currentColor" opacity=".7" stroke="none" />
  </svg>
)
