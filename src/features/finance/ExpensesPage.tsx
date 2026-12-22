import { useMemo, useState } from 'react'
import { Paperclip, Plus, Settings2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, PillGroup } from '@/design-system/components'
import type { FinExpense } from '@/domain/entities'
import { catById, catsOf, fmtBRL, lastMonths, monthLabel, monthLimits, monthShort, sum, topCatId, ymOf, type YM } from '@/domain/finance'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { ChartBox, DonutList, Meter } from './charts'
import { ExpenseDialog } from './dialogs'
import { ExpensesPanel, useIntroduceView } from './MonthPanels'
import { brDate, dayTitle, EvolutionChart, FinMonthGrid, FinRow, Fold, MonthlyHistory, monthsFrom, S2 } from './shared'
import { CategoriesButton, CatTag, catMatches, catOf, FinEmpty, FinFilters, FinSettingsDialog, initialFilters, Money, periodOf, type FilterState, type PeriodKey } from './ui'
import { useOpenItem } from '../item/useOpenItem'
import { useFinData, useFinSettings, useFinSync } from './useFinance'
import { GroupByMenu, GroupedBodies, monthGroup, useTableGroups } from '@/features/common/TableGroups'

const IDS = ['panel', 'list', 'table', 'month', 'history'] as const
type EView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { panel: 'o mês num olhar: quanto ainda posso gastar e por categoria', list: 'agrupado por dia, abrindo cada dia', month: 'o total de cada dia no mês', history: 'mês a mês, comparando' }, { panel: 'Painel do mês', list: 'Por dia', month: 'Calendário', history: 'Histórico' }, { things: true })
const DEFAULTS: EView[] = ['panel', 'list', 'table', 'month', 'history']
const QUICK: PeriodKey[] = ['hoje', 'semana', 'mes']

/** Finanças › Despesas variáveis: o dia a dia (vários gastos por dia), com limites que avisam sem bloquear. */
export function ExpensesPage() {
  useFinSync()
  const page = pageByKey('financas-variaveis')!
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const openItem = useOpenItem()
  const today = todayISO()
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<FinExpense | 'novo' | null>(null)
  const [newDate, setNewDate] = useState<string | undefined>()
  const [setup, setSetup] = useState(false)
  const [ym, setYm] = useState<YM>(ymOf(today))
  const views = usePageViews('financas-variaveis', 'fin_expenses', OPTIONS, DEFAULTS)
  useIntroduceView(views, 'panel', 'financas-variaveis')
  const [picked, setPicked] = useState<EView | null>(null)
  const view: EView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')

  const cats = catsOf(settings, 'variavel')
  const q = search.trim().toLowerCase()
  const shown = useMemo(
    () =>
      data.expenses
        .filter((e) => e.date >= filters.period.from && e.date <= filters.period.to && catMatches(cats, filters.cat, e.category) && (!filters.method || e.paymentMethod === filters.method) && (!q || `${e.description} ${e.notes ?? ''}`.toLowerCase().includes(q)))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [data.expenses, filters, cats, q],
  )
  const total = sum(shown.map((e) => e.amount))
  const tg = useTableGroups('financas-variaveis', shown, [
    { key: 'mes', label: 'Mês', get: (e) => monthGroup(e.date) },
    { key: 'categoria', label: 'Categoria', get: (e) => catOf(settings, 'variavel', e.category).name },
    { key: 'forma', label: 'Forma', get: (e) => e.paymentMethod },
  ])
  const days = useMemo(() => {
    const map = new Map<string, FinExpense[]>()
    for (const e of shown) map.set(e.date, [...(map.get(e.date) ?? []), e])
    return [...map.entries()]
  }, [shown])
  const biggest = [...shown].sort((a, b) => b.amount - a.amount).slice(0, 5)
  const byCat = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of shown) map.set(topCatId(cats, e.category), sum([map.get(topCatId(cats, e.category)) ?? 0, e.amount]))
    return [...map.entries()].map(([id, amount]) => ({ cat: catById(cats, id), amount })).sort((a, b) => b.amount - a.amount)
  }, [shown, cats])
  const limits = monthLimits(data, settings, ymOf(today))
  const dayCount = days.length
  const add = (date?: string) => (setNewDate(date), setEditing('novo'))

  const row = (e: FinExpense) => {
    const c = catOf(settings, 'variavel', e.category)
    return (
      <FinRow
        key={e.id}
        color={c.color}
        onOpen={() => openItem('gasto', e.id)}
        title={e.description}
        meta={
          <>
            <CatTag cat={c} />
            {e.paymentMethod && <span>{e.paymentMethod}</span>}
            {e.receipt && (
              <span className="fin-repeat">
                <Paperclip aria-hidden /> comprovante
              </span>
            )}
          </>
        }
        value={<Money value={e.amount} />}
      />
    )
  }
  const history = useMemo(() => monthsFrom(data.expenses.map((e) => e.date).sort()[0], today).map((m) => ({ ym: m, values: [sum(data.expenses.filter((e) => ymOf(e.date) === m).map((e) => e.amount))] })), [data.expenses, today])
  const year = lastMonths(ymOf(today), 12)

  return (
    <>
      <PageHeader page={page} />
      <div className="fin-page mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das Despesas variáveis" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Despesas variáveis" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <CategoriesButton kind="variavel" />
            <Button size="sm" onClick={() => add()}>
              <Plus aria-hidden /> Novo gasto
            </Button>
          </div>
        </div>
        {view !== 'month' && view !== 'history' && view !== 'panel' && data.expenses.length > 0 && (
          <div className="filter-bar">
            <PillGroup active={QUICK.includes(filters.period.key) ? filters.period.key : ''} className="flex flex-wrap gap-1.5" role="group" aria-label="Período rápido">
              {QUICK.map((k) => (
                <button key={k} type="button" className="chip chip-sm" aria-pressed={filters.period.key === k} onClick={() => setFilters({ ...filters, period: periodOf(k) })}>
                  {k === 'hoje' ? 'Hoje' : k === 'semana' ? 'Semana' : 'Mês'}
                </button>
              ))}
            </PillGroup>
            <FinFilters value={filters} onChange={setFilters} kind="variavel" settings={settings} />
            <SearchBox className="ml-auto" label="Buscar nos gastos" value={search} onChange={setSearch} />
          </div>
        )}

        {loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !data.expenses.length && view !== 'panel' ? (
          <FinEmpty title="Nenhum gasto registrado" actions={<Button onClick={() => add()}>Registrar um gasto</Button>}>
            Mercado, transporte, delivery, farmácia… Anote cada gasto do dia, quantos quiser, com a foto do comprovante se quiser. Os limites do mês avisam quando estiver perto, sem bloquear nada.
          </FinEmpty>
        ) : view === 'panel' ? (
          <ExpensesPanel data={data} settings={settings} ym={ym} onYm={setYm} today={today} onOpen={(x) => openItem('gasto', x.id)} onAddDay={add} />
        ) : view === 'month' ? (
          <FinMonthGrid ym={ym} onYm={setYm} empty="Nenhum gasto neste mês." entries={data.expenses.map((e) => ({ key: e.id, date: e.date, amount: e.amount, label: e.description, color: catOf(settings, 'variavel', e.category).color, onOpen: () => openItem('gasto', e.id) }))} />
        ) : view === 'history' ? (
          <div className="flex flex-col gap-4">
            <EvolutionChart title="Evolução dos gastos variáveis" sub="Total de cada mês" labels={year.map((m) => monthShort(m, true))} series={[{ key: 'v', label: 'Variáveis', color: S2, values: year.map((m) => history.find((h) => h.ym === m)?.values[0] ?? 0) }]} />
            <MonthlyHistory title="Gastos variáveis por mês" rows={history} columns={['Gasto']} color={S2} />
          </div>
        ) : (
          <>
            <StatStrip
              label="Totais dos gastos filtrados"
              items={[
                { key: 'tot', label: 'Gasto no período', value: fmtBRL(total), sub: `${shown.length} ${shown.length === 1 ? 'gasto' : 'gastos'}`, icon: 'shopping-bag', color: 'var(--v-pillar-financas)' },
                { key: 'dia', label: 'Média por dia com gasto', value: fmtBRL(dayCount ? total / dayCount : 0), sub: `${dayCount} ${dayCount === 1 ? 'dia' : 'dias'}`, icon: 'calendar' },
                { key: 'maior', label: 'Maior gasto', value: fmtBRL(biggest[0]?.amount ?? 0), sub: biggest[0]?.description ?? '—', icon: 'trending-up' },
                ...(limits.general ? [{ key: 'lim', label: `Limite de ${monthLabel(ymOf(today)).split(' ')[0]}`, value: fmtBRL(limits.general.left), sub: limits.general.left < 0 ? 'acima do limite' : 'ainda disponível', pct: Math.min(100, limits.general.pct), tone: limits.general.level === 'acima' ? ('late' as const) : undefined, icon: 'wallet' }] : []),
              ]}
            />
            <div className="fin-cols">
              <div className="flex flex-col gap-3">
                {!shown.length ? (
                  <FinEmpty title="Nada com estes filtros">Nenhum gasto neste período. Mude o período ou limpe os filtros.</FinEmpty>
                ) : view === 'list' ? (
                  days.map(([iso, list], i) => (
                    <Fold
                      key={iso}
                      defaultOpen={i < 3}
                      className="card"
                      head={
                        <>
                          <span className="fin-fold-title">{dayTitle(iso)}</span>
                          <span className="text-xs text-muted">
                            {list.length} {list.length === 1 ? 'gasto' : 'gastos'}
                          </span>
                          <b className="fin-fold-total">{fmtBRL(sum(list.map((e) => e.amount)))}</b>
                        </>
                      }
                    >
                      <ul className="fin-rows">{list.map(row)}</ul>
                      <Button variant="ghost" size="sm" className="mt-1" onClick={() => add(iso)}>
                        <Plus aria-hidden /> Gasto neste dia
                      </Button>
                    </Fold>
                  ))
                ) : view === 'table' ? (
                  <div className="fin-table-wrap card">
                    <div className="tg-bar">
                      <GroupByMenu g={tg} />
                    </div>
                    <table className="fin-table">
                      <thead>
                        <tr>
                          {['Data', 'Descrição', 'Categoria', 'Forma', 'Valor'].map((h) => (
                            <th key={h} scope="col">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <GroupedBodies
                        g={tg}
                        span={5}
                        render={(e) => (
                          <tr key={e.id}>
                            <td>{brDate(e.date)}</td>
                            <th scope="row">
                              <button type="button" className="fin-link" onClick={() => openItem('gasto', e.id)}>
                                {e.description}
                              </button>
                            </th>
                            <td>{(() => { const c = catOf(settings, 'variavel', e.category); return <span className="cap-n" style={{ '--c': c.color } as React.CSSProperties}>{c.name}</span> })()}</td>
                            <td>{e.paymentMethod ?? '—'}</td>
                            <td>{fmtBRL(e.amount)}</td>
                          </tr>
                        )}
                      />
                      <tbody>
                        <tr className="is-total">
                          <th scope="row">Total</th>
                          <td colSpan={3} />
                          <td>{fmtBRL(total)}</td>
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
                    items={shown.map((e) => {
                      const c = catOf(settings, 'variavel', e.category)
                      return { key: e.id, title: e.description, color: c.color, image: e.receipt, group: { key: c.id || 'sem', label: c.name, color: c.color }, facts: [{ label: 'Valor', value: fmtBRL(e.amount) }, { label: 'Data', value: brDate(e.date) }, { label: 'Categoria', value: c.name }, { label: 'Forma', value: e.paymentMethod ?? '—' }], note: e.notes, onOpen: () => openItem('gasto', e.id), onEdit: () => setEditing(e) }
                    })}
                  />
                )}
              </div>
              <aside className="flex flex-col gap-4">
                <Limits onSetup={() => setSetup(true)} />
                {biggest.length > 0 && (
                  <section className="card" aria-label="Maiores gastos">
                    <h2 className="m-0 mb-2 font-display text-lg font-semibold">Maiores gastos</h2>
                    <ol className="fin-rows">
                      {biggest.map((e) => (
                        <FinRow key={e.id} color={catOf(settings, 'variavel', e.category).color} onOpen={() => openItem('gasto', e.id)} title={e.description} meta={<span>{brDate(e.date, true)}</span>} value={<Money value={e.amount} />} />
                      ))}
                    </ol>
                  </section>
                )}
                {byCat.length > 0 && (
                  <ChartBox title="Por categoria" table={{ head: ['Categoria', 'Valor'], rows: byCat.map((c) => [c.cat.name, fmtBRL(c.amount)]) }}>
                    <DonutList total={total} items={byCat.map((c) => ({ key: c.cat.id || 'sem', label: c.cat.name, color: c.cat.color, value: c.amount }))} />
                  </ChartBox>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
      <ExpenseDialog open={editing !== null} expense={editing === 'novo' ? null : editing} defaultDate={newDate} onClose={() => (setEditing(null), setNewDate(undefined))} />
      <FinSettingsDialog open={setup} onClose={() => setSetup(false)} />
    </>
  )
}

const LEVEL_TEXT = { ok: 'dentro do limite', perto: 'perto do limite', acima: 'passou do limite' }
/** Limites do mês (geral e por categoria): limite, gasto, quanto falta e %. Só avisa, nunca bloqueia. */
function Limits({ onSetup }: { onSetup: () => void }) {
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const ym = ymOf(todayISO())
  const { general, cats } = monthLimits(data, settings, ym)
  const all = [...(general ? [{ key: 'geral', name: 'Limite geral do mês', color: 'var(--v-pillar-financas)', ...general }] : []), ...cats.map((c) => ({ key: c.cat.id, name: c.cat.name, color: c.cat.color, ...c }))]
  return (
    <section className="card" aria-label="Limites do mês">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="m-0 font-display text-lg font-semibold">Limites de {monthLabel(ym).split(' ')[0]}</h2>
        <button type="button" className="icon-btn-sm ml-auto" aria-label="Mudar o limite geral" onClick={onSetup}>
          <Settings2 aria-hidden />
        </button>
      </div>
      {!all.length ? (
        <p className="m-0 text-sm text-muted">Sem limites definidos. Defina um limite geral em ⚙ e, se quiser, um limite para cada categoria em “Categorias”.</p>
      ) : (
        <ul className="fin-limits">
          {all.map((l) => (
            <li key={l.key} className={`is-${l.level}`} style={{ '--c': l.color } as React.CSSProperties}>
              <div className="fin-limit-head">
                <span className="fin-limit-name">
                  <i aria-hidden />
                  {l.name}
                </span>
                <span className="fin-limit-pct">{Math.round(l.pct)}%</span>
              </div>
              <Meter pct={l.pct} level={l.level} label={`${l.name}: ${Math.round(l.pct)}% do limite`} />
              <p className="fin-limit-nums">
                {fmtBRL(l.spent)} de {fmtBRL(l.limit)} · {l.left >= 0 ? `faltam ${fmtBRL(l.left)}` : `${fmtBRL(-l.left)} acima`} · <b>{LEVEL_TEXT[l.level]}</b>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
