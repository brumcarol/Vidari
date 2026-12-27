import { useMemo, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import type { FinIncome, FinRecurrence } from '@/domain/entities'
import { describeFrequency, fmtBRL, incomeStatus, INCOME_STATUS_LABEL, catsOf, monthShort, sum, topCatId, catById, ymOf, lastMonths, type YM } from '@/domain/finance'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { ChartBox, DonutList } from './charts'
import { IncomesPanel, useIntroduceView } from './MonthPanels'
import { IncomeDialog, SeriesDialog } from './dialogs'
import { brDate, EvolutionChart, FinMonthGrid, FinRow, MonthlyHistory, monthsFrom, RepeatTag, S1 } from './shared'
import { CatCap, CategoriesButton, CatTag, catMatches, catOf, FIN_STATUS_LABEL, FinBadge, FinEmpty, FinFilters, initialFilters, Money, periodOf } from './ui'
import { monthGroup } from '@/features/common/TableGroups'
import { NotionTable, textCol, type NotionSettings } from '@/features/common/NotionTable'
import { useOpenItem } from '../item/useOpenItem'
import { useFinData, useFinSettings, useFinSync } from './useFinance'

const IDS = ['panel', 'list', 'table', 'month', 'history'] as const
type IView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { panel: 'recebido, a receber e de onde veio, com “Recebi”', list: 'uma entrada por linha, com o status', month: 'cada entrada no dia dela', history: 'mês a mês, comparando' }, { panel: 'Painel do mês', list: 'Lista', month: 'Calendário', history: 'Histórico' }, { things: true })
const DEFAULTS: IView[] = ['panel', 'list', 'table', 'month', 'history']
const STATUSES = (['previsto', 'recebido', 'atrasado'] as const).map((s) => ({ value: s, label: INCOME_STATUS_LABEL[s] }))

/** Finanças › Entradas: o que você recebe. Só o que foi recebido entra no saldo; o previsto fica à parte, e o atrasado é calculado pela data. */
export function IncomesPage() {
  useFinSync()
  const page = pageByKey('financas-entradas')!
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const openItem = useOpenItem()
  const update = useUpdate('fin_incomes')
  const today = todayISO()
  const [filters, setFilters] = useState(initialFilters)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<FinIncome | 'nova' | null>(null)
  const [series, setSeries] = useState<FinRecurrence | null>(null)
  const [ym, setYm] = useState<YM>(ymOf(today))
  const views = usePageViews('financas-entradas', 'fin_incomes', OPTIONS, DEFAULTS)
  useIntroduceView(views, 'panel', 'financas-entradas')
  const [picked, setPicked] = useState<IView | null>(null)
  const view: IView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')

  const cats = catsOf(settings, 'entrada')
  const recs = data.recurrences.filter((r) => r.kind === 'entrada')
  const recOf = (i: FinIncome) => (i.recurrenceId ? recs.find((r) => r.id === i.recurrenceId) : undefined)
  const dateOf = (i: FinIncome) => i.receivedDate ?? i.expectedDate
  const q = search.trim().toLowerCase()
  // procurar no painel, no calendário ou no histórico leva para a lista, com todo o período
  const find = (v: string) => {
    setSearch(v)
    if (v.trim() && (view === 'panel' || view === 'month' || view === 'history')) {
      setPicked(views.enabled.includes('list') ? 'list' : 'table')
      setFilters({ ...filters, period: periodOf('tudo') })
    }
  }
  const shown = useMemo(
    () =>
      data.incomes
        .filter((i) => {
          const d = dateOf(i)
          const st = incomeStatus(i, today)
          return d >= filters.period.from && d <= filters.period.to && catMatches(cats, filters.cat, i.category) && (!filters.status || filters.status === st) && (!q || `${i.description} ${i.source ?? ''} ${i.notes ?? ''}`.toLowerCase().includes(q))
        })
        .sort((a, b) => dateOf(b).localeCompare(dateOf(a))),
    [data.incomes, filters, cats, q, today],
  )
  const received = sum(shown.filter((i) => i.status === 'recebido').map((i) => i.amount))
  const expected = sum(shown.filter((i) => incomeStatus(i, today) === 'previsto').map((i) => i.amount))
  const late = shown.filter((i) => incomeStatus(i, today) === 'atrasado')
  /** "Recebi": recebido hoje (a data se muda na janela, se foi outro dia) */
  const markReceived = (i: FinIncome) => update.mutate({ id: i.id, patch: { status: 'recebido', receivedDate: today } })

  const row = (i: FinIncome) => {
    const c = catOf(settings, 'entrada', i.category)
    const st = incomeStatus(i, today)
    return (
      <FinRow
        key={i.id}
        color={c.color}
        muted={st === 'previsto'}
        onOpen={() => openItem('entrada', i.id)}
        title={i.description}
        meta={
          <>
            <span>{i.status === 'recebido' ? `recebido em ${brDate(i.receivedDate)}` : `previsto para ${brDate(i.expectedDate)}`}</span>
            <CatTag cat={c} />
            {i.source && <span>{i.source}</span>}
            <RepeatTag rec={recOf(i)} />
            <FinBadge status={st} />
          </>
        }
        value={
          <>
            <Money value={i.amount} />
            {st !== 'recebido' && (
              <button type="button" className="fin-act" onClick={() => markReceived(i)} aria-label={`Marcar ${i.description} como recebido hoje`}>
                <Check aria-hidden /> Recebi
              </button>
            )}
          </>
        }
      />
    )
  }

  const history = useMemo(() => {
    const months = monthsFrom(data.incomes.map((i) => dateOf(i)).sort()[0], today)
    return months.map((m) => ({ ym: m, values: [sum(data.incomes.filter((i) => i.status === 'recebido' && ymOf(i.receivedDate ?? '') === m).map((i) => i.amount)), sum(data.incomes.filter((i) => i.status !== 'recebido' && ymOf(i.expectedDate) === m).map((i) => i.amount))] }))
  }, [data.incomes, today])
  const year = lastMonths(ymOf(today), 12)
  const byCat = useMemo(() => {
    const map = new Map<string, number>()
    for (const i of shown) if (i.status === 'recebido') map.set(topCatId(cats, i.category), sum([map.get(topCatId(cats, i.category)) ?? 0, i.amount]))
    return [...map.entries()].map(([id, amount]) => ({ cat: catById(cats, id), amount })).sort((a, b) => b.amount - a.amount)
  }, [shown, cats])

  return (
    <>
      <PageHeader page={page} />
      <div className="fin-page mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das Entradas" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox className="tb-search" label="Buscar nas entradas" value={search} onChange={find} />
            <ViewsMenu pageLabel="Entradas" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <CategoriesButton kind="entrada" />
            <Button size="sm" onClick={() => setEditing('nova')}>
              <Plus aria-hidden /> Nova entrada
            </Button>
          </div>
        </div>
        {view !== 'month' && view !== 'history' && view !== 'panel' && (
          <div className="filter-bar">
            <FinFilters value={filters} onChange={setFilters} kind="entrada" settings={settings} statuses={STATUSES} withMethod={false} />
            <span className="text-sm text-muted">{filters.period.key === 'tudo' ? 'Todo o período' : `${brDate(filters.period.from)} a ${brDate(filters.period.to)}`}</span>
          </div>
        )}

        {loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !data.incomes.length ? (
          <FinEmpty title="Nenhuma entrada ainda" actions={<Button onClick={() => setEditing('nova')}>Registrar a primeira entrada</Button>}>
            Salário, adiantamento, trabalho extra, reembolso… Registre o que você recebe ou vai receber. As que se repetem (como o salário) são criadas sozinhas todo mês, e você só marca “Recebi”.
          </FinEmpty>
        ) : view === 'panel' ? (
          <IncomesPanel data={data} settings={settings} ym={ym} onYm={setYm} today={today} onOpen={(x) => openItem('entrada', x.id)} onReceived={markReceived} />
        ) : view === 'month' ? (
          <FinMonthGrid
            ym={ym}
            onYm={setYm}
            empty="Nenhuma entrada neste mês."
            entries={data.incomes.map((i) => {
              const st = incomeStatus(i, today)
              return { key: i.id, date: dateOf(i), amount: i.amount, label: `${i.description} · ${INCOME_STATUS_LABEL[st]}`, color: catOf(settings, 'entrada', i.category).color, tone: st === 'atrasado' ? 'late' : st === 'previsto' ? 'wait' : 'ok', onOpen: () => openItem('entrada', i.id) }
            })}
          />
        ) : view === 'history' ? (
          <div className="flex flex-col gap-4">
            <EvolutionChart title="Evolução da renda" sub="Entradas recebidas em cada mês" labels={year.map((m) => monthShort(m, true))} series={[{ key: 'r', label: 'Recebido', color: S1, values: year.map((m) => history.find((h) => h.ym === m)?.values[0] ?? 0) }]} />
            <MonthlyHistory title="Recebido × previsto em aberto" rows={history} columns={['Recebido', 'Previsto em aberto']} />
          </div>
        ) : (
          <>
            <StatStrip
              label="Totais das entradas filtradas"
              items={[
                { key: 'rec', label: 'Recebido', value: fmtBRL(received), icon: 'trending-up', color: 'var(--v-pillar-financas)' },
                { key: 'prev', label: 'Previsto', value: fmtBRL(expected), sub: 'ainda não entrou no saldo', icon: 'calendar' },
                { key: 'late', label: 'Atrasado', value: fmtBRL(sum(late.map((i) => i.amount))), sub: late.length ? `${late.length} ${late.length === 1 ? 'entrada' : 'entradas'}` : 'nada atrasado', tone: late.length ? 'late' : undefined, icon: 'clock' },
                { key: 'tot', label: 'Total', value: fmtBRL(sum(shown.map((i) => i.amount))), sub: `${shown.length} ${shown.length === 1 ? 'registro' : 'registros'}`, icon: 'wallet' },
              ]}
            />
            {!shown.length ? (
              <FinEmpty title="Nada com estes filtros">Mude o período ou limpe os filtros para ver as outras entradas.</FinEmpty>
            ) : view === 'list' ? (
              <div className="fin-cols">
                <ul className="fin-rows card">{shown.map(row)}</ul>
                <aside className="flex flex-col gap-4">
                  {byCat.length > 0 && (
                    <ChartBox title="Recebido por categoria" table={{ head: ['Categoria', 'Valor'], rows: byCat.map((c) => [c.cat.name, fmtBRL(c.amount)]) }}>
                      <DonutList total={received} items={byCat.map((c) => ({ key: c.cat.id || 'sem', label: c.cat.name, color: c.cat.color, value: c.amount }))} />
                    </ChartBox>
                  )}
                  <SeriesList recs={recs} onOpen={setSeries} />
                </aside>
              </div>
            ) : view === 'table' ? (
              <NotionTable
                label="Entradas"
                rows={shown}
                columns={[
                  { key: 'nome', label: 'Descrição', fixed: true, sort: (i) => i.description.toLocaleLowerCase('pt-BR'), cell: (i) => <button type="button" className="fin-link" onClick={() => openItem('entrada', i.id)}>{i.description}</button> },
                  { ...textCol<FinIncome>('categoria', 'Categoria', (i) => catOf(settings, 'entrada', i.category).name), cell: (i) => <CatCap c={catOf(settings, 'entrada', i.category)} /> },
                  { ...textCol<FinIncome>('origem', 'Origem', (i) => i.source) },
                  { ...textCol<FinIncome>('tipo', 'Tipo', (i) => i.incomeType) },
                  { key: 'prevista', label: 'Prevista', sort: (i) => i.expectedDate, group: (i) => monthGroup(dateOf(i)) ?? { key: '—', label: 'Sem data' }, cell: (i) => brDate(i.expectedDate) },
                  { key: 'recebida', label: 'Recebida', sort: (i) => i.receivedDate ?? '', cell: (i) => brDate(i.receivedDate) },
                  { ...textCol<FinIncome>('status', 'Status', (i) => FIN_STATUS_LABEL[incomeStatus(i, today)] ?? incomeStatus(i, today)), cell: (i) => <FinBadge status={incomeStatus(i, today)} /> },
                  { key: 'valor', label: 'Valor', sort: (i) => i.amount, cell: (i) => fmtBRL(i.amount), footer: (l) => fmtBRL(sum(l.map((i) => i.amount))) },
                ]}
                rowKey={(i) => i.id}
                rowStyle={(i) => ({ '--c': catOf(settings, 'entrada', i.category).color }) as React.CSSProperties}
                searchText={(i) => `${i.description} ${i.source ?? ''}`}
                countLabel={(n) => (n === 1 ? '1 entrada' : `${n} entradas`)}
                stored={views.optionsOf('table').nt as NotionSettings | undefined}
                onStore={(nt) => views.setOptions('table', { nt })}
              />
            ) : (
              <ForeignView
                key={view}
                id={view}
                data={NO_DATES}
                today={today}
                options={views.optionsOf(view)}
                setOptions={(p) => views.setOptions(view, p)}
                items={shown.map((i) => {
                  const c = catOf(settings, 'entrada', i.category)
                  return { key: i.id, title: i.description, color: c.color, status: { label: INCOME_STATUS_LABEL[incomeStatus(i, today)] }, group: { key: c.id || 'sem', label: c.name, color: c.color }, facts: [{ label: 'Valor', value: fmtBRL(i.amount) }, { label: 'Data', value: brDate(dateOf(i)) }, { label: 'Categoria', value: c.name }, { label: 'Origem', value: i.source ?? '—' }], note: i.notes, onOpen: () => openItem('entrada', i.id), onEdit: () => setEditing(i) }
                })}
              />
            )}
          </>
        )}
      </div>
      <IncomeDialog open={editing !== null} income={editing === 'nova' ? null : editing} onClose={() => setEditing(null)} />
      <SeriesDialog open={!!series} rec={series} onClose={() => setSeries(null)} />
    </>
  )
}

/** As séries (entradas ou contas que se repetem): tocar abre para pausar ou excluir. */
export function SeriesList({ recs, onOpen, title = 'Entradas que se repetem' }: { recs: FinRecurrence[]; onOpen: (r: FinRecurrence) => void; title?: string }) {
  if (!recs.length) return null
  return (
    <section className="card" aria-label={title}>
      <h2 className="m-0 mb-2 font-display text-lg font-semibold">{title}</h2>
      <ul className="fin-rows">
        {[...recs]
          .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name))
          .map((r) => (
            <FinRow key={r.id} muted={!r.active} onOpen={() => onOpen(r)} title={r.name} meta={<span>{r.active ? describeFrequency(r) : 'pausada'}{r.endDate ? ` · até ${brDate(r.endDate)}` : ''}</span>} value={<Money value={r.amount} />} />
          ))}
      </ul>
    </section>
  )
}
