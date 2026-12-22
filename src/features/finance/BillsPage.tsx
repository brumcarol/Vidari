import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useUpdate } from '@/data/hooks'
import { Button, Checkbox } from '@/design-system/components'
import type { FinBill, FinRecurrence } from '@/domain/entities'
import { BILL_STATUS_LABEL, billStatus, catById, catsOf, firstDay, fmtBRL, lastDay, monthLabel, sum, topCatId, ymOf, type YM } from '@/domain/finance'
import { addDaysISO, todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { ChartBox, DonutList } from './charts'
import { BillDialog, SeriesDialog } from './dialogs'
import { BillsPanel, useIntroduceView } from './MonthPanels'
import { SeriesList } from './IncomesPage'
import { brDate, dayTitle, FinMonthGrid, FinRow, MonthlyHistory, monthsFrom, RepeatTag } from './shared'
import { CategoriesButton, CatTag, catMatches, catOf, FIN_STATUS_LABEL, FinBadge, FinEmpty, FinFilters, initialFilters, Money, MonthNav, type FilterState } from './ui'
import { GroupByMenu, GroupedBodies, monthGroup, useTableGroups } from '@/features/common/TableGroups'
import { useOpenItem } from '../item/useOpenItem'
import { useFinData, useFinSettings, useFinSync } from './useFinance'

const IDS = ['panel', 'list', 'table', 'month', 'history'] as const
type BView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { panel: 'o que já paguei e o que falta, com “Paguei”', list: 'os vencimentos do mês, para marcar como pagos', month: 'cada conta no dia do vencimento', history: 'mês a mês, pagas e pendentes' }, { panel: 'Painel do mês', list: 'Do mês', month: 'Calendário', history: 'Histórico' }, { things: true })
const DEFAULTS: BView[] = ['panel', 'list', 'table', 'month', 'history']
const STATUSES = (['pendente', 'paga', 'atrasada'] as const).map((s) => ({ value: s, label: BILL_STATUS_LABEL[s] }))

/**
 * Finanças › Despesas fixas: as contas que se repetem. Cada vencimento é um registro próprio (criado sozinho até o fim do mês que vem),
 * pendente até ser marcado como pago, com a data real do pagamento. Mudanças na série nunca mexem no que já foi pago.
 */
export function BillsPage() {
  useFinSync()
  const page = pageByKey('financas-fixas')!
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const openItem = useOpenItem()
  const update = useUpdate('fin_bills')
  const today = todayISO()
  const [ym, setYm] = useState<YM>(ymOf(today))
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<FinBill | 'nova' | null>(null)
  const [series, setSeries] = useState<FinRecurrence | null>(null)
  const views = usePageViews('financas-fixas', 'fin_bills', OPTIONS, DEFAULTS)
  useIntroduceView(views, 'panel', 'financas-fixas')
  const [picked, setPicked] = useState<BView | null>(null)
  const view: BView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')

  const cats = catsOf(settings, 'fixa')
  const recs = data.recurrences.filter((r) => r.kind === 'fixa')
  const recOf = (b: FinBill) => (b.recurrenceId ? recs.find((r) => r.id === b.recurrenceId) : undefined)
  const q = search.trim().toLowerCase()
  const match = (b: FinBill) => catMatches(cats, filters.cat, b.category) && (!filters.method || b.paymentMethod === filters.method) && (!filters.status || billStatus(b, today) === filters.status) && (!q || `${b.name} ${b.notes ?? ''}`.toLowerCase().includes(q))
  // a lista do mês usa o mês escolhido; a tabela e as outras, o período dos filtros
  const ofMonth = useMemo(() => data.bills.filter((b) => b.dueDate >= firstDay(ym) && b.dueDate <= lastDay(ym)), [data.bills, ym])
  const monthShown = ofMonth.filter(match).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name))
  const periodShown = data.bills.filter((b) => b.dueDate >= filters.period.from && b.dueDate <= filters.period.to && match(b)).sort((a, b) => b.dueDate.localeCompare(a.dueDate))
  const tg = useTableGroups('financas-fixas', periodShown, [
    { key: 'mes', label: 'Mês', get: (b) => monthGroup(b.dueDate) },
    { key: 'categoria', label: 'Categoria', get: (b) => catOf(settings, 'fixa', b.category).name },
    { key: 'forma', label: 'Forma', get: (b) => b.paymentMethod },
    { key: 'status', label: 'Status', get: (b) => FIN_STATUS_LABEL[billStatus(b, today)] ?? billStatus(b, today) },
  ])
  const total = sum(ofMonth.map((b) => b.amount))
  const paid = ofMonth.filter((b) => b.status === 'paga')
  const pending = ofMonth.filter((b) => b.status !== 'paga')
  const late = ofMonth.filter((b) => billStatus(b, today) === 'atrasada')
  const allLate = data.bills.filter((b) => billStatus(b, today) === 'atrasada' && b.dueDate < firstDay(ym))
  const next = data.bills.filter((b) => b.status !== 'paga' && b.dueDate >= today && b.dueDate <= addDaysISO(today, 30)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6)
  const setPaid = (b: FinBill, on: boolean) => update.mutate({ id: b.id, patch: on ? { status: 'paga', paidDate: today } : { status: 'pendente', paidDate: null } })

  const row = (b: FinBill) => {
    const c = catOf(settings, 'fixa', b.category)
    const st = billStatus(b, today)
    return (
      <FinRow
        key={b.id}
        color={c.color}
        muted={st === 'paga'}
        side={<Checkbox checked={st === 'paga'} onChange={(v) => setPaid(b, v)} label={`${b.name}: paga`} />}
        onOpen={() => openItem('conta', b.id)}
        title={b.name}
        meta={
          <>
            <span>{st === 'paga' ? `paga em ${brDate(b.paidDate)}` : `vence ${brDate(b.dueDate, true)}`}</span>
            <CatTag cat={c} />
            {b.paymentMethod && <span>{b.paymentMethod}</span>}
            <RepeatTag rec={recOf(b)} />
            <FinBadge status={st} />
          </>
        }
        value={<Money value={b.amount} />}
      />
    )
  }
  const history = useMemo(() => {
    const months = monthsFrom(data.bills.map((b) => b.dueDate).sort()[0], today)
    return months.map((m) => {
      const due = data.bills.filter((b) => ymOf(b.dueDate) === m)
      return { ym: m, values: [sum(due.filter((b) => b.status === 'paga').map((b) => b.amount)), sum(due.filter((b) => b.status !== 'paga').map((b) => b.amount))] }
    })
  }, [data.bills, today])
  const byCat = useMemo(() => {
    const map = new Map<string, number>()
    for (const b of ofMonth) map.set(topCatId(cats, b.category), sum([map.get(topCatId(cats, b.category)) ?? 0, b.amount]))
    return [...map.entries()].map(([id, amount]) => ({ cat: catById(cats, id), amount })).sort((a, b) => b.amount - a.amount)
  }, [ofMonth, cats])

  return (
    <>
      <PageHeader page={page} />
      <div className="fin-page mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das Despesas fixas" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Despesas fixas" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <CategoriesButton kind="fixa" />
            <Button size="sm" onClick={() => setEditing('nova')}>
              <Plus aria-hidden /> Nova conta
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !data.bills.length && !recs.length ? (
          <FinEmpty title="Nenhuma despesa fixa ainda" actions={<Button onClick={() => setEditing('nova')}>Cadastrar a primeira conta</Button>}>
            Aluguel, luz, internet, assinaturas… Cadastre uma vez com o vencimento e a frequência: os próximos vencimentos aparecem sozinhos, cada um pendente até você marcar como pago.
          </FinEmpty>
        ) : view === 'panel' ? (
          <BillsPanel data={data} settings={settings} ym={ym} onYm={setYm} today={today} onOpen={(x) => openItem('conta', x.id)} setPaid={setPaid} />
        ) : view === 'month' ? (
          <FinMonthGrid
            ym={ym}
            onYm={setYm}
            empty="Nenhum vencimento neste mês."
            entries={data.bills.map((b) => {
              const st = billStatus(b, today)
              return { key: b.id, date: b.dueDate, amount: b.amount, label: `${b.name} · ${BILL_STATUS_LABEL[st]}`, color: catOf(settings, 'fixa', b.category).color, tone: st === 'atrasada' ? 'late' : st === 'pendente' ? 'wait' : 'ok', onOpen: () => openItem('conta', b.id) }
            })}
          />
        ) : view === 'history' ? (
          <MonthlyHistory title="Despesas fixas por mês" rows={history} columns={['Pagas', 'Em aberto']} />
        ) : view === 'list' ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <MonthNav ym={ym} onChange={setYm} />
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <FinFilters value={filters} onChange={setFilters} kind="fixa" settings={settings} statuses={STATUSES} periods={[]} />
                <SearchBox label="Buscar nas contas" value={search} onChange={setSearch} />
              </div>
            </div>
            <StatStrip
              label={`Despesas fixas de ${monthLabel(ym)}`}
              items={[
                { key: 'tot', label: 'Total do mês', value: fmtBRL(total), sub: `${ofMonth.length} ${ofMonth.length === 1 ? 'vencimento' : 'vencimentos'}`, icon: 'receipt', color: 'var(--v-pillar-financas)' },
                { key: 'paid', label: 'Pagas', value: fmtBRL(sum(paid.map((b) => b.amount))), sub: `${paid.length} de ${ofMonth.length}`, pct: ofMonth.length ? (paid.length / ofMonth.length) * 100 : null, icon: 'circle-check' },
                { key: 'pend', label: 'Pendentes', value: fmtBRL(sum(pending.map((b) => b.amount))), sub: `${pending.length} ${pending.length === 1 ? 'conta' : 'contas'}`, icon: 'clock' },
                { key: 'late', label: 'Atrasadas', value: fmtBRL(sum(late.map((b) => b.amount))), sub: late.length ? `${late.length} vencida${late.length === 1 ? '' : 's'} sem pagar` : 'nenhuma', tone: late.length ? 'late' : undefined, icon: 'triangle-alert' },
              ]}
            />
            {allLate.length > 0 && (
              <div className="fin-warn" role="note">
                <div>
                  <p className="m-0 font-semibold">
                    {allLate.length} {allLate.length === 1 ? 'conta de meses anteriores ainda está' : 'contas de meses anteriores ainda estão'} sem pagar
                  </p>
                  <ul className="fin-rows mt-2">{allLate.map(row)}</ul>
                </div>
              </div>
            )}
            <div className="fin-cols">
              <div className="flex flex-col gap-3">{monthShown.length ? <ul className="fin-rows card">{monthShown.map(row)}</ul> : <FinEmpty title="Nada neste mês">Nenhum vencimento com estes filtros em {monthLabel(ym)}.</FinEmpty>}</div>
              <aside className="flex flex-col gap-4">
                <section className="card" aria-label="Próximos vencimentos">
                  <h2 className="m-0 mb-2 font-display text-lg font-semibold">Próximos vencimentos</h2>
                  {next.length ? (
                    <ul className="fin-rows">
                      {next.map((b) => (
                        <FinRow key={b.id} color={catOf(settings, 'fixa', b.category).color} onOpen={() => openItem('conta', b.id)} title={b.name} meta={<span>{dayTitle(b.dueDate)}</span>} value={<Money value={b.amount} />} />
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 text-sm text-muted">Nada vence nos próximos 30 dias.</p>
                  )}
                </section>
                {byCat.length > 0 && (
                  <ChartBox title="Por categoria" sub={monthLabel(ym)} table={{ head: ['Categoria', 'Valor'], rows: byCat.map((c) => [c.cat.name, fmtBRL(c.amount)]) }}>
                    <DonutList total={total} items={byCat.map((c) => ({ key: c.cat.id || 'sem', label: c.cat.name, color: c.cat.color, value: c.amount }))} />
                  </ChartBox>
                )}
                <SeriesList recs={recs} onOpen={setSeries} title="Contas cadastradas" />
              </aside>
            </div>
          </>
        ) : (
          <>
            <div className="filter-bar">
              <FinFilters value={filters} onChange={setFilters} kind="fixa" settings={settings} statuses={STATUSES} />
              <span className="text-sm text-muted">{filters.period.key === 'tudo' ? 'Todo o período' : `${brDate(filters.period.from)} a ${brDate(filters.period.to)}`}</span>
              <SearchBox className="ml-auto" label="Buscar nas contas" value={search} onChange={setSearch} />
            </div>
            {!periodShown.length ? (
              <FinEmpty title="Nada com estes filtros">Mude o período ou limpe os filtros.</FinEmpty>
            ) : view === 'table' ? (
              <div className="fin-table-wrap card">
                <div className="tg-bar">
                  <GroupByMenu g={tg} />
                </div>
                <table className="fin-table">
                  <thead>
                    <tr>
                      {['Conta', 'Categoria', 'Vencimento', 'Pagamento', 'Forma', 'Status', 'Valor'].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <GroupedBodies
                    g={tg}
                    span={7}
                    render={(b) => (
                      <tr key={b.id}>
                        <th scope="row">
                          <button type="button" className="fin-link" onClick={() => openItem('conta', b.id)}>
                            {b.name}
                          </button>
                        </th>
                        <td>{(() => { const c = catOf(settings, 'fixa', b.category); return <span className="cap-n" style={{ '--c': c.color } as React.CSSProperties}>{c.name}</span> })()}</td>
                        <td>{brDate(b.dueDate)}</td>
                        <td>{brDate(b.paidDate)}</td>
                        <td>{b.paymentMethod ?? '—'}</td>
                        <td>
                          <FinBadge status={billStatus(b, today)} />
                        </td>
                        <td>{fmtBRL(b.amount)}</td>
                      </tr>
                    )}
                  />
                  <tbody>
                    <tr className="is-total">
                      <th scope="row">Total</th>
                      <td colSpan={5} />
                      <td>{fmtBRL(sum(periodShown.map((b) => b.amount)))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <ForeignView
                key={view}
                id={view}
                data={NO_DATES}
                today={today}
                options={views.optionsOf(view)}
                setOptions={(p) => views.setOptions(view, p)}
                items={periodShown.map((b) => {
                  const c = catOf(settings, 'fixa', b.category)
                  const st = billStatus(b, today)
                  return { key: b.id, title: b.name, color: c.color, status: { label: BILL_STATUS_LABEL[st] }, done: st === 'paga', onToggle: (v: boolean) => setPaid(b, v), group: { key: c.id || 'sem', label: c.name, color: c.color }, facts: [{ label: 'Valor', value: fmtBRL(b.amount) }, { label: 'Vencimento', value: brDate(b.dueDate) }, { label: 'Categoria', value: c.name }, { label: 'Forma', value: b.paymentMethod ?? '—' }], note: b.notes, onOpen: () => openItem('conta', b.id), onEdit: () => setEditing(b) }
                })}
              />
            )}
          </>
        )}
      </div>
      <BillDialog open={editing !== null} bill={editing === 'nova' ? null : editing} onClose={() => setEditing(null)} />
      <SeriesDialog open={!!series} rec={series} onClose={() => setSeries(null)} />
    </>
  )
}
