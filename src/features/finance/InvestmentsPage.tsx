import { NotionTable, textCol, type NotionSettings } from '../common/NotionTable'
import { matchesQuery } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { useMemo, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowDownLeft, ArrowUpRight, ExternalLink, LineChart, Pencil, Plus, Settings2, SlidersHorizontal } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, PillGroup } from '@/design-system/components'
import type { FinInvestment, FinInvestmentMove, FinInvestMoveKind, FinReserve, FinReserveMove, FinReserveMoveKind } from '@/domain/entities'
import { addMonthsYM, catsOf, fmtBRL, monthSummary, investStateAt, investTotalsAt, lastDay, lastMonths, monthLabel, monthShort, reserveBalanceAt, reserveProgress, sum, ymOf } from '@/domain/finance'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { Tile, FinLine } from './MonthPanels'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { BarsChart, ChartBox, DonutList, Legend, Meter } from './charts'
import { InvestMoveDialog, InvestmentDialog, ReserveDialog, ReserveMoveDialog } from './dialogs'
import { brDate, EvolutionChart, Fold, S1, S2, S3 } from './shared'
import { CatCap, CategoriesButton, CatTag, catOf, FinEmpty, Money } from './ui'
import { useOpenItem } from '../item/useOpenItem'
import { useFinData, useFinSettings, useFinSync } from './useFinance'

const IDS = ['cards', 'table', 'history'] as const
type VView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { cards: 'um cartão por investimento, com as movimentações', history: 'todas as movimentações e a evolução' }, { cards: 'Carteira', history: 'Histórico' }, { things: true })
const DEFAULTS: VView[] = ['cards', 'table', 'history']
type Tab = 'tudo' | 'investimentos' | 'reserva'

/**
 * Finanças › Investimentos e reservas: duas abas. Aportes e depósitos saem do saldo disponível e entram aqui (não são gastos);
 * resgates e retiradas voltam ao saldo. O valor atual de cada investimento só muda quando você informa.
 */
export function InvestmentsPage() {
  useFinSync()
  const page = pageByKey('financas-investimentos')!
  const search = useSearch({ strict: false }) as { aba?: string }
  const navigate = useNavigate()
  const tab: Tab = search.aba === 'reserva' || search.aba === 'investimentos' ? search.aba : 'tudo'
  const setTab = (t: Tab) => void navigate({ to: '.', search: t === 'tudo' ? {} : { aba: t }, replace: true } as never)
  return (
    <>
      <PageHeader page={page} />
      <div className="fin-page mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <PillGroup active={tab} className="view-tabs self-start" role="tablist" aria-label="Investimentos ou reserva">
          {(['tudo', 'investimentos', 'reserva'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className="view-tab" onClick={() => setTab(t)}>
              {t === 'tudo' ? 'Tudo' : t === 'reserva' ? 'Reserva' : 'Investimentos'}
            </button>
          ))}
        </PillGroup>
        {tab === 'tudo' ? <AllTab onTab={setTab} /> : tab === 'investimentos' ? <InvestmentsTab /> : <ReserveTab />}
      </div>
    </>
  )
}

/* ---------- tudo (prévia de 27/12) ---------- */

/** O guardado numa olhada: quanto tem, quanto rendeu, a reserva perto da meta e a carteira. As contas são as mesmas das outras abas. */
function AllTab({ onTab }: { onTab: (t: Tab) => void }) {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const openItem = useOpenItem()
  const today = todayISO()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [newRes, setNewRes] = useState(false)
  const totals = investTotalsAt(data, today)
  const reserves = [...data.reserves].sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt)).map((r) => ({ r, p: reserveProgress(r, data, settings, today) }))
  const saved = sum(reserves.map((x) => x.p.balance))
  const now = ymOf(today)
  const inOf = (m: string) => sum([...data.investMoves.filter((x) => x.kind === 'aporte' && ymOf(x.date) === m).map((x) => x.amount), ...data.reserveMoves.filter((x) => x.kind === 'deposito' && ymOf(x.date) === m).map((x) => x.amount)])
  const fixed = sum(data.bills.filter((b) => !b.cardId && ymOf(b.dueDate) === now).map((b) => b.amount))
  const list = data.investments.filter((i) => matchesQuery(`${i.name} ${i.institution ?? ''} ${catOf(settings, 'investimento', i.category).name}`, q)).map((inv) => ({ inv, st: investStateAt(inv, data.investMoves, today) }))
  // o ritmo da reserva: a média dos depósitos menos as retiradas nos últimos 3 meses
  const pace = (id: string) => sum(data.reserveMoves.filter((m) => m.reserveId === id && m.kind !== 'ajuste' && ymOf(m.date) >= addMonthsYM(now, -2)).map((m) => (m.kind === 'retirada' ? -m.amount : m.amount))) / 3
  if (loading) return <p className="m-0 text-sm text-muted">Carregando…</p>
  return (
    <>
      <div className="fin-alltools flex flex-wrap items-center gap-2">
        <SearchBox className="tb-search" label="Buscar investimento" value={q} onChange={setQ} />
        <CategoriesButton kind="investimento" />
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Novo investimento
        </Button>
      </div>
      <div className="fin-tiles" role="group" aria-label="O que está guardado">
        <Tile label="Guardado" value={fmtBRL(sum([totals.current, saved]))} sub="investimentos e reserva" />
        <Tile label={totals.gain >= 0 ? 'Rendeu' : 'Perdeu'} value={fmtBRL(Math.abs(totals.gain))} sub="desde o começo" tone={totals.gain < 0 ? 'bad' : undefined} />
        <Tile label="Neste mês" value={fmtBRL(inOf(now))} sub="aportes e depósitos" />
        <Tile label="Reserva" value={fixed > 0 && saved > 0 ? `${(saved / fixed).toFixed(1).replace('.', ',').replace(',0', '')} meses` : fmtBRL(saved)} sub={fixed > 0 && saved > 0 ? 'das contas fixas' : 'guardado'} />
      </div>
      <div className="fin-two">
        {(reserves.length ? reserves : [null]).map((x) => {
          if (!x)
            return (
              <section key="sem" className="card fin-card" aria-label="Reserva de emergência">
                <header>
                  <h2>Reserva de emergência</h2>
                </header>
                <p className="m-0 mb-3 text-sm text-muted">Um valor ou alguns meses das suas contas, guardado para imprevistos.</p>
                <Button size="sm" variant="secondary" onClick={() => setNewRes(true)}>
                  Criar a reserva
                </Button>
              </section>
            )
          const m = pace(x.r.id)
          const months = m > 0 && x.p.left ? Math.ceil(x.p.left / m) : null
          return (
            <section key={x.r.id} className="card fin-card" aria-label={x.r.name}>
              <header>
                <h2>{x.r.name}</h2>
                <button type="button" onClick={() => onTab('reserva')}>
                  abrir
                </button>
              </header>
              <div className="fin-ring-box">
                <span className="fin-ring" style={{ '--p': `${Math.min(100, x.p.pct ?? 0)}%` } as React.CSSProperties}>
                  <b>{x.p.pct != null ? `${Math.round(x.p.pct)}%` : '—'}</b>
                </span>
                <span>
                  {fmtBRL(x.p.balance)}
                  {x.p.goal != null && ` de ${fmtBRL(x.p.goal)}`}
                </span>
                <small>{x.p.goal == null ? 'sem meta ainda' : !x.p.left ? 'meta alcançada' : months ? `com ${fmtBRL(m)} por mês, você chega lá em ${months} ${months === 1 ? 'mês' : 'meses'}` : `faltam ${fmtBRL(x.p.left)}`}</small>
              </div>
            </section>
          )
        })}
        <section className="card fin-card" aria-label="Carteira">
          <header>
            <h2>Carteira</h2>
            <button type="button" onClick={() => onTab('investimentos')}>
              ver tudo
            </button>
          </header>
          {list.length ? (
            <ul className="fin-lines">
              {list.map(({ inv, st }) => (
                <FinLine key={inv.id} cat={catOf(settings, 'investimento', inv.category)} title={inv.name} sub={st.valueDate ? `atualizado em ${brDate(st.valueDate)}` : 'pelo que foi aportado'} value={st.current} onOpen={() => openItem('investimento', inv.id)} />
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">{q ? 'Nenhum investimento com esse nome.' : 'Nenhum investimento ainda.'}</p>
          )}
        </section>
      </div>
      <InvestmentDialog open={adding} investment={null} onClose={() => setAdding(false)} />
      <ReserveDialog open={newRes} reserve={null} onClose={() => setNewRes(false)} />
    </>
  )
}

/* ---------- investimentos ---------- */

const MOVE_LABEL: Record<FinInvestMoveKind, string> = { aporte: 'Aporte', resgate: 'Resgate', valor: 'Valor informado' }
function InvestmentsTab() {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const openItem = useOpenItem()
  const today = todayISO()
  const [editing, setEditing] = useState<FinInvestment | 'novo' | null>(null)
  const [move, setMove] = useState<{ inv: FinInvestment; move: FinInvestmentMove | null; kind?: FinInvestMoveKind } | null>(null)
  const views = usePageViews('financas-investimentos', 'fin_investments', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<VView | null>(null)
  const view: VView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  const [q, setQ] = useState('')
  const list = useMemo(() => [...data.investments].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)), [data.investments])
  const totals = investTotalsAt(data, today)
  const states = list.filter((i) => matchesQuery(`${i.name} ${i.institution ?? ''} ${i.rate ?? ''} ${i.notes ?? ''} ${catOf(settings, 'investimento', i.category).name}`, q)).map((inv) => ({ inv, st: investStateAt(inv, data.investMoves, today) }))
  const year = lastMonths(ymOf(today), 12)
  const evo = useMemo(() => year.map((m) => investTotalsAt(data, lastDay(m) < today ? lastDay(m) : today)), [data, year.join(), today]) // eslint-disable-line react-hooks/exhaustive-deps
  const byType = useMemo(() => {
    const map = new Map<string, number>()
    for (const { inv, st } of states) map.set(inv.category ?? '', sum([map.get(inv.category ?? '') ?? 0, st.current]))
    return [...map.entries()].filter(([, v]) => v > 0).map(([id, v]) => ({ cat: catOf(settings, 'investimento', id), value: v }))
  }, [states, settings])
  const moves = useMemo(() => [...data.investMoves].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [data.investMoves])
  const monthIn = sum(data.investMoves.filter((m) => !m.deletedAt && m.kind === 'aporte' && ymOf(m.date) === ymOf(today)).map((m) => m.amount))
  const invOf = (id: string) => data.investments.find((i) => i.id === id)

  return (
    <>
      <div className="page-toolbar">
        <ViewTabs label="Visualização dos Investimentos" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SearchBox className="tb-search" label="Buscar investimento" value={q} onChange={setQ} />
          <ViewsMenu pageLabel="Investimentos" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
          <CategoriesButton kind="investimento" />
          <Button size="sm" onClick={() => setEditing('novo')}>
            <Plus aria-hidden /> Novo investimento
          </Button>
        </div>
      </div>
      {loading ? (
        <p className="m-0 text-sm text-muted">Carregando…</p>
      ) : !list.length ? (
        <FinEmpty title="Nenhum investimento ainda" actions={<Button onClick={() => setEditing('novo')}>Adicionar o primeiro investimento</Button>}>
          Tesouro Direto, CDB, fundos, ações… Cadastre cada investimento com os aportes. O valor atual muda só quando você informa (como está no app do banco), e os resgates ficam registrados como movimentações.
        </FinEmpty>
      ) : (
        <>
          <div className="fin-tiles" role="group" aria-label="Totais dos investimentos">
            <Tile label="Valor atual" value={fmtBRL(totals.current)} sub="pelo último valor informado" tone="good" />
            <Tile label="Total aportado" value={fmtBRL(totals.invested)} sub={`aportes ${fmtBRL(totals.contributed)} − resgates ${fmtBRL(totals.redeemed)}`} />
            <Tile label={totals.gain >= 0 ? 'Rendeu' : 'Perdeu'} value={fmtBRL(totals.gain)} sub={totals.invested > 0 ? `${totals.gain >= 0 ? '+' : ''}${((totals.gain / totals.invested) * 100).toFixed(2).replace('.', ',')}% sobre o aportado` : '—'} tone={totals.gain < 0 ? 'bad' : undefined} />
            <Tile label="Aportes no mês" value={fmtBRL(monthIn)} sub={monthLabel(ymOf(today))} />
          </div>
          {view === 'cards' ? (
            <div className="fin-cols">
              <div className="fin-invest-grid">
                {states.map(({ inv, st }) => {
                  const c = catOf(settings, 'investimento', inv.category)
                  const mine = moves.filter((m) => m.investmentId === inv.id)
                  return (
                    <article key={inv.id} className="card fin-invest" style={{ '--c': c.color } as React.CSSProperties}>
                      <header className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="m-0 font-display text-lg font-semibold">
                            <button type="button" className="fin-soon-main" onClick={() => openItem('investimento', inv.id)}>
                              {inv.name}
                            </button>
                          </h3>
                          <p className="m-0 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                            {inv.category && <CatTag cat={c} />}
                            {inv.institution && <span>{inv.institution}</span>}
                            {inv.rate && <span>{inv.rate}</span>}
                          </p>
                        </div>
                        <button type="button" className="icon-btn-sm" aria-label={`Editar ${inv.name}`} onClick={() => setEditing(inv)}>
                          <Pencil aria-hidden />
                        </button>
                      </header>
                      <dl className="fin-invest-nums">
                        <div>
                          <dt>Investido</dt>
                          <dd>{fmtBRL(st.invested)}</dd>
                        </div>
                        <div>
                          <dt>Valor atual</dt>
                          <dd>{fmtBRL(st.current)}</dd>
                        </div>
                        <div>
                          <dt>{st.gain >= 0 ? 'Ganho' : 'Perda'}</dt>
                          <dd className={cn(st.gain > 0 && 'is-good', st.gain < 0 && 'is-bad')}>
                            {fmtBRL(st.gain)}
                            {st.pct != null && <small> ({st.pct >= 0 ? '+' : ''}{st.pct.toFixed(2).replace('.', ',')}%)</small>}
                          </dd>
                        </div>
                      </dl>
                      <p className="m-0 text-xs text-muted">{st.valueDate ? `Valor informado em ${brDate(st.valueDate)}` : 'Valor atual ainda não informado: mostrando o que foi aportado.'}</p>
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => setMove({ inv, move: null, kind: 'aporte' })}>
                          <ArrowDownLeft aria-hidden /> Aporte
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setMove({ inv, move: null, kind: 'resgate' })}>
                          <ArrowUpRight aria-hidden /> Resgate
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setMove({ inv, move: null, kind: 'valor' })}>
                          <LineChart aria-hidden /> Atualizar valor
                        </Button>
                      </div>
                      {inv.attachments.length > 0 && (
                        <ul className="fin-links">
                          {inv.attachments.map((a) => (
                            <li key={a.id}>
                              <a href={a.url} target="_blank" rel="noreferrer noopener">
                                <ExternalLink aria-hidden /> {a.label || 'Anexo'}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                      {mine.length > 0 && (
                        <Fold head={<span className="text-sm font-semibold">Movimentações ({mine.length})</span>}>
                          <MoveTable moves={mine} onOpen={(m) => setMove({ inv, move: m })} />
                        </Fold>
                      )}
                    </article>
                  )
                })}
              </div>
              <aside className="flex flex-col gap-4">
                {byType.length > 0 && (
                  <ChartBox title="Por tipo" sub="Pelo valor atual" table={{ head: ['Tipo', 'Valor atual'], rows: byType.map((t) => [t.cat.name, fmtBRL(t.value)]) }}>
                    <DonutList total={totals.current} items={byType.map((t) => ({ key: t.cat.id || 'sem', label: t.cat.name, color: t.cat.color, value: t.value }))} />
                  </ChartBox>
                )}
              </aside>
            </div>
          ) : view === 'table' ? (
            <NotionTable
              label="Investimentos"
              rows={states}
              columns={[
                { key: 'nome', label: 'Investimento', fixed: true, sort: (r) => r.inv.name.toLocaleLowerCase('pt-BR'), cell: (r) => <button type="button" className="fin-link" onClick={() => openItem('investimento', r.inv.id)}>{r.inv.name}</button> },
                { ...textCol<(typeof states)[number]>('tipo', 'Tipo', (r) => catOf(settings, 'investimento', r.inv.category).name), cell: (r) => <CatCap c={catOf(settings, 'investimento', r.inv.category)} /> },
                { ...textCol<(typeof states)[number]>('instituicao', 'Instituição', (r) => r.inv.institution) },
                { key: 'aportado', label: 'Aportado', sort: (r) => r.st.contributed, cell: (r) => fmtBRL(r.st.contributed), footer: (l) => fmtBRL(sum(l.map((r) => r.st.contributed))) },
                { key: 'resgatado', label: 'Resgatado', sort: (r) => r.st.redeemed, cell: (r) => fmtBRL(r.st.redeemed), footer: (l) => fmtBRL(sum(l.map((r) => r.st.redeemed))) },
                { key: 'investido', label: 'Investido', sort: (r) => r.st.invested, cell: (r) => fmtBRL(r.st.invested), footer: (l) => fmtBRL(sum(l.map((r) => r.st.invested))) },
                { key: 'atual', label: 'Valor atual', sort: (r) => r.st.current, cell: (r) => fmtBRL(r.st.current), footer: (l) => fmtBRL(sum(l.map((r) => r.st.current))) },
                { key: 'ganho', label: 'Ganho/perda', sort: (r) => r.st.gain, cell: (r) => <span className={cn(r.st.gain > 0 && 'is-good', r.st.gain < 0 && 'is-bad')}>{fmtBRL(r.st.gain)}</span>, footer: (l) => fmtBRL(sum(l.map((r) => r.st.gain))) },
                { key: 'valorde', label: 'Valor de', sort: (r) => r.st.valueDate ?? '', cell: (r) => brDate(r.st.valueDate) },
              ]}
              rowKey={(r) => r.inv.id}
              rowStyle={(r) => ({ '--c': catOf(settings, 'investimento', r.inv.category).color }) as React.CSSProperties}
              searchText={(r) => `${r.inv.name} ${r.inv.institution ?? ''}`}
              countLabel={(n) => (n === 1 ? '1 investimento' : `${n} investimentos`)}
              stored={views.optionsOf('table').nt as NotionSettings | undefined}
              onStore={(nt) => views.setOptions('table', { nt })}
            />
          ) : view === 'history' ? (
            <div className="flex flex-col gap-4">
              <EvolutionChart
                title="Evolução dos investimentos"
                sub="Fim de cada mês"
                labels={year.map((m) => monthShort(m, true))}
                series={[
                  { key: 'cur', label: 'Valor atual', color: S1, values: evo.map((e) => e.current) },
                  { key: 'inv', label: 'Investido', color: S2, values: evo.map((e) => e.invested), dashed: true },
                ]}
              />
              <section className="card" aria-label="Todas as movimentações">
                <h2 className="m-0 mb-2 font-display text-lg font-semibold">Todas as movimentações</h2>
                {moves.length ? <MoveTable moves={moves} nameOf={(m) => invOf(m.investmentId)?.name ?? '—'} onOpen={(m) => { const inv = invOf(m.investmentId); if (inv) setMove({ inv, move: m }) }} /> : <p className="m-0 text-sm text-muted">Nenhuma movimentação.</p>}
              </section>
            </div>
          ) : (
            <ForeignView
              key={view}
              id={view}
              data={NO_DATES}
              today={today}
              options={views.optionsOf(view)}
              setOptions={(p) => views.setOptions(view, p)}
              items={states.map(({ inv, st }) => {
                const c = catOf(settings, 'investimento', inv.category)
                return { key: inv.id, title: inv.name, color: c.color, group: { key: c.id || 'sem', label: c.name, color: c.color }, facts: [{ label: 'Valor atual', value: fmtBRL(st.current) }, { label: 'Investido', value: fmtBRL(st.invested) }, { label: 'Tipo', value: c.name }, { label: 'Instituição', value: inv.institution ?? '—' }], note: inv.notes, onOpen: () => openItem('investimento', inv.id), onEdit: () => setEditing(inv) }
              })}
            />
          )}
        </>
      )}
      <InvestmentDialog open={editing !== null} investment={editing === 'novo' ? null : editing} onClose={() => setEditing(null)} />
      <InvestMoveDialog open={!!move} investment={move?.inv ?? null} move={move?.move ?? null} kind={move?.kind} onClose={() => setMove(null)} />
    </>
  )
}
function MoveTable({ moves, onOpen, nameOf }: { moves: FinInvestmentMove[]; onOpen: (m: FinInvestmentMove) => void; nameOf?: (m: FinInvestmentMove) => string }) {
  return (
    <div className="fin-table-wrap">
      <table className="fin-table">
        <thead>
          <tr>
            <th scope="col">Data</th>
            {nameOf && <th scope="col">Investimento</th>}
            <th scope="col">Movimentação</th>
            <th scope="col">Quantidade</th>
            <th scope="col">Valor</th>
          </tr>
        </thead>
        <tbody>
          {moves.map((m) => (
            <tr key={m.id}>
              <td>
                <button type="button" className="fin-link" onClick={() => onOpen(m)}>
                  {brDate(m.date)}
                </button>
              </td>
              {nameOf && <td>{nameOf(m)}</td>}
              <td>{MOVE_LABEL[m.kind]}</td>
              <td>{m.quantity != null ? String(m.quantity).replace('.', ',') : '—'}</td>
              <td>{m.kind === 'valor' ? fmtBRL(m.amount) : `${m.kind === 'aporte' ? '+' : '−'}${fmtBRL(m.amount)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ---------- reserva ---------- */

const RES_LABEL: Record<FinReserveMoveKind, string> = { deposito: 'Depósito', retirada: 'Retirada', ajuste: 'Ajuste' }
function ReserveTab() {
  const { data, loading } = useFinData()
  const [editing, setEditing] = useState<FinReserve | 'nova' | null>(null)
  const [move, setMove] = useState<{ res: FinReserve; move: FinReserveMove | null; kind?: FinReserveMoveKind } | null>(null)
  const list = [...data.reserves].sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
  if (loading) return <p className="m-0 text-sm text-muted">Carregando…</p>
  return (
    <>
      {!list.length ? (
        <FinEmpty title="Sua reserva de emergência" actions={<Button onClick={() => setEditing('nova')}>Criar a reserva</Button>}>
          Defina uma meta (um valor ou alguns meses das suas despesas essenciais), informe quanto já tem guardado e registre os depósitos e retiradas. O dinheiro da reserva não conta como saldo disponível, e guardar nela não é gasto.
        </FinEmpty>
      ) : (
        <div className="flex flex-col gap-5">
          {list.map((r) => (
            <ReserveBlock key={r.id} r={r} onEdit={() => setEditing(r)} onMove={(kind, m) => setMove({ res: r, move: m, kind })} />
          ))}
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setEditing('nova')}>
            <Plus aria-hidden /> Outra reserva
          </Button>
        </div>
      )}
      <ReserveDialog open={editing !== null} reserve={editing === 'nova' ? null : editing} onClose={() => setEditing(null)} />
      <ReserveMoveDialog open={!!move} reserve={move?.res ?? null} move={move?.move ?? null} kind={move?.kind} onClose={() => setMove(null)} />
    </>
  )
}
function ReserveBlock({ r, onEdit, onMove }: { r: FinReserve; onEdit: () => void; onMove: (kind: FinReserveMoveKind | undefined, m: FinReserveMove | null) => void }) {
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const today = todayISO()
  const p = reserveProgress(r, data, settings, today)
  const year = lastMonths(ymOf(today), 12)
  const moves = data.reserveMoves.filter((m) => m.reserveId === r.id).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  // saldo depois de cada movimentação (o valor inicial conta a partir da data de início)
  const rows = moves.map((m, i) => ({ m, after: reserveBalanceAt(r, moves.slice(0, i + 1), m.date) }))
  const savedMonth = sum(moves.filter((m) => ymOf(m.date) === ymOf(today) && m.kind !== 'ajuste').map((m) => (m.kind === 'retirada' ? -m.amount : m.amount)))
  // "≈ X meses dos seus gastos": a média do que saiu nos últimos 3 meses completos (só aparece com 3 meses de registro)
  const spent3 = lastMonths(addMonthsYM(ymOf(today), -1), 3).map((m) => monthSummary(data, settings, m, today).consumption)
  const coverage = p.goal != null && spent3.every((v) => v > 0) ? `≈ ${(p.goal / (sum(spent3) / 3)).toFixed(1).replace('.', ',').replace(',0', '')} meses dos seus gastos` : null
  const cats = [...catsOf(settings, 'fixa').map((c) => ({ key: `fixa:${c.id}`, name: c.name })), ...catsOf(settings, 'variavel').map((c) => ({ key: `variavel:${c.id}`, name: c.name }))]
  return (
    <section className="card fin-reserve" aria-label={r.name}>
      <header className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 font-display text-2xl font-semibold">{r.name}</h2>
          <p className="m-0 text-sm text-muted">{[r.location, r.startDate ? `desde ${brDate(r.startDate)}` : null].filter(Boolean).join(' · ') || 'Reserva de emergência'}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={onEdit}>
          <Settings2 aria-hidden /> Configurar
        </Button>
      </header>
      <div className="fin-tiles" role="group" aria-label={`Números de ${r.name}`}>
        <Tile label="Na reserva" value={fmtBRL(p.balance)} sub={p.pct != null ? `${Math.round(p.pct)}% da meta` : undefined} tone="good" />
        <Tile label="Meta" value={p.goal != null ? fmtBRL(p.goal) : 'a calcular'} sub={coverage ?? (r.goalMode === 'meses' ? `${r.months ?? 6} meses de despesas essenciais` : 'valor definido por você')} />
        <Tile label="Falta" value={p.left != null ? fmtBRL(p.left) : '—'} sub={p.left === 0 ? 'meta alcançada' : p.left ? `com R$ 500/mês: ${Math.ceil(p.left / 500)} ${Math.ceil(p.left / 500) === 1 ? 'mês' : 'meses'}` : undefined} />
        <Tile label="Guardado no mês" value={fmtBRL(savedMonth)} sub={monthLabel(ymOf(today))} />
      </div>
      {p.pct != null && <Meter pct={p.pct} label={`${Math.round(p.pct)}% da meta`} />}
      {r.goalMode === 'meses' && (
        <p className="m-0 text-xs text-muted">
          {p.basis
            ? `Média de ${fmtBRL(p.basis.avg)} por mês em despesas essenciais (${p.basis.months.map((m) => monthLabel(m)).join(', ')}) × ${p.basis.monthsGoal} meses. Categorias: ${r.essentialCategories.map((k) => cats.find((c) => c.key === k)?.name ?? 'excluída').join(', ')}.`
            : 'A meta aparece quando houver gastos registrados nas categorias essenciais escolhidas, nos últimos 3 meses completos.'}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" onClick={() => onMove('deposito', null)}>
          <ArrowDownLeft aria-hidden /> Depositar
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onMove('retirada', null)}>
          <ArrowUpRight aria-hidden /> Retirar
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onMove('ajuste', null)}>
          <SlidersHorizontal aria-hidden /> Ajuste
        </Button>
      </div>
      <div className="fin-charts">
        <EvolutionChart
          title="Evolução da reserva"
          sub="Saldo no fim de cada mês"
          labels={year.map((m) => monthShort(m, true))}
          series={[{ key: 's', label: 'Saldo', color: S3, values: year.map((m) => reserveBalanceAt(r, data.reserveMoves, lastDay(m) < today ? lastDay(m) : today)) }, ...(p.goal != null ? [{ key: 'g', label: 'Meta', color: S1, values: year.map(() => p.goal!), dashed: true }] : [])]}
        />
        <ChartBox
          title="Depósitos e retiradas"
          sub="Por mês"
          table={{ head: ['Mês', 'Depósitos', 'Retiradas'], rows: year.map((m) => [monthLabel(m), fmtBRL(sum(moves.filter((x) => x.kind === 'deposito' && ymOf(x.date) === m).map((x) => x.amount))), fmtBRL(sum(moves.filter((x) => x.kind === 'retirada' && ymOf(x.date) === m).map((x) => x.amount)))]) }}
          empty={moves.some((x) => x.kind !== 'ajuste') ? null : 'Nenhum depósito ou retirada ainda.'}
        >
          <DepositBars moves={moves} months={year} />
        </ChartBox>
      </div>
      <Fold defaultOpen head={<span className="text-sm font-semibold">Histórico ({moves.length + (r.initialAmount ? 1 : 0)})</span>}>
        {moves.length || r.initialAmount ? (
          <div className="fin-table-wrap">
            <table className="fin-table">
              <thead>
                <tr>
                  {['Data', 'Movimentação', 'Descrição', 'Valor', 'Saldo depois'].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map(({ m, after }) => (
                  <tr key={m.id}>
                    <td>
                      <button type="button" className="fin-link" onClick={() => onMove(undefined, m)}>
                        {brDate(m.date)}
                      </button>
                    </td>
                    <td>{RES_LABEL[m.kind]}</td>
                    <td>{m.description ?? '—'}</td>
                    <td>
                      <Money value={m.kind === 'retirada' ? -m.amount : m.amount} sign />
                    </td>
                    <td>{fmtBRL(after)}</td>
                  </tr>
                ))}
                {r.initialAmount > 0 && (
                  <tr>
                    <td>{brDate(r.startDate)}</td>
                    <td>Valor inicial</td>
                    <td>já guardado ao começar</td>
                    <td>
                      <Money value={r.initialAmount} sign />
                    </td>
                    <td>{fmtBRL(r.initialAmount)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Nenhuma movimentação ainda.</p>
        )}
      </Fold>
      {r.notes && <p className="m-0 whitespace-pre-line text-sm text-muted">{r.notes}</p>}
    </section>
  )
}
function DepositBars({ moves, months }: { moves: FinReserveMove[]; months: string[] }) {
  const series = [
    { key: 'd', label: 'Depósitos', color: S1, values: months.map((m) => sum(moves.filter((x) => x.kind === 'deposito' && ymOf(x.date) === m).map((x) => x.amount))) },
    { key: 'r', label: 'Retiradas', color: S2, values: months.map((m) => sum(moves.filter((x) => x.kind === 'retirada' && ymOf(x.date) === m).map((x) => x.amount))) },
  ]
  return <BarsWithLegend labels={months.map((m) => monthShort(m, true))} series={series} />
}
function BarsWithLegend({ labels, series }: { labels: string[]; series: { key: string; label: string; color: string; values: number[] }[] }) {
  return (
    <>
      <Legend series={series} />
      <BarsChart labels={labels} series={series} />
    </>
  )
}
