import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Check } from 'lucide-react'
import { useInsert, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { FinBill, FinExpense, FinIncome } from '@/domain/entities'
import { addMonthsYM, billStatus, catById, catsOf, daysInMonth, firstDay, fmtBRL, lastDay, limitState, monthLabel, parseMoney, spendByCategory, sum, topCatId, ymOf, type FinData, type FinSettings, type YM } from '@/domain/finance'
import { addDaysISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { brDate, dayTitle } from './shared'
import { MonthNav } from './ui'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const diffDays = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000)
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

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
  const gen = limit ? limitState(total, limit) : null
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
          <Tile label="Ainda posso gastar" value={gen.left >= 0 ? fmtBRL(gen.left) : `${fmtBRL(-gen.left)} acima`} sub={`do limite de ${fmtBRL(gen.limit)}`} tone={gen.level === 'acima' ? 'bad' : gen.level === 'perto' ? 'warn' : 'good'} />
        ) : (
          <Tile label="Ainda posso gastar" value="—" sub="sem limite: ponha em Categorias" />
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
  const bill = (b: FinBill, tone?: 'late' | 'paid') => {
    const c = catById(cats, b.category)
    return (
      <li key={b.id} className={cn('fin-bill', tone && `is-${tone}`)} style={{ '--c': c.color } as CSSProperties}>
        <span className="fin-bill-d" aria-hidden>
          <b>{b.dueDate.slice(8)}</b>
          <small>{MONTHS[Number(b.dueDate.slice(5, 7)) - 1]}</small>
        </span>
        <button type="button" className="fin-bill-main" onClick={() => onOpen(b)}>
          <b>{b.name}</b>
          <small>
            {c.name} · {when(b)}
          </small>
        </button>
        <b className="fin-bill-v">{fmtBRL(b.amount)}</b>
        {b.status === 'paga' ? (
          <button type="button" className="chip chip-sm fin-bill-paid" onClick={() => setPaid(b, false)} aria-label={`${b.name}: paga. Desfazer`} title="Desfazer">
            <Check aria-hidden /> paga
          </button>
        ) : (
          <Button size="sm" variant={tone === 'late' ? 'primary' : 'secondary'} onClick={() => setPaid(b, true)} aria-label={`Paguei ${b.name}`}>
            <Check aria-hidden /> Paguei
          </Button>
        )}
      </li>
    )
  }
  return (
    <div className="fin-panel flex flex-col gap-4">
      <MonthNav ym={ym} onChange={onYm} />
      <div className="fin-tiles" role="group" aria-label={`Despesas fixas de ${monthLabel(ym)}`}>
        <Tile label="Contas do mês" value={fmtBRL(total)} sub={plural(ofMonth.length, 'conta', 'contas')} />
        <Tile label="Já paguei" value={fmtBRL(sum(paid.map((b) => b.amount)))} sub={plural(paid.length, 'conta', 'contas')} tone="good" />
        <Tile label="Falta pagar" value={fmtBRL(sum(open.map((b) => b.amount)))} sub={late.length ? `${plural(late.length, 'atrasada', 'atrasadas')}` : plural(open.length, 'conta', 'contas')} tone={late.length ? 'bad' : undefined} />
        <Tile label="Próximo vencimento" value={next ? brDate(next.dueDate) : '—'} sub={next ? next.name : 'nada pendente'} />
      </div>
      <div className="fin-panel-cols is-bills">
        <div className="flex flex-col gap-1">
          {!ofMonth.length && !late.length && <p className="card m-0 text-sm text-muted">Nenhum vencimento em {monthLabel(ym)}.</p>}
          {late.length > 0 && (
            <>
              <h3 className="fin-gh is-late">Atrasada{late.length > 1 ? 's' : ''}</h3>
              <ul className="fin-bills">{late.map((b) => bill(b, 'late'))}</ul>
            </>
          )}
          {upcoming.length > 0 && (
            <>
              <h3 className="fin-gh">Próximos</h3>
              <ul className="fin-bills">{upcoming.map((b) => bill(b))}</ul>
            </>
          )}
          {paid.length > 0 && (
            <>
              <h3 className="fin-gh">Pagas</h3>
              <ul className="fin-bills">{paid.map((b) => bill(b, 'paid'))}</ul>
            </>
          )}
        </div>
        {byCat.length > 0 && (
          <section className="card" aria-label="Por categoria">
            <h2 className="m-0 mb-2 font-display text-lg font-semibold">Por categoria</h2>
            <div className="fin-table-wrap">
              <table className="fin-ctab">
                <thead>
                  <tr>
                    <th scope="col">Categoria</th>
                    <th scope="col" className="r">
                      Do mês
                    </th>
                    <th scope="col">
                      <span className="sr-only">Quanto já foi pago</span>
                    </th>
                    <th scope="col" className="r">
                      Falta
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {byCat.map(({ c, all, paid: p }) => (
                    <tr key={c.id || 'sem'}>
                      <th scope="row">
                        <i className="fin-cdot" style={{ background: c.color }} aria-hidden /> {c.name}
                      </th>
                      <td className="r">{fmtBRL(all)}</td>
                      <td className="w-[32%]">
                        <Bar pct={all ? (p / all) * 100 : 0} color={c.color} />
                      </td>
                      <td className={cn('r', all - p <= 0 && 'is-ok')}>{all - p <= 0 ? 'tudo pago' : fmtBRL(all - p)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="m-0 mt-2 text-xs text-muted">A barra mostra quanto da categoria já foi pago no mês.</p>
          </section>
        )}
      </div>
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
  const gen = limit ? limitState(summary.variable, limit) : null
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
  return (
    <div className="fin-panel flex flex-col gap-4">
      <div className="fin-tiles" role="group" aria-label={`Resumo de ${monthLabel(ym)}`}>
        <Tile label={isNow ? 'Saldo disponível hoje' : 'Saldo disponível'} value={fmtBRL(available)} sub="entrou − saiu até hoje" tone={available < 0 ? 'bad' : 'good'} />
        <Tile label="Entrou no mês" value={fmtBRL(summary.received)} sub={summary.expected ? `${fmtBRL(sum([summary.received, summary.expected]))} previstos` : 'nada previsto em aberto'} />
        <Tile label="Saiu no mês" value={fmtBRL(summary.consumption)} sub={`fixas ${fmtBRL(summary.fixedPaid)} · variáveis ${fmtBRL(summary.variable)}`} />
        <Tile label="Guardado no mês" value={fmtBRL(summary.saved)} sub="reserva + investimentos" />
      </div>
      <section className="card fin-left" aria-label="Ainda posso gastar">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <b className="text-sm">Ainda posso gastar {isNow ? 'este mês' : `em ${monthLabel(ym)}`}</b>
          {gen ? (
            <span className="text-sm">
              <b className={cn(`is-${gen.level}`)}>{gen.left >= 0 ? fmtBRL(gen.left) : `${fmtBRL(-gen.left)} acima`}</b> <span className="text-muted">de {fmtBRL(gen.limit)} nas variáveis</span>
            </span>
          ) : (
            <span className="text-sm text-muted">sem limite: ponha em Categorias, nas Despesas variáveis</span>
          )}
        </div>
        {gen && <Bar pct={gen.pct} color={gen.level === 'acima' ? 'var(--v-status-atrasado)' : gen.level === 'perto' ? '#b27a12' : 'var(--v-pillar-financas)'} />}
        {gen && isNow && gen.left > 0 && <small className="text-muted">{left === 1 ? 'Último dia do mês' : `Faltam ${left} dias`} · dá uns {fmtBRL(gen.left / left)} por dia</small>}
      </section>
      <div className="fin-panel-cols">
        <section className="card" aria-label="Para onde foi">
          <h2 className="m-0 mb-2 font-display text-lg font-semibold">Para onde foi</h2>
          {rows.length ? (
            <div className="fin-table-wrap">
              <table className="fin-ctab">
                <thead>
                  <tr>
                    <th scope="col">Categoria</th>
                    <th scope="col" className="r">
                      Gastei
                    </th>
                    <th scope="col">
                      <span className="sr-only">Parte do mês</span>
                    </th>
                    <th scope="col" className="r">
                      % do mês
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const pct = total ? (r.amount / total) * 100 : 0
                    return (
                      <tr key={`${r.kind}-${r.id}`}>
                        <th scope="row">
                          <i className="fin-cdot" style={{ background: r.cat.color }} aria-hidden /> {r.kind === 'fixa' && !r.cat.id ? 'Contas sem categoria' : r.cat.name}
                          {r.kind === 'fixa' && r.id !== 'outras' && r.cat.id && <small className="text-muted"> fixa</small>}
                        </th>
                        <td className="r">{fmtBRL(r.amount)}</td>
                        <td className="w-[32%]">
                          <Bar pct={pct} color={r.cat.color} />
                        </td>
                        <td className="r">{Math.round(pct)}%</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhum gasto em {monthLabel(ym)}.</p>
          )}
        </section>
        <section className="card" aria-label="Vence nos próximos dias">
          <h2 className="m-0 mb-2 font-display text-lg font-semibold">Vence nos próximos dias</h2>
          {!soon.length ? (
            <p className="m-0 text-sm text-muted">Nada vencendo nos próximos 10 dias.</p>
          ) : (
            <ul className="fin-soon">
              {soon.slice(0, 8).map((x) =>
                x.kind === 'bill' ? (
                  <li key={x.b.id} className={cn(x.date < today && 'is-late')}>
                    <button type="button" className="fin-soon-main" onClick={() => onOpenBill(x.b)}>
                      <b>{x.b.name}</b>
                      <small>conta fixa · {when(x.date)}</small>
                    </button>
                    <b>{fmtBRL(x.b.amount)}</b>
                    <Button size="sm" variant="secondary" onClick={() => updBill.mutate({ id: x.b.id, patch: { status: 'paga', paidDate: today } })} aria-label={`Paguei ${x.b.name}`}>
                      <Check aria-hidden /> Paguei
                    </Button>
                  </li>
                ) : (
                  <li key={x.i.id}>
                    <button type="button" className="fin-soon-main" onClick={() => onOpenIncome(x.i)}>
                      <b>{x.i.description}</b>
                      <small>entrada prevista · {when(x.date)}</small>
                    </button>
                    <b className="is-ok">{fmtBRL(x.i.amount)}</b>
                    <Button size="sm" variant="secondary" onClick={() => updInc.mutate({ id: x.i.id, patch: { status: 'recebido', receivedDate: today } })} aria-label={`Recebi ${x.i.description}`}>
                      <Check aria-hidden /> Recebi
                    </Button>
                  </li>
                ),
              )}
            </ul>
          )}
          {reserve && reserve.goal != null && (
            <div className="mt-3">
              <small className="text-muted">
                Reserva de emergência: <b className="text-[color:var(--v-ink)]">{fmtBRL(reserve.balance)}</b> de {fmtBRL(reserve.goal)} ({Math.round(reserve.pct ?? 0)}%)
              </small>
              <Bar pct={reserve.pct ?? 0} color="#b27a12" />
            </div>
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
  const diff = sum([received, -prev])
  const byCat = (() => {
    const map = new Map<string, { got: number; all: number }>()
    for (const i of [...got, ...waiting]) {
      const id = topCatId(cats, i.category)
      const cur = map.get(id) ?? { got: 0, all: 0 }
      map.set(id, { got: sum([cur.got, i.status === 'recebido' ? i.amount : 0]), all: sum([cur.all, i.amount]) })
    }
    return [...map.entries()].map(([id, v]) => ({ c: catById(cats, id), ...v })).sort((a, b) => b.all - a.all)
  })()
  const item = (i: FinIncome) => {
    const c = catById(cats, i.category)
    const late = i.status !== 'recebido' && i.expectedDate < today
    return (
      <li key={i.id} className={cn(late && 'is-late')}>
        <button type="button" className="fin-soon-main" onClick={() => onOpen(i)}>
          <b>{i.description}</b>
          <small>
            {i.status === 'recebido' ? brDate(i.receivedDate) : `${late ? 'atrasada · era para ' : 'prevista para '}${brDate(i.expectedDate)}`} · {c.name}
          </small>
        </button>
        <b className={cn(i.status === 'recebido' && 'is-ok')}>{fmtBRL(i.amount)}</b>
        {i.status !== 'recebido' && (
          <Button size="sm" variant="secondary" onClick={() => onReceived(i)} aria-label={`Recebi ${i.description}`}>
            <Check aria-hidden /> Recebi
          </Button>
        )}
      </li>
    )
  }
  return (
    <div className="fin-panel flex flex-col gap-4">
      <MonthNav ym={ym} onChange={onYm} />
      <div className="fin-tiles" role="group" aria-label={`Entradas de ${monthLabel(ym)}`}>
        <Tile label="Recebido" value={fmtBRL(received)} sub={plural(got.length, 'entrada', 'entradas')} tone="good" />
        <Tile label="Falta receber" value={fmtBRL(toGet)} sub={plural(waiting.length, 'prevista', 'previstas')} tone={waiting.some((i) => i.expectedDate < today) ? 'bad' : undefined} />
        <Tile label="Previsto no mês" value={fmtBRL(planned)} sub={planned ? `${Math.round((received / planned) * 100)}% já entrou` : 'nada previsto'} />
        <Tile label={`Comparado a ${monthLabel(prevYm).split(' ')[0]}`} value={diff === 0 ? 'igual' : `${diff > 0 ? '+ ' : '− '}${fmtBRL(Math.abs(diff))}`} sub={`${monthLabel(prevYm).split(' ')[0]}: ${fmtBRL(prev)}`} tone={diff > 0 ? 'good' : diff < 0 ? 'warn' : undefined} />
      </div>
      {planned > 0 && <Bar pct={(received / planned) * 100} color="var(--v-pillar-financas)" />}
      <div className="fin-panel-cols">
        <section className="card" aria-label="De onde veio">
          <h2 className="m-0 mb-2 font-display text-lg font-semibold">De onde veio</h2>
          {byCat.length ? (
            <div className="fin-table-wrap">
              <table className="fin-ctab">
                <thead>
                  <tr>
                    <th scope="col">Categoria</th>
                    <th scope="col" className="r">
                      Recebido
                    </th>
                    <th scope="col" className="r">
                      Previsto
                    </th>
                    <th scope="col">
                      <span className="sr-only">Quanto já entrou</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {byCat.map(({ c, got: g, all }) => (
                    <tr key={c.id || 'sem'}>
                      <th scope="row">
                        <i className="fin-cdot" style={{ background: c.color }} aria-hidden /> {c.name}
                      </th>
                      <td className="r">{fmtBRL(g)}</td>
                      <td className="r">{fmtBRL(all)}</td>
                      <td className="w-[30%]">
                        <Bar pct={all ? (g / all) * 100 : 0} color={c.color} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhuma entrada em {monthLabel(ym)}.</p>
          )}
        </section>
        <section className="card" aria-label="Entradas do mês">
          {waiting.length > 0 && (
            <>
              <h2 className="m-0 mb-2 font-display text-lg font-semibold">A receber</h2>
              <ul className="fin-soon">{waiting.map(item)}</ul>
            </>
          )}
          <h2 className={cn('m-0 mb-2 font-display text-lg font-semibold', waiting.length > 0 && 'mt-3')}>Recebidas</h2>
          {got.length ? <ul className="fin-soon">{got.map(item)}</ul> : <p className="m-0 text-sm text-muted">Nada recebido em {monthLabel(ym)} ainda.</p>}
        </section>
      </div>
    </div>
  )
}
