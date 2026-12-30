import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowDownLeft, PiggyBank, Plus, Receipt, Settings2, ShoppingBag, TrendingUp } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import {
  addMonthsYM,
  availableAt,
  availableFlows,
  delta,
  firstDay,
  fmtBRL,
  lastDay,
  investTotalsAt,
  lastMonths,
  monthLabel,
  monthShort,
  monthSummary,
  monthlySeries,
  reserveProgress,
  spendByCategory,
  type MonthSummary,
  type YM,
  ymOf,
} from '@/domain/finance'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { matchesQuery } from '@/lib/search'
import { PendingCard } from '../common/PageBlocks'
import { SubpageHub } from '../common/SubpageHub'
import { useCollection } from '@/data/hooks'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import type { GItem } from '../catalog/ItemViews'
import { wishOpen, type FinBill, type FinExpense, type FinIncome } from '@/domain/entities'
import type { FinData, FinSettings } from '@/domain/finance'
import { BarsChart, ChartBox, DonutList, Legend } from './charts'
import { BillDialog, ExpenseDialog, IncomeDialog } from './dialogs'
import { FinEmpty, FinSettingsDialog, MonthNav, catOf } from './ui'
import { brDate, EvolutionChart, S1, S2, S3 } from './shared'
import { History } from './Closings'
import { OverviewPanel } from './MonthPanels'
import { useOpenItem } from '../item/useOpenItem'
import { PlansBlock } from './Plans'
import { useFinData, useFinSettings, useFinSync } from './useFinance'

const IDS = ['dashboard', 'history'] as const
type OView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { dashboard: 'indicadores, resumo do mês e gráficos', history: 'o fechamento de cada mês e ano' }, { dashboard: 'Visão geral', history: 'Fechamentos' }, { things: true })
const DEFAULTS: OView[] = ['dashboard', 'history']

/**
 * Finanças › Visão geral: o mês em números de verdade (nada estimado), os gráficos e o fechamento de cada mês.
 * Saldo disponível = saldo inicial + entradas recebidas − contas pagas − gastos − o que foi para a reserva e investimentos (+ retiradas e resgates).
 */
export function FinanceOverviewPage() {
  useFinSync()
  const page = pageByKey('financas')!
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const openItem = useOpenItem()
  const today = todayISO()
  const [ym, setYm] = useState<YM>(ymOf(today))
  const [setup, setSetup] = useState(false)
  const [adding, setAdding] = useState<'entrada' | 'fixa' | 'gasto' | null>(null)
  const [edit, setEdit] = useState<{ income?: FinIncome; bill?: FinBill; expense?: FinExpense } | null>(null)
  const wish = useCollection('wishlist_items').data
  const openLists = (useCollection('shop_lists').data ?? []).filter((l) => l.status === 'aberta').length
  const views = usePageViews('financas', 'financas', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<OView | null>(null)
  const view: OView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'dashboard')

  const flows = useMemo(() => availableFlows(data), [data])
  const m = useMemo(() => monthSummary(data, settings, ym, today, flows), [data, settings, ym, today, flows])
  const prev = useMemo(() => monthSummary(data, settings, addMonthsYM(ym, -1), today, flows), [data, settings, ym, today, flows])
  const isNow = ym === ymOf(today)
  const at = isNow ? today : lastDay(ym) < today ? lastDay(ym) : today
  const available = availableAt(data, settings, at, flows)
  const empty = !data.incomes.length && !data.bills.length && !data.expenses.length && !data.investments.length && !data.reserves.length && settings.startBalance == null

  const firstReserve = data.reserves.find((r) => !r.deletedAt)
  const mainReserve = firstReserve ? reserveProgress(firstReserve, data, settings, today) : null

  // os números de cada parte nos cartões do topo (sempre o mês de hoje)
  const hubInfo = useMemo(() => {
    const from = firstDay(ymOf(today))
    const to = lastDay(ymOf(today))
    const alive = <T extends { deletedAt?: string | null }>(l: T[]) => l.filter((x) => !x.deletedAt)
    const inMonth = (iso: string | null | undefined) => !!iso && iso >= from && iso <= to
    const incomes = alive(data.incomes)
    const got = incomes.filter((i) => i.status === 'recebido' && inMonth(i.receivedDate))
    const invoices = alive(data.bills).filter((b) => b.cardId && b.status !== 'paga').sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    const bills = alive(data.bills).filter((b) => !b.cardId && inMonth(b.dueDate))
    const toPay = bills.filter((b) => b.status !== 'paga').length
    const lateBills = bills.filter((b) => b.status !== 'paga' && b.dueDate < today).length
    const spent = alive(data.expenses).filter((e) => inMonth(e.date))
    const wishes = (wish ?? []).filter((w) => !w.deletedAt && wishOpen(w)).length
    // 27/12: valores nos cartões, como na prévia aprovada
    const total = (l: { amount: number }[]) => fmtBRL(l.reduce((s, x) => s + x.amount, 0))
    return {
      'financas-entradas': got.length ? `${total(got)} recebidos` : 'nada recebido ainda',
      'financas-fixas': `${toPay} a pagar${lateBills ? `, ${lateBills} ${lateBills === 1 ? 'atrasada' : 'atrasadas'}` : ''}`,
      'financas-variaveis': `${total(spent)} no mês`,
      'financas-cartoes': invoices[0] ? `${fmtBRL(invoices[0].amount)} até ${invoices[0].dueDate.slice(8)}/${invoices[0].dueDate.slice(5, 7)}` : 'nenhuma fatura aberta',
      'financas-investimentos': `${fmtBRL(investTotalsAt(data, today).current + alive(data.reserves).reduce((s, r) => s + reserveProgress(r, data, settings, today).balance, 0))} guardados`,
      wishlist: `${wishes} ${wishes === 1 ? 'desejo' : 'desejos'}`,
      mercado: `${openLists} ${openLists === 1 ? 'lista aberta' : 'listas abertas'}`,
    }
  }, [data, settings, today, wish, openLists])

  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState('')
  const add = (k: 'entrada' | 'fixa' | 'gasto') => (setMenu(false), setAdding(k))

  return (
    <>
      <PageHeader page={page} />
      <div className="fin-page mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <SubpageHub parent="financas" label="Partes de Finanças" info={hubInfo} />
        <div className="page-toolbar">
          <ViewTabs label="Visualização das Finanças" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox className="tb-search" label="Buscar nas Finanças" value={search} onChange={setSearch} />
            <ViewsMenu pageLabel="Finanças" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" variant="secondary" onClick={() => setSetup(true)}>
              <Settings2 aria-hidden /> Ajustes
            </Button>
            <div className="card-menu" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setMenu(false)}>
              <Button size="sm" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                <Plus aria-hidden /> Anotar
              </Button>
              {menu && (
                <div className="card-menu-pop" role="group" aria-label="Registrar">
                  <button type="button" onClick={() => add('gasto')}>
                    <ShoppingBag aria-hidden /> Gasto
                  </button>
                  <button type="button" onClick={() => add('entrada')}>
                    <ArrowDownLeft aria-hidden /> Entrada
                  </button>
                  <button type="button" onClick={() => add('fixa')}>
                    <Receipt aria-hidden /> Conta fixa
                  </button>
                  <Link to="/pilares/financas/investimentos-e-reservas" search={{ aba: 'reserva' } as never}>
                    <PiggyBank aria-hidden /> Reserva
                  </Link>
                  <Link to="/pilares/financas/investimentos-e-reservas" search={{ aba: 'investimentos' } as never}>
                    <TrendingUp aria-hidden /> Investimento
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : search.trim() ? (
          <ForeignView id="list" data={NO_DATES} today={today} options={{}} setOptions={() => {}} items={movementItems(data, settings, null, setEdit).filter((i) => matchesQuery([i.title, ...i.facts.map((f) => f.value), i.note].join(' '), search))} />
        ) : view === 'dashboard' ? (
          empty ? (
            <>
            <FinEmpty
              title="Suas finanças começam aqui"
              actions={
                <>
                  <Button onClick={() => setSetup(true)}>Informar o saldo de hoje</Button>
                  <Button variant="secondary" onClick={() => setAdding('entrada')}>
                    Registrar uma entrada
                  </Button>
                </>
              }
            >
              Comece informando quanto você tem disponível hoje e a partir de quando quer acompanhar. Depois, registre as entradas, as contas fixas e os gastos: os indicadores e gráficos aparecem com os seus números, nunca com valores inventados.
            </FinEmpty>
              <PendingCard area="financas" />
            </>
          ) : (
            <>
              <MonthNav ym={ym} onChange={setYm} />
              {m.warnings.length > 0 && <Warnings list={m.warnings} onBalance={settings.startBalance == null ? () => setSetup(true) : undefined} />}
              <OverviewPanel data={data} settings={settings} ym={ym} today={today} summary={m} available={available} reserve={mainReserve} onOpenBill={(b) => openItem('conta', b.id)} onOpenIncome={(i) => openItem('entrada', i.id)} />
              <PendingCard area="financas" />
              <PlansBlock ym={ym} currentYm={ymOf(today)} available={available} />
              <details className="fin-more">
                <summary>Comparar com o mês passado e ver os gráficos</summary>
                <div className="mt-3 flex flex-col gap-4">
                  <MonthCompare m={m} prev={prev} />
                  <Charts ym={ym} />
                </div>
              </details>
            </>
          )
        ) : view === 'history' ? (
          <History onPick={(x) => (setYm(x), setPicked('dashboard'))} />
        ) : (
          <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={movementItems(data, settings, ym, setEdit)} />
        )}
      </div>
      <FinSettingsDialog open={setup} onClose={() => setSetup(false)} />
      <IncomeDialog open={adding === 'entrada' || !!edit?.income} income={edit?.income ?? null} onClose={() => (setAdding(null), setEdit(null))} />
      <BillDialog open={adding === 'fixa' || !!edit?.bill} bill={edit?.bill ?? null} onClose={() => (setAdding(null), setEdit(null))} />
      <ExpenseDialog open={adding === 'gasto' || !!edit?.expense} expense={edit?.expense ?? null} onClose={() => (setAdding(null), setEdit(null))} />
    </>
  )
}

function Warnings({ list, onBalance }: { list: string[]; onBalance?: () => void }) {
  return (
    <div className="fin-warn" role="note">
      <AlertTriangle aria-hidden />
      <div>
        <p className="m-0 font-semibold">Informação incompleta</p>
        <ul>
          {list.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
        {onBalance && (
          <Button size="sm" variant="secondary" className="mt-2" onClick={onBalance}>
            Informar o saldo
          </Button>
        )}
      </div>
    </div>
  )
}

/** O resumo do mês, linha a linha, comparado com o mês anterior. */
const LINES: { key: keyof MonthSummary; label: string; good?: 'up' | 'down'; strong?: boolean }[] = [
  { key: 'openingBalance', label: 'Saldo no início do mês', strong: true },
  { key: 'received', label: 'Entradas recebidas', good: 'up' },
  { key: 'fixedPaid', label: 'Despesas fixas pagas', good: 'down' },
  { key: 'variable', label: 'Despesas variáveis', good: 'down' },
  { key: 'consumption', label: 'Total de consumo', good: 'down', strong: true },
  { key: 'toReserve', label: 'Para a reserva' },
  { key: 'fromReserve', label: 'Retirado da reserva' },
  { key: 'invested', label: 'Aportes em investimentos' },
  { key: 'redeemed', label: 'Resgates de investimentos' },
  { key: 'saved', label: 'Total guardado', good: 'up', strong: true },
  { key: 'closingBalance', label: 'Saldo no fim do mês', strong: true },
  { key: 'reserveEnd', label: 'Reserva no fim do mês' },
  { key: 'investEnd', label: 'Investimentos no fim do mês' },
  { key: 'netWorthEnd', label: 'Patrimônio no fim do mês', good: 'up', strong: true },
]
export function MonthCompare({ m, prev }: { m: MonthSummary; prev: MonthSummary }) {
  return (
    <section className="card fin-compare" aria-label={`Resumo de ${monthLabel(m.ym)}`}>
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <h2 className="m-0 font-display text-xl font-semibold">Resumo de {monthLabel(m.ym)}</h2>
        <span className="text-sm text-muted">comparado com {monthLabel(prev.ym)}</span>
      </div>
      <div className="fin-table-wrap">
        <table className="fin-table">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Linha</span>
              </th>
              <th scope="col">{monthShort(m.ym, true)}</th>
              <th scope="col">{monthShort(prev.ym, true)}</th>
              <th scope="col">Diferença</th>
            </tr>
          </thead>
          <tbody>
            {LINES.map((l) => {
              const a = m[l.key] as number
              const b = prev[l.key] as number
              const d = delta(a, b)
              const good = d.diff === 0 || !l.good ? null : (d.diff > 0) === (l.good === 'up')
              return (
                <tr key={l.key} className={cn(l.strong && 'is-strong')}>
                  <th scope="row">{l.label}</th>
                  <td>{fmtBRL(a)}</td>
                  <td>{fmtBRL(b)}</td>
                  <td className={cn(good === true && 'is-good', good === false && 'is-bad')}>
                    {d.diff === 0 ? '—' : `${d.diff > 0 ? '+' : ''}${fmtBRL(d.diff)}${d.pct != null ? ` (${d.pct > 0 ? '+' : ''}${Math.round(d.pct)}%)` : ''}`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mb-0 mt-2 text-xs text-muted">Transferências para a reserva e aportes não são consumo: o dinheiro só muda de lugar. O patrimônio soma saldo disponível, reserva e investimentos.</p>
    </section>
  )
}

/** Os 7 gráficos do painel. */
function Charts({ ym }: { ym: YM }) {
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const today = todayISO()
  const months = lastMonths(ym, 6)
  const year = lastMonths(ym, 12)
  const s6 = useMemo(() => monthlySeries(data, settings, months, today), [data, settings, months.join(), today]) // eslint-disable-line react-hooks/exhaustive-deps
  const s12 = useMemo(() => monthlySeries(data, settings, year, today), [data, settings, year.join(), today]) // eslint-disable-line react-hooks/exhaustive-deps
  const cats = spendByCategory(data, settings, firstDay(ym), lastDay(ym))
  const consumption = cats.reduce((s, c) => s + c.amount, 0)
  const l6 = months.map((x) => monthShort(x, true))
  const l12 = year.map((x) => monthShort(x, true))
  const io = [
    { key: 'in', label: 'Entradas recebidas', color: S1, values: s6.map((x) => x.received) },
    { key: 'out', label: 'Consumo', color: S2, values: s6.map((x) => x.consumption) },
    { key: 'saved', label: 'Guardado', color: S3, values: s6.map((x) => x.saved) },
  ]
  const fv = [
    { key: 'fixas', label: 'Fixas pagas', color: S1, values: s6.map((x) => x.fixed) },
    { key: 'variaveis', label: 'Variáveis', color: S2, values: s6.map((x) => x.variable) },
  ]
  const none = (vals: number[]) => (vals.every((v) => v === 0) ? 'Sem registros nestes meses.' : null)
  return (
    <div className="fin-charts">
      <ChartBox title="Entradas × saídas" sub="Últimos 6 meses" legend={<Legend series={io} />} table={{ head: ['Mês', ...io.map((s) => s.label)], rows: months.map((x, i) => [monthLabel(x), ...io.map((s) => fmtBRL(s.values[i]!))]) }} empty={none(io.flatMap((s) => s.values))}>
        <BarsChart labels={l6} series={io} />
      </ChartBox>
      <EvolutionChart title="Evolução dos gastos" sub="Consumo de cada mês (12 meses)" labels={l12} series={[{ key: 'c', label: 'Consumo', color: S2, values: s12.map((x) => x.consumption) }]} />
      <ChartBox title="Gastos por categoria" sub={monthLabel(ym)} table={{ head: ['Categoria', 'Valor'], rows: cats.map((c) => [`${c.cat.name} (${c.kind === 'fixa' ? 'fixa' : 'variável'})`, fmtBRL(c.amount)]) }} empty={cats.length ? null : 'Nenhum gasto neste mês.'}>
        <DonutList total={consumption} items={cats.slice(0, 8).map((c) => ({ key: c.id, label: c.cat.name, color: c.cat.color, value: c.amount, sub: c.kind === 'fixa' ? 'fixa' : 'variável' }))} />
      </ChartBox>
      <ChartBox title="Fixas × variáveis" sub="Últimos 6 meses" legend={<Legend series={fv} />} table={{ head: ['Mês', ...fv.map((s) => s.label)], rows: months.map((x, i) => [monthLabel(x), ...fv.map((s) => fmtBRL(s.values[i]!))]) }} empty={none(fv.flatMap((s) => s.values))}>
        <BarsChart labels={l6} series={fv} />
      </ChartBox>
      <EvolutionChart title="Evolução do saldo" sub="Saldo disponível no fim de cada mês" labels={l12} series={[{ key: 's', label: 'Saldo disponível', color: S1, values: s12.map((x) => x.available) }]} />
      <EvolutionChart title="Evolução da reserva" sub="Saldo da reserva no fim de cada mês" labels={l12} series={[{ key: 'r', label: 'Reserva', color: S3, values: s12.map((x) => x.reserve) }]} />
      <EvolutionChart
        title="Investimentos e patrimônio"
        sub="Fim de cada mês"
        labels={l12}
        series={[
          { key: 'p', label: 'Patrimônio', color: S1, values: s12.map((x) => x.netWorth) },
          { key: 'i', label: 'Investimentos', color: S2, values: s12.map((x) => x.invest), dashed: true },
        ]}
      />
    </div>
  )
}

/** Para as visualizações "Outras do app": todas as movimentações do mês, cada uma na cor da categoria. */
function movementItems(data: FinData, settings: FinSettings, ym: YM | null, open: (x: { income?: FinIncome; bill?: FinBill; expense?: FinExpense }) => void): GItem[] {
  const from = ym ? firstDay(ym) : '0000'
  const to = ym ? lastDay(ym) : '9999'
  const inM = (d: string | null | undefined) => !!d && d >= from && d <= to
  const out: GItem[] = []
  const grp = (key: string, label: string, color: string) => ({ key, label, color })
  for (const i of data.incomes)
    if (inM(i.receivedDate ?? i.expectedDate)) {
      const c = catOf(settings, 'entrada', i.category)
      out.push({ key: `i:${i.id}`, title: i.description, color: c.color, status: { label: i.status === 'recebido' ? 'Recebido' : 'Previsto' }, facts: [{ label: 'Valor', value: `+${fmtBRL(i.amount)}` }, { label: 'Data', value: brDate(i.receivedDate ?? i.expectedDate) }, { label: 'Categoria', value: c.name }], group: grp('entradas', 'Entradas', 'var(--fin-s1)'), onOpen: () => open({ income: i }), onEdit: () => open({ income: i }) })
    }
  for (const b of data.bills)
    if (!b.cardId && inM(b.dueDate)) {
      const c = catOf(settings, 'fixa', b.category)
      out.push({ key: `b:${b.id}`, title: b.name, color: c.color, status: { label: b.status === 'paga' ? 'Paga' : 'Pendente' }, facts: [{ label: 'Valor', value: `−${fmtBRL(b.amount)}` }, { label: 'Vencimento', value: brDate(b.dueDate) }, { label: 'Categoria', value: c.name }], group: grp('fixas', 'Despesas fixas', 'var(--fin-s2)'), onOpen: () => open({ bill: b }), onEdit: () => open({ bill: b }) })
    }
  for (const e of data.expenses)
    if (inM(e.date)) {
      const c = catOf(settings, 'variavel', e.category)
      out.push({ key: `e:${e.id}`, title: e.description, color: c.color, facts: [{ label: 'Valor', value: `−${fmtBRL(e.amount)}` }, { label: 'Data', value: brDate(e.date) }, { label: 'Categoria', value: c.name }], group: grp('variaveis', 'Despesas variáveis', 'var(--fin-s3)'), onOpen: () => open({ expense: e }), onEdit: () => open({ expense: e }) })
    }
  return out
}

