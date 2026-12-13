import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowDownLeft, PiggyBank, Receipt, Settings2, ShoppingBag, TrendingUp } from 'lucide-react'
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
  investTotalsAt,
  lastDay,
  lastMonths,
  monthLabel,
  monthShort,
  monthSummary,
  monthlySeries,
  monthsWithData,
  reservesTotalAt,
  spendByCategory,
  type MonthSummary,
  type YM,
  ymOf,
} from '@/domain/finance'
import { PageHeader } from '../common/PageHeader'
import { StatStrip, type StatItem } from '../common/StatStrip'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import type { GItem } from '../catalog/ItemViews'
import type { FinBill, FinExpense, FinIncome } from '@/domain/entities'
import type { FinData, FinSettings } from '@/domain/finance'
import { BarsChart, ChartBox, DonutList, Legend } from './charts'
import { BillDialog, ExpenseDialog, IncomeDialog } from './dialogs'
import { FinEmpty, FinSettingsDialog, MonthNav, catOf } from './ui'
import { brDate, EvolutionChart, Fold, S1, S2, S3 } from './shared'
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
  const today = todayISO()
  const [ym, setYm] = useState<YM>(ymOf(today))
  const [setup, setSetup] = useState(false)
  const [adding, setAdding] = useState<'entrada' | 'fixa' | 'gasto' | null>(null)
  const [edit, setEdit] = useState<{ income?: FinIncome; bill?: FinBill; expense?: FinExpense } | null>(null)
  const views = usePageViews('financas', 'financas', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<OView | null>(null)
  const view: OView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'dashboard')

  const flows = useMemo(() => availableFlows(data), [data])
  const m = useMemo(() => monthSummary(data, settings, ym, today, flows), [data, settings, ym, today, flows])
  const prev = useMemo(() => monthSummary(data, settings, addMonthsYM(ym, -1), today, flows), [data, settings, ym, today, flows])
  const isNow = ym === ymOf(today)
  const at = isNow ? today : lastDay(ym) < today ? lastDay(ym) : today
  const available = availableAt(data, settings, at, flows)
  const reserve = reservesTotalAt(data, at)
  const inv = investTotalsAt(data, at)
  const empty = !data.incomes.length && !data.bills.length && !data.expenses.length && !data.investments.length && !data.reserves.length && settings.startBalance == null

  const stats: StatItem[] = [
    { key: 'saldo', label: 'Saldo disponível', value: fmtBRL(available), sub: isNow ? 'hoje' : `em ${brDate(at)}`, icon: 'wallet', color: 'var(--v-pillar-financas)', tone: available < 0 ? 'late' : undefined },
    { key: 'entradas', label: 'Entradas recebidas', value: fmtBRL(m.received), sub: m.expected ? `${fmtBRL(m.expected)} previstas${m.late ? ` · ${fmtBRL(m.late)} atrasadas` : ''}` : 'nada previsto em aberto', icon: 'trending-up', to: '/pilares/financas/entradas' },
    { key: 'fixas', label: 'Fixas pagas', value: fmtBRL(m.fixedDuePaid), sub: m.fixedDuePending ? `${fmtBRL(m.fixedDuePending)} pendentes${m.fixedDueLate ? ` · ${fmtBRL(m.fixedDueLate)} atrasadas` : ''}` : m.fixedDue ? 'tudo pago' : 'nenhuma no mês', icon: 'receipt', tone: m.fixedDueLate ? 'late' : undefined, to: '/pilares/financas/despesas-fixas' },
    { key: 'variaveis', label: 'Despesas variáveis', value: fmtBRL(m.variable), sub: deltaText(m.variable, prev.variable), icon: 'shopping-bag', to: '/pilares/financas/despesas-variaveis' },
    { key: 'consumo', label: 'Total de consumo', value: fmtBRL(m.consumption), sub: 'fixas pagas + variáveis', icon: 'chart-pie' },
    { key: 'guardado', label: 'Guardado no mês', value: fmtBRL(m.saved), sub: 'reserva + investimentos', icon: 'piggy-bank' },
    { key: 'reserva', label: 'Saldo da reserva', value: fmtBRL(reserve), icon: 'shield', to: '/pilares/financas/investimentos-e-reservas', search: { aba: 'reserva' } },
    { key: 'investido', label: 'Total investido', value: fmtBRL(inv.invested), sub: `valor atual ${fmtBRL(inv.current)}`, icon: 'trending-up', to: '/pilares/financas/investimentos-e-reservas' },
  ]

  const shortcuts = (
    <div className="fin-shortcuts" role="group" aria-label="Registrar">
      <button type="button" className="fin-shortcut" onClick={() => setAdding('entrada')}>
        <ArrowDownLeft aria-hidden /> Entrada
      </button>
      <button type="button" className="fin-shortcut" onClick={() => setAdding('gasto')}>
        <ShoppingBag aria-hidden /> Gasto
      </button>
      <button type="button" className="fin-shortcut" onClick={() => setAdding('fixa')}>
        <Receipt aria-hidden /> Conta fixa
      </button>
      <Link to="/pilares/financas/investimentos-e-reservas" search={{ aba: 'reserva' } as never} className="fin-shortcut">
        <PiggyBank aria-hidden /> Reserva
      </Link>
      <Link to="/pilares/financas/investimentos-e-reservas" className="fin-shortcut">
        <TrendingUp aria-hidden /> Investimento
      </Link>
    </div>
  )

  return (
    <>
      <PageHeader page={page} />
      <div className="fin-page mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das Finanças" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Finanças" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" variant="secondary" onClick={() => setSetup(true)}>
              <Settings2 aria-hidden /> Ajustes
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : view === 'dashboard' ? (
          empty ? (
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
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <MonthNav ym={ym} onChange={setYm} />
                {shortcuts}
              </div>
              <StatStrip label={`Finanças de ${monthLabel(ym)}`} items={stats} />
              {m.warnings.length > 0 && <Warnings list={m.warnings} />}
              <MonthCompare m={m} prev={prev} />
              <Charts ym={ym} />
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

function deltaText(now: number, before: number) {
  const d = delta(now, before)
  if (!before && !now) return 'sem gastos'
  if (d.pct == null) return 'mês passado sem registro'
  if (Math.abs(d.pct) < 0.5) return 'igual ao mês passado'
  return `${d.pct > 0 ? '+' : ''}${Math.round(d.pct)}% vs. mês passado`
}

function Warnings({ list }: { list: string[] }) {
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

/** Fechamentos: cada ano, cada mês, com tudo o que entrou, saiu e foi guardado. */
function History({ onPick }: { onPick: (ym: YM) => void }) {
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const today = todayISO()
  const months = useMemo(() => monthsWithData(data, settings, today), [data, settings, today])
  const flows = useMemo(() => availableFlows(data), [data])
  const all = useMemo(() => months.map((x) => monthSummary(data, settings, x, today, flows)), [months, data, settings, today, flows])
  if (!all.length)
    return (
      <FinEmpty title="Nenhum mês para fechar ainda">
        Os fechamentos aparecem sozinhos, mês a mês, a partir do primeiro registro. Nada é estimado: quando falta informação, o mês avisa.
      </FinEmpty>
    )
  const years = [...new Set(all.map((x) => x.ym.slice(0, 4)))].reverse()
  const cols: { key: keyof MonthSummary; label: string }[] = [
    { key: 'openingBalance', label: 'Saldo inicial' },
    { key: 'received', label: 'Entradas' },
    { key: 'fixedPaid', label: 'Fixas pagas' },
    { key: 'variable', label: 'Variáveis' },
    { key: 'consumption', label: 'Consumo' },
    { key: 'toReserve', label: 'Para a reserva' },
    { key: 'invested', label: 'Aportes' },
    { key: 'fromReserve', label: 'Retiradas' },
    { key: 'redeemed', label: 'Resgates' },
    { key: 'saved', label: 'Guardado' },
    { key: 'closingBalance', label: 'Saldo final' },
    { key: 'netWorthEnd', label: 'Patrimônio' },
  ]
  const totalKeys = new Set(['received', 'fixedPaid', 'variable', 'consumption', 'toReserve', 'invested', 'fromReserve', 'redeemed', 'saved'])
  return (
    <div className="flex flex-col gap-4">
      {years.map((y, i) => {
        const list = all.filter((x) => x.ym.startsWith(y))
        const first = list[0]!
        const last = list[list.length - 1]!
        return (
          <Fold key={y} defaultOpen={i === 0} head={<span className="fin-fold-title">{y}</span>}>
            <div className="fin-table-wrap">
              <table className="fin-table fin-table-wide">
                <thead>
                  <tr>
                    <th scope="col">Mês</th>
                    {cols.map((c) => (
                      <th key={c.key} scope="col">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...list].reverse().map((x) => (
                    <tr key={x.ym}>
                      <th scope="row">
                        <button type="button" className="fin-link" onClick={() => onPick(x.ym)}>
                          {monthLabel(x.ym)}
                        </button>
                        {x.warnings.length > 0 && (
                          <span className="fin-flag" title={x.warnings.join(' ')}>
                            <AlertTriangle aria-hidden />
                            <span className="sr-only">Informação incompleta: {x.warnings.join(' ')}</span>
                          </span>
                        )}
                      </th>
                      {cols.map((c) => (
                        <td key={c.key}>{fmtBRL(x[c.key] as number)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr className="is-total">
                    <th scope="row">Ano de {y}</th>
                    {cols.map((c) => (
                      <td key={c.key}>{fmtBRL(totalKeys.has(c.key) ? list.reduce((s, x) => Math.round((s + (x[c.key] as number)) * 100) / 100, 0) : c.key === 'openingBalance' ? first.openingBalance : (last[c.key] as number))}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <YearCompare y={y} all={all} />
          </Fold>
        )
      })}
      <p className="m-0 text-xs text-muted">
        <AlertTriangle aria-hidden className="inline size-3.5 align-[-2px]" /> marca os meses com informação incompleta (contas vencidas sem marcar, entradas atrasadas, saldo inicial que falta). Toque no mês para ver o resumo completo.
      </p>
    </div>
  )
}
function YearCompare({ y, all }: { y: string; all: MonthSummary[] }) {
  const prev = String(Number(y) - 1)
  const a = all.filter((x) => x.ym.startsWith(y))
  const b = all.filter((x) => x.ym.startsWith(prev))
  if (!b.length) return null
  const tot = (l: MonthSummary[], k: keyof MonthSummary) => l.reduce((s, x) => Math.round((s + (x[k] as number)) * 100) / 100, 0)
  const series = [
    { key: y, label: y, color: S1, values: [tot(a, 'received'), tot(a, 'consumption'), tot(a, 'saved')] },
    { key: prev, label: prev, color: S2, values: [tot(b, 'received'), tot(b, 'consumption'), tot(b, 'saved')] },
  ]
  const labels = ['Entradas', 'Consumo', 'Guardado']
  return (
    <div className="mt-3">
      <ChartBox title={`${y} × ${prev}`} sub={`Totais dos meses registrados (${a.length} e ${b.length})`} legend={<Legend series={series} />} table={{ head: ['', y, prev], rows: labels.map((l, i) => [l, fmtBRL(series[0]!.values[i]!), fmtBRL(series[1]!.values[i]!)]) }}>
        <BarsChart labels={labels} series={series} />
      </ChartBox>
    </div>
  )
}

/** Para as visualizações "Outras do app": todas as movimentações do mês, cada uma na cor da categoria. */
function movementItems(data: FinData, settings: FinSettings, ym: YM, open: (x: { income?: FinIncome; bill?: FinBill; expense?: FinExpense }) => void): GItem[] {
  const from = firstDay(ym)
  const to = lastDay(ym)
  const inM = (d: string | null | undefined) => !!d && d >= from && d <= to
  const out: GItem[] = []
  const grp = (key: string, label: string, color: string) => ({ key, label, color })
  for (const i of data.incomes)
    if (inM(i.receivedDate ?? i.expectedDate)) {
      const c = catOf(settings, 'entrada', i.category)
      out.push({ key: `i:${i.id}`, title: i.description, color: c.color, status: { label: i.status === 'recebido' ? 'Recebido' : 'Previsto' }, facts: [{ label: 'Valor', value: `+${fmtBRL(i.amount)}` }, { label: 'Data', value: brDate(i.receivedDate ?? i.expectedDate) }, { label: 'Categoria', value: c.name }], group: grp('entradas', 'Entradas', 'var(--fin-s1)'), onOpen: () => open({ income: i }), onEdit: () => open({ income: i }) })
    }
  for (const b of data.bills)
    if (inM(b.dueDate)) {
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

