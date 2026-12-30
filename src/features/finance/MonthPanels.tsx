import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Icon } from '@/design-system/icons/Icon'
import type { FinCat } from '@/domain/finance'
import { useInsert, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { FinBill, FinExpense, FinIncome } from '@/domain/entities'
import { addMonthsYM, billStatus, catById, catsOf, daysInMonth, firstDay, fmtBRL, lastDay, limitState, monthLabel, parseMoney, spendByCategory, sum, topCatId, ymOf, type FinData, type FinSettings, type YM } from '@/domain/finance'
import { addDaysISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Link } from '@tanstack/react-router'
import { usePreference } from '../prefs/usePreference'
import { brDate, dayTitle } from './shared'
import { MonthNav } from './ui'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const diffDays = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000)
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Quanto já foi gasto nas categorias que têm limite. */
function spentOnLimited(list: FinExpense[], settings: FinSettings) {
  const cats = catsOf(settings, 'variavel')
  const ids = new Set(cats.filter((c) => !c.parentId && c.limit).map((c) => c.id))
  return sum(list.filter((e) => ids.has(topCatId(cats, e.category) ?? '')).map((e) => e.amount))
}

/**
 * A visualização nova que aparece primeiro numa página que já tinha as dela guardadas (22/12: “Painel do mês” das Despesas).
 * Liga uma vez só e põe na frente; se ela desligar depois, não volta.
 */
export function useIntroduceView<Id extends string>(views: { enabled: Id[]; toggle: (id: Id) => void; move: (id: Id, to: number) => void; isLoading: boolean }, id: Id, key: string) {
  const pref = usePreference(`visao-nova:${key}`, { done: false })
  useEffect(() => {
    if (pref.loading || views.isLoading || pref.value.done) return
    if (!views.enabled.includes(id)) return views.toggle(id)
    if (views.enabled[0] !== id) return views.move(id, 0)
    pref.save({ done: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pref.loading, pref.value.done, views.isLoading, views.enabled.join('|')])
}

export function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'warn' | 'bad' }) {
  return (
    <div className={cn('fin-tile', tone && `is-${tone}`)}>
      <small>{label}</small>
      <b>{value}</b>
      {sub && <small>{sub}</small>}
    </div>
  )
}

export function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <span className="fin-pb" aria-hidden>
      <i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </span>
  )
}

/** Uma linha de dinheiro (prévia de 27/12): desenho da categoria, nome, quando, valor e o botão de marcar. */
export function FinLine({ cat, title, sub, value, tone, late, onOpen, children }: { cat: FinCat; title: string; sub: string; value: number; tone?: 'ok'; late?: boolean; onOpen: () => void; children?: ReactNode }) {
  return (
    <li className={cn('fin-line', late && 'is-late')} style={{ '--c': cat.color } as CSSProperties}>
      <span className="fin-dot" aria-hidden>
        <Icon name={cat.icon ?? 'wallet'} />
      </span>
      <button type="button" className="fin-soon-main" onClick={onOpen}>
        <b>{title}</b>
        <small>{sub}</small>
      </button>
      <b className={cn('fin-line-v', tone && `is-${tone}`)}>{fmtBRL(value)}</b>
      {children}
    </li>
  )
}

/** Barra com nome e valor em cima (Entrou, Contas fixas, Mercado…). */
function FlowBar({ label, value, pct, color, note }: { label: string; value: number; pct: number; color: string; note?: string }) {
  return (
    <div className="fin-flow">
      <span>
        {label}
        {note && <small> {note}</small>}
      </span>
      <b>{fmtBRL(value)}</b>
      <Bar pct={pct} color={color} />
    </div>
  )
}

/* ---------------- Despesas variáveis ---------------- */

/** O mês num olhar: quanto foi, quanto ainda dá (no total e por categoria), anotar rápido e os gastos do mês por dia. */
export function ExpensesPanel({ data, settings, ym, onYm, today, onOpen, onAddDay }: { data: FinData; settings: FinSettings; ym: YM; onYm: (ym: YM) => void; today: string; onOpen: (e: FinExpense) => void; onAddDay: (date: string) => void }) {
  const cats = catsOf(settings, 'variavel')
  const tops = cats.filter((c) => !c.parentId)
  const isNow = ymOf(today) === ym
  const list = useMemo(() => data.expenses.filter((e) => e.date >= firstDay(ym) && e.date <= lastDay(ym)).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [data.expenses, ym])
  const total = sum(list.map((e) => e.amount))
  const catLimitSum = sum(tops.map((c) => c.limit ?? 0))
  const limit = settings.monthlyLimit || catLimitSum || null
  // o limite que é a soma das categorias só conta os gastos dessas categorias (28/12)
  const gen = limit ? limitState(settings.monthlyLimit ? total : spentOnLimited(list, settings), limit) : null
  const left = daysInMonth(ym) - Number(today.slice(8)) + 1
  const todayList = list.filter((e) => e.date === today)
  const rows = tops
    .map((c) => {
      const spent = sum(list.filter((e) => topCatId(cats, e.category) === c.id).map((e) => e.amount))
      return { c, spent, st: c.limit ? limitState(spent, c.limit) : null }
    })
    .concat((() => {
      const none = sum(list.filter((e) => !tops.some((c) => c.id === topCatId(cats, e.category))).map((e) => e.amount))
      return none ? [{ c: catById(cats, null), spent: none, st: null }] : []
    })())
    .filter((r) => r.spent > 0 || r.st)
    .sort((a, b) => b.spent - a.spent)
  const days = useMemo(() => {
    const map = new Map<string, FinExpense[]>()
    for (const e of list) map.set(e.date, [...(map.get(e.date) ?? []), e])
    return [...map.entries()]
  }, [list])
  const [openDays, setOpenDays] = useState<string[]>([])
  return (
    <div className="fin-panel flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <MonthNav ym={ym} onChange={onYm} />
        {isNow && <span className="text-sm text-muted">{left === 1 ? 'último dia do mês' : `faltam ${left} dias`}</span>}
      </div>
      <div className="fin-tiles" role="group" aria-label={`Resumo de ${monthLabel(ym)}`}>
        <Tile label="Gastei no mês" value={fmtBRL(total)} sub={plural(list.length, 'gasto', 'gastos')} />
        {gen ? (
          <Tile label="Falta para o limite" value={gen.left >= 0 ? fmtBRL(gen.left) : `${fmtBRL(-gen.left)} acima`} sub={`do limite de ${fmtBRL(gen.limit)}`} tone={gen.level === 'acima' ? 'bad' : gen.level === 'perto' ? 'warn' : 'good'} />
        ) : (
          <Tile label="Falta para o limite" value="—" sub="sem limite: ponha em Categorias" />
        )}
        {gen && isNow ? <Tile label="Por dia, até o fim do mês" value={gen.left > 0 ? fmtBRL(gen.left / left) : fmtBRL(0)} sub={gen.left > 0 ? 'para ficar no limite' : 'o limite já acabou'} /> : <Tile label="Média por dia" value={fmtBRL(total / (isNow ? Number(today.slice(8)) : daysInMonth(ym)))} sub={isNow ? 'até hoje' : 'no mês'} />}
        {isNow ? <Tile label="Hoje" value={fmtBRL(sum(todayList.map((e) => e.amount)))} sub={plural(todayList.length, 'gasto', 'gastos')} /> : <Tile label="Dias com gasto" value={String(days.length)} sub={`de ${daysInMonth(ym)}`} />}
      </div>
      <QuickAdd settings={settings} today={today} />
      <div className="fin-panel-cols">
        <section className="card" aria-label="Por categoria">
          <h2 className="m-0 mb-2 font-display text-lg font-semibold">Por categoria</h2>
          {rows.length ? (
            <div className="fin-table-wrap">
              <table className="fin-ctab">
                <thead>
                  <tr>
                    <th scope="col">Categoria</th>
                    <th scope="col" className="r">
                      Gastei
                    </th>
                    <th scope="col" className="r">
                      Limite
                    </th>
                    <th scope="col">
                      <span className="sr-only">Quanto do limite</span>
                    </th>
                    <th scope="col" className="r">
                      Ainda posso
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ c, spent, st }) => (
                    <tr key={c.id || 'sem'}>
                      <th scope="row">
                        <i className="fin-cdot" style={{ background: c.color }} aria-hidden /> {c.name}
                      </th>
                      <td className="r">{fmtBRL(spent)}</td>
                      <td className="r">{st ? fmtBRL(st.limit) : '—'}</td>
                      <td className="w-[28%]">{st ? <Bar pct={st.pct} color={c.color} /> : null}</td>
                      <td className={cn('r', st ? `is-${st.level}` : 'text-muted')}>{!st ? 'sem limite' : st.level === 'acima' ? `${fmtBRL(-st.left)} acima` : `${fmtBRL(st.left)}${st.level === 'perto' ? ' · perto' : ''}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhum gasto em {monthLabel(ym)}.</p>
          )}
        </section>
        <section className="card" aria-label="Gastos do mês">
          <h2 className="m-0 mb-2 font-display text-lg font-semibold">Gastos do mês</h2>
          {!days.length ? (
            <p className="m-0 text-sm text-muted">Nada anotado em {monthLabel(ym)}.</p>
          ) : (
            <div className="flex flex-col">
              {days.map(([date, items], i) => {
                const open = i === 0 || openDays.includes(date)
                return (
                  <div key={date} className="fin-pday">
                    <button type="button" className="fin-pday-h" aria-expanded={open} onClick={() => setOpenDays((d) => (d.includes(date) ? d.filter((x) => x !== date) : [...d, date]))}>
                      <span>{dayTitle(date)}</span>
                      <b>{fmtBRL(sum(items.map((e) => e.amount)))}</b>
                    </button>
                    {open && (
                      <ul className="fin-pday-list">
                        {items.map((e) => {
                          const c = catById(cats, e.category)
                          return (
                            <li key={e.id}>
                              <button type="button" onClick={() => onOpen(e)}>
                                <i className="fin-cdot" style={{ background: c.color }} aria-hidden />
                                <span className="min-w-0 flex-1 truncate">{e.description}</span>
                                <b>{fmtBRL(e.amount)}</b>
                              </button>
                            </li>
                          )
                        })}
                        <li>
                          <button type="button" className="text-muted" onClick={() => onAddDay(date)}>
                            + gasto neste dia
                          </button>
                        </li>
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

/** Anotar um gasto sem abrir janela: valor, o quê e a categoria. Vai para hoje. */
function QuickAdd({ settings, today }: { settings: FinSettings; today: string }) {
  const insert = useInsert('fin_expenses')
  const tops = catsOf(settings, 'variavel').filter((c) => !c.parentId)
  const [amount, setAmount] = useState('')
  const [what, setWhat] = useState('')
  const [cat, setCat] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const save = () => {
    const value = parseMoney(amount)
    if (value == null || value < 0) return setErr('Informe o valor, como 35,90.')
    if (!what.trim()) return setErr('Escreva o que foi o gasto.')
    insert.mutate({ description: what.trim(), amount: value, date: today, category: cat || null, paymentMethod: null, notes: null, receipt: null })
    toast({ message: `Gasto anotado: ${what.trim()}, ${fmtBRL(value)}.` })
    setAmount('')
    setWhat('')
    setErr(null)
  }
  return (
    <form
      className="fin-quick"
      aria-label="Anotar um gasto"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <b className="text-sm">Anotar um gasto:</b>
      <input className="input fin-quick-v" inputMode="decimal" placeholder="R$ 0,00" aria-label="Valor" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <input className="input fin-quick-w" placeholder="o quê (ex.: padaria)" aria-label="O quê" maxLength={200} value={what} onChange={(e) => setWhat(e.target.value)} />
      <div className="fin-quick-cats" role="radiogroup" aria-label="Categoria">
        {tops.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={cat === c.id} className="chip chip-sm" style={{ '--c': c.color } as CSSProperties} onClick={() => setCat(cat === c.id ? '' : c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <Button size="sm" type="submit">
        Salvar
      </Button>
      {err && (
        <p className="m-0 w-full text-sm text-[color:var(--v-status-atrasado)]" role="alert">
          {err}
        </p>
      )}
    </form>
  )
}

/* ---------------- Despesas fixas ---------------- */

/** O que já paguei e o que falta no mês: atrasadas, próximas e pagas, com “✓ Paguei”, e a tabelinha por categoria. */
export function BillsPanel({ data, settings, ym, onYm, today, onOpen, setPaid }: { data: FinData; settings: FinSettings; ym: YM; onYm: (ym: YM) => void; today: string; onOpen: (b: FinBill) => void; setPaid: (b: FinBill, on: boolean) => void }) {
  const cats = catsOf(settings, 'fixa')
  const ofMonth = data.bills.filter((b) => b.dueDate >= firstDay(ym) && b.dueDate <= lastDay(ym)).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name))
  const paid = ofMonth.filter((b) => b.status === 'paga')
  const open = ofMonth.filter((b) => b.status !== 'paga')
  const late = [...data.bills.filter((b) => billStatus(b, today) === 'atrasada' && b.dueDate < firstDay(ym)), ...open.filter((b) => billStatus(b, today) === 'atrasada')]
  const upcoming = open.filter((b) => billStatus(b, today) !== 'atrasada')
  const next = data.bills.filter((b) => b.status !== 'paga' && b.dueDate >= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  const total = sum(ofMonth.map((b) => b.amount))
  const byCat = (() => {
    const map = new Map<string, { all: number; paid: number }>()
    for (const b of ofMonth) {
      const id = topCatId(cats, b.category)
      const cur = map.get(id) ?? { all: 0, paid: 0 }
      map.set(id, { all: cur.all + b.amount, paid: cur.paid + (b.status === 'paga' ? b.amount : 0) })
    }
    return [...map.entries()].map(([id, v]) => ({ c: catById(cats, id), ...v })).sort((a, b) => b.all - a.all)
  })()
  const when = (b: FinBill) => {
    if (b.status === 'paga') return `paga em ${brDate(b.paidDate)}`
    const d = diffDays(today, b.dueDate)
    return d < 0 ? `venceu há ${plural(-d, 'dia', 'dias')}` : d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `em ${d} dias`
  }
  const month = monthLabel(ym).split(' ')[0]
  const isLate = (b: FinBill) => late.includes(b)
  const card = (b: FinBill) => {
    const c = catById(cats, b.category)
    return (
      <li key={b.id} className={cn('fin-bcard', b.status === 'paga' && 'is-paid', isLate(b) && 'is-late')} style={{ '--c': c.color } as CSSProperties}>
        <span className="fin-dot" aria-hidden>
          <Icon name={c.icon ?? 'receipt'} />
        </span>
        <button type="button" className="fin-soon-main" onClick={() => onOpen(b)}>
          <b>{b.name}</b>
          <small>
            dia {Number(b.dueDate.slice(8))}
            {b.dueDate < firstDay(ym) ? ` de ${MONTHS[Number(b.dueDate.slice(5, 7)) - 1]}` : ''} · {when(b)}
          </small>
        </button>
        <b className="fin-bcard-v">{fmtBRL(b.amount)}</b>
        {b.status === 'paga' ? (
          <button type="button" className="fin-ok" onClick={() => setPaid(b, false)} aria-label={`${b.name}: paga. Desfazer`} title="Desfazer">
            Paga
          </button>
        ) : (
          <Button size="sm" variant={isLate(b) ? 'primary' : 'secondary'} onClick={() => setPaid(b, true)} aria-label={`Paguei ${b.name}`}>
            Paguei
          </Button>
        )}
      </li>
    )
  }
  return (
    <div className="fin-panel flex flex-col gap-4">
      <MonthNav ym={ym} onChange={onYm} />
      <div className="fin-tiles" role="group" aria-label={`Despesas fixas de ${monthLabel(ym)}`}>
        <Tile label="Já paguei" value={fmtBRL(sum(paid.map((b) => b.amount)))} sub={plural(paid.length, 'conta', 'contas')} />
        <Tile label="Falta pagar" value={fmtBRL(sum(open.map((b) => b.amount)))} sub={plural(open.length, 'conta', 'contas')} />
        <Tile label="Próxima" value={next ? next.name : '—'} sub={next ? dayTitle(next.dueDate).toLowerCase() : 'nada pendente'} />
        <Tile label="Atrasadas" value={String(late.length)} sub={late.length ? fmtBRL(sum(late.map((b) => b.amount))) : 'tudo em dia'} tone={late.length ? 'bad' : undefined} />
      </div>
      <section className="card fin-card" aria-label={`Contas de ${month}`}>
        <header>
          <h2>Contas de {month}</h2>
          <span>
            {plural(ofMonth.length, 'conta', 'contas')}, {fmtBRL(total)}
          </span>
        </header>
        {!ofMonth.length && !late.length && <p className="m-0 text-sm text-muted">Nenhum vencimento em {monthLabel(ym)}.</p>}
        <ul className="fin-bcards">{[...late, ...upcoming, ...paid].map(card)}</ul>
      </section>
      {byCat.length > 0 && (
        <section className="card fin-card" aria-label="Por categoria">
          <header>
            <h2>Por categoria</h2>
            <span>a barra mostra quanto já foi pago</span>
          </header>
          <div className="fin-flows">
            {byCat.map(({ c, all, paid: done }) => (
              <FlowBar key={c.id || 'sem'} label={c.name} value={all} pct={all ? (done / all) * 100 : 0} color={c.color} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/* ---------------- Visão geral ---------------- */

/**
 * Painel da Visão geral (22/12, prévia aprovada): saldo de hoje, entrou, saiu e guardado no mês; “ainda posso gastar” (o mesmo das Despesas variáveis);
 * para onde foi o dinheiro (fixas + variáveis); o que vence nos próximos dias, com “Paguei”/“Recebi”; e a reserva perto da meta.
 */
export function OverviewPanel({ data, settings, ym, today, summary, available, reserve, onOpenBill, onOpenIncome }: { data: FinData; settings: FinSettings; ym: YM; today: string; summary: { received: number; expected: number; fixedPaid: number; variable: number; consumption: number; saved: number }; available: number; reserve: { balance: number; goal: number | null; pct: number | null } | null; onOpenBill: (b: FinBill) => void; onOpenIncome: (i: FinIncome) => void }) {
  const updBill = useUpdate('fin_bills')
  const updInc = useUpdate('fin_incomes')
  const isNow = ymOf(today) === ym
  const vcats = catsOf(settings, 'variavel')
  const vtops = vcats.filter((c) => !c.parentId)
  const limit = settings.monthlyLimit || sum(vtops.map((c) => c.limit ?? 0)) || null
  const gen = limit ? limitState(settings.monthlyLimit ? summary.variable : spentOnLimited(data.expenses.filter((e) => !e.deletedAt && e.date >= firstDay(ym) && e.date <= lastDay(ym)), settings), limit) : null
  const left = daysInMonth(ym) - Number(today.slice(8)) + 1
  const where = spendByCategory(data, settings, firstDay(ym), lastDay(ym))
  const top = where.slice(0, 5)
  const rest = where.slice(5)
  const rows = rest.length ? [...top, { id: 'outras', cat: { id: 'outras', name: `Outras (${rest.length})`, color: '#9b84d1' }, amount: sum(rest.map((r) => r.amount)), kind: 'variavel' as const }] : top
  const total = sum(where.map((r) => r.amount))
  const horizon = addDaysISO(today, 10)
  const soon = [
    ...data.bills.filter((b) => !b.deletedAt && b.status !== 'paga' && b.dueDate <= horizon).map((b) => ({ kind: 'bill' as const, date: b.dueDate, b })),
    ...data.incomes.filter((i) => !i.deletedAt && i.status !== 'recebido' && i.expectedDate <= horizon).map((i) => ({ kind: 'inc' as const, date: i.expectedDate, i })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const when = (d: string) => {
    const n = diffDays(today, d)
    return n < 0 ? `atrasada · ${brDate(d)}` : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : brDate(d)
  }
  // “ainda posso gastar” (28/12): o dinheiro que ela tem agora menos as contas do mês que faltam pagar (e as atrasadas).
  // O limite das variáveis só segura para menos: nunca mostra mais do que existe. Em outro mês, vale só o que entrou menos o que saiu.
  const fixed = sum(data.bills.filter((b) => !b.deletedAt && !b.cardId && b.dueDate >= firstDay(ym) && b.dueDate <= lastDay(ym)).map((b) => b.amount))
  const toPay = sum(data.bills.filter((b) => !b.deletedAt && b.status !== 'paga' && b.dueDate <= lastDay(ym)).map((b) => b.amount))
  const cash = isNow ? sum([available, -toPay]) : sum([summary.received, -fixed, -summary.variable])
  const byLimit = !!gen && gen.left < cash
  const free = byLimit ? gen.left : cash
  const max = Math.max(summary.received, fixed, summary.variable, 1)
  const month = monthLabel(ym).split(' ')[0]
  const biggest = rows[0]?.amount || 1
  return (
    <div className="fin-panel flex flex-col gap-4">
      <section className="card fin-hero" aria-label="Ainda posso gastar">
        <div>
          <small>Ainda posso gastar em {month}</small>
          <strong className={cn(free < 0 && 'is-bad')}>{free >= 0 ? fmtBRL(free) : `${fmtBRL(-free)} acima`}</strong>
          <small>
            {isNow && free > 0 ? `${fmtBRL(free / left)} por dia até o dia ${daysInMonth(ym)}` : byLimit ? 'do limite das despesas variáveis' : isNow ? 'o que você tem menos as contas a pagar' : 'o que entrou menos as contas e os gastos'}
            {byLimit && `, limite de ${fmtBRL(gen.limit)}`}
          </small>
          {isNow && !byLimit && (
            <small>
              {fmtBRL(available)} de saldo − {fmtBRL(toPay)} em contas a pagar
            </small>
          )}
        </div>
        <div className="fin-flows">
          <FlowBar label="Entrou" value={summary.received} pct={(summary.received / max) * 100} color="#2f7a52" note={summary.expected ? `faltam ${fmtBRL(summary.expected)}` : undefined} />
          <FlowBar label="Contas fixas" value={fixed} pct={(fixed / max) * 100} color="#3f659c" />
          <FlowBar label="Gastos do dia a dia" value={summary.variable} pct={(summary.variable / max) * 100} color="#ab325c" />
        </div>
      </section>
      <div className="fin-tiles" role="group" aria-label={`Resumo de ${monthLabel(ym)}`}>
        <Tile label={isNow ? 'Saldo disponível hoje' : 'Saldo disponível'} value={fmtBRL(available)} sub="entrou − saiu até hoje" tone={available < 0 ? 'bad' : undefined} />
        <Tile label="Saiu no mês" value={fmtBRL(summary.consumption)} sub={`contas pagas ${fmtBRL(summary.fixedPaid)}`} />
        <Tile label="Guardado no mês" value={fmtBRL(summary.saved)} sub="reserva e investimentos" />
        <Tile label="Reserva" value={reserve ? fmtBRL(reserve.balance) : '—'} sub={reserve?.goal != null ? `${Math.round(reserve.pct ?? 0)}% de ${fmtBRL(reserve.goal)}` : reserve ? 'sem meta ainda' : 'nenhuma ainda'} />
      </div>
      <div className="fin-two">
        <section className="card fin-card" aria-label="Para pagar e receber">
          <header>
            <h2>{soon.some((x) => x.kind !== 'bill') ? 'Para pagar e receber' : 'Para pagar'}</h2>
            <Link to={'/pilares/financas/despesas-fixas' as never}>ver todas</Link>
          </header>
          {!soon.length ? (
            <p className="m-0 text-sm text-muted">Nada vencendo nos próximos 10 dias.</p>
          ) : (
            <ul className="fin-lines">
              {soon.slice(0, 8).map((x) =>
                x.kind === 'bill' ? (
                  <FinLine key={x.b.id} cat={catById(catsOf(settings, 'fixa'), x.b.category)} title={x.b.name} sub={x.date < today ? when(x.date) : `vence ${when(x.date)}`} value={x.b.amount} late={x.date < today} onOpen={() => onOpenBill(x.b)}>
                    <Button size="sm" variant="secondary" onClick={() => updBill.mutate({ id: x.b.id, patch: { status: 'paga', paidDate: today } })} aria-label={`Paguei ${x.b.name}`}>
                      Paguei
                    </Button>
                  </FinLine>
                ) : (
                  <FinLine key={x.i.id} cat={catById(catsOf(settings, 'entrada'), x.i.category)} title={x.i.description} sub={`a receber, ${when(x.date)}`} value={x.i.amount} tone="ok" onOpen={() => onOpenIncome(x.i)}>
                    <Button size="sm" variant="secondary" onClick={() => updInc.mutate({ id: x.i.id, patch: { status: 'recebido', receivedDate: today } })} aria-label={`Recebi ${x.i.description}`}>
                      Recebi
                    </Button>
                  </FinLine>
                ),
              )}
            </ul>
          )}
        </section>
        <section className="card fin-card" aria-label="Onde foi o dinheiro">
          <header>
            <h2>Onde foi o dinheiro</h2>
            <Link to={'/pilares/financas/despesas-variaveis' as never}>despesas variáveis</Link>
          </header>
          {rows.length ? (
            <div className="fin-flows">
              {rows.map((r) => (
                <FlowBar key={`${r.kind}-${r.id}`} label={r.kind === 'fixa' && !r.cat.id ? 'Contas sem categoria' : r.cat.name} value={r.amount} pct={(r.amount / biggest) * 100} color={r.cat.color} note={total ? `${Math.round((r.amount / total) * 100)}%` : undefined} />
              ))}
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhum gasto em {monthLabel(ym)}.</p>
          )}
        </section>
      </div>
    </div>
  )
}

/* ---------------- Entradas ---------------- */

/** Painel das Entradas: recebido, falta receber, previsto e a comparação com o mês passado; de onde veio, a receber (com “Recebi”) e recebidas. */
export function IncomesPanel({ data, settings, ym, onYm, today, onOpen, onReceived }: { data: FinData; settings: FinSettings; ym: YM; onYm: (ym: YM) => void; today: string; onOpen: (i: FinIncome) => void; onReceived: (i: FinIncome) => void }) {
  const cats = catsOf(settings, 'entrada')
  const inM = (iso: string | null | undefined, m: YM) => !!iso && iso >= firstDay(m) && iso <= lastDay(m)
  const got = data.incomes.filter((i) => i.status === 'recebido' && inM(i.receivedDate, ym)).sort((a, b) => (b.receivedDate ?? '').localeCompare(a.receivedDate ?? ''))
  const waiting = data.incomes.filter((i) => i.status !== 'recebido' && (inM(i.expectedDate, ym) || (ymOf(today) === ym && i.expectedDate < firstDay(ym)))).sort((a, b) => a.expectedDate.localeCompare(b.expectedDate))
  const received = sum(got.map((i) => i.amount))
  const toGet = sum(waiting.map((i) => i.amount))
  const planned = sum([received, toGet])
  const prevYm = addMonthsYM(ym, -1)
  const prev = sum(data.incomes.filter((i) => i.status === 'recebido' && inM(i.receivedDate, prevYm)).map((i) => i.amount))
  const diff = sum([planned, -prev])
  const prevName = monthLabel(prevYm).split(' ')[0]
  const months = Array.from({ length: 6 }, (_, n) => addMonthsYM(ym, n - 5))
  const byMonth = months.map((m) => ({ m, v: sum(data.incomes.filter((i) => (i.status === 'recebido' ? inM(i.receivedDate, m) : m === ym && inM(i.expectedDate, m))).map((i) => i.amount)) }))
  const top = Math.max(...byMonth.map((x) => x.v), 1)
  const withValue = byMonth.filter((x) => x.v > 0)
  const avg = withValue.length ? sum(withValue.map((x) => x.v)) / withValue.length : 0
  const item = (i: FinIncome) => {
    const done = i.status === 'recebido'
    const late = !done && i.expectedDate < today
    return (
      <FinLine key={i.id} cat={catById(cats, i.category)} title={i.description} sub={done ? `recebido em ${brDate(i.receivedDate)}` : `${late ? 'atrasada, era para ' : 'previsto para '}${brDate(i.expectedDate)}`} value={i.amount} late={late} onOpen={() => onOpen(i)}>
        {done ? (
          <span className="fin-ok">Recebi</span>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => onReceived(i)} aria-label={`Recebi ${i.description}`}>
            Recebi
          </Button>
        )}
      </FinLine>
    )
  }
  return (
    <div className="fin-panel flex flex-col gap-4">
      <MonthNav ym={ym} onChange={onYm} />
      <div className="fin-tiles" role="group" aria-label={`Entradas de ${monthLabel(ym)}`}>
        <Tile label="Já recebi" value={fmtBRL(received)} sub={plural(got.length, 'entrada', 'entradas')} />
        <Tile label="Falta receber" value={fmtBRL(toGet)} sub={plural(waiting.length, 'prevista', 'previstas')} tone={waiting.some((i) => i.expectedDate < today) ? 'bad' : undefined} />
        <Tile label="Total do mês" value={fmtBRL(planned)} sub={diff === 0 ? `igual a ${prevName}` : `${fmtBRL(Math.abs(diff))} a ${diff > 0 ? 'mais' : 'menos'} que ${prevName}`} />
        <Tile label="Média" value={fmtBRL(avg)} sub="últimos 6 meses" />
      </div>
      <div className="fin-two">
        <section className="card fin-card" aria-label="Entradas do mês">
          <header>
            <h2>Neste mês</h2>
          </header>
          {got.length + waiting.length ? <ul className="fin-lines">{[...waiting, ...got].map(item)}</ul> : <p className="m-0 text-sm text-muted">Nenhuma entrada em {monthLabel(ym)}.</p>}
        </section>
        <section className="card fin-card" aria-label="Últimos 6 meses">
          <header>
            <h2>Últimos 6 meses</h2>
          </header>
          <ul className="fin-cols6">
            {byMonth.map(({ m, v }) => (
              <li key={m} className={cn(m === ym && 'is-now')}>
                <button type="button" onClick={() => onYm(m)} aria-label={`${monthLabel(m)}: ${fmtBRL(v)}`} title={fmtBRL(v)}>
                  <i style={{ height: `${Math.max(2, (v / top) * 100)}%` }} />
                </button>
                <small>{MONTHS[Number(m.slice(5, 7)) - 1]}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
