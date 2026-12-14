import { useMemo, useState } from 'react'
import { AlertTriangle, ChevronDown } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { availableFlows, delta, firstDay, fmtBRL, lastDay, monthLabel, monthName, monthShort, monthSummary, monthsWithData, spendByCategory, sum, ymOf, type MonthSummary, type YM } from '@/domain/finance'
import { BarsChart, ChartBox, Legend } from './charts'
import { FinEmpty } from './ui'
import { FinTile, S1, S2, S3, TableToggle, YearNav } from './shared'
import { useFinData, useFinSettings } from './useFinance'

/** Sobrou no mês = o que entrou − o consumo − o que foi guardado (é quanto o saldo disponível mudou). */
const leftOf = (m: MonthSummary) => sum([m.received, -m.consumption, -m.saved])
const tot = (l: MonthSummary[], k: keyof MonthSummary) => sum(l.map((x) => x[k] as number))

/**
 * Fechamentos (revisto 14/12, prévia aprovada): o ano em números e no gráfico; o mês atual aberto, com o detalhe;
 * os outros meses em linhas que abrem com um toque. A tabela completa continua em "Ver em tabela".
 */
export function History({ onPick }: { onPick: (ym: YM) => void }) {
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const today = todayISO()
  const months = useMemo(() => monthsWithData(data, settings, today), [data, settings, today])
  const flows = useMemo(() => availableFlows(data), [data])
  const all = useMemo(() => months.map((x) => monthSummary(data, settings, x, today, flows)), [months, data, settings, today, flows])
  const years = [...new Set(all.map((x) => x.ym.slice(0, 4)))]
  const [picked, setPicked] = useState<string | null>(null)
  const [asTable, setAsTable] = useState(false)
  // o mês mais recente do ano começa aberto; tocar abre e fecha qualquer um
  const [toggled, setToggled] = useState<Set<YM>>(() => new Set())
  if (!all.length)
    return (
      <FinEmpty title="Nenhum mês para fechar ainda">
        Os fechamentos aparecem sozinhos, mês a mês, a partir do primeiro registro. Nada é estimado: quando falta informação, o mês avisa.
      </FinEmpty>
    )
  const year = picked && years.includes(picked) ? picked : years[years.length - 1]!
  const list = all.filter((x) => x.ym.startsWith(year))
  const prevYear = all.filter((x) => x.ym.startsWith(String(Number(year) - 1)))
  const last = list[list.length - 1]!
  const first = list[0]!
  const incomplete = list.filter((x) => x.warnings.length).length
  const now = ymOf(today)
  const toggle = (ym: YM) =>
    setToggled((s) => {
      const n = new Set(s)
      if (n.has(ym)) n.delete(ym)
      else n.add(ym)
      return n
    })
  const isOpen = (ym: YM) => (ym === last.ym) !== toggled.has(ym)
  const series = [
    { key: 'in', label: 'Entrou', color: S1, values: list.map((x) => x.received) },
    { key: 'out', label: 'Consumo', color: S2, values: list.map((x) => x.consumption) },
    { key: 'saved', label: 'Guardado', color: S3, values: list.map((x) => x.saved) },
  ]
  const nwDelta = sum([last.netWorthEnd, -first.netWorthStart])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <YearNav years={years} value={year} onChange={setPicked} />
        <TableToggle on={asTable} onChange={setAsTable} />
      </div>

      <section className="card fin-year" aria-label={`O ano de ${year}`}>
        <div className="fin-year-head">
          <h2>O ano de {year}</h2>
          <span>
            {list.length} {list.length === 1 ? 'mês' : 'meses'}
            {incomplete ? ` · ${incomplete} com informação incompleta` : ''}
          </span>
        </div>
        <div className="fin-tiles">
          <FinTile label="Entrou" value={fmtBRL(tot(list, 'received'))} />
          <FinTile label="Consumo" value={fmtBRL(tot(list, 'consumption'))} />
          <FinTile label="Guardado" value={fmtBRL(tot(list, 'saved'))} />
          <FinTile label="Sobrou no ano" value={signed(sum(list.map(leftOf)))} tone={sum(list.map(leftOf)) < 0 ? 'bad' : 'good'} />
          <FinTile label={`Patrimônio em ${last.ym === now ? 'hoje' : monthShort(last.ym, true)}`} value={fmtBRL(last.netWorthEnd)} sub={`${signed(nwDelta)} no ano`} tone="accent" />
        </div>
        {list.length > 1 && (
          <ChartBox title="Mês a mês" legend={<Legend series={series} />} table={{ head: ['Mês', ...series.map((s) => s.label)], rows: list.map((x, i) => [monthLabel(x.ym), ...series.map((s) => fmtBRL(s.values[i]!))]) }}>
            <BarsChart labels={list.map((x) => monthShort(x.ym))} series={series} />
          </ChartBox>
        )}
      </section>

      {asTable ? (
        <ClosingTable list={list} onPick={onPick} />
      ) : (
        [...list].reverse().map((m) => {
          const prev = all.find((x) => x.ym === prevYm(m.ym))
          return isOpen(m.ym) ? <MonthOpen key={m.ym} m={m} prev={prev} current={m.ym === now} onClose={() => toggle(m.ym)} onPick={() => onPick(m.ym)} /> : <MonthRow key={m.ym} m={m} current={m.ym === now} onOpen={() => toggle(m.ym)} />
        })
      )}

      {prevYear.length > 0 && <YearCompare y={year} a={list} b={prevYear} />}
      <p className="m-0 text-xs text-muted">“Sobrou” é o que entrou menos o consumo e o que foi guardado: quanto o saldo disponível mudou no mês. Nada é estimado; quando falta informação, o mês avisa o quê.</p>
    </div>
  )
}

const signed = (n: number) => `${n > 0 ? '+ ' : n < 0 ? '− ' : ''}${fmtBRL(Math.abs(n))}`
const prevYm = (ym: YM) => {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

function Chip({ m, current }: { m: MonthSummary; current: boolean }) {
  return (
    <>
      {current && <span className="fin-chip is-now">Em andamento</span>}
      {m.warnings.length > 0 ? (
        <span className="fin-chip is-warn" title={m.warnings.join(' ')}>
          <AlertTriangle aria-hidden /> {m.warnings.length === 1 ? 'informação incompleta' : `${m.warnings.length} avisos`}
        </span>
      ) : (
        !current && <span className="fin-chip is-ok">Fechado</span>
      )}
    </>
  )
}

function MonthRow({ m, current, onOpen }: { m: MonthSummary; current: boolean; onOpen: () => void }) {
  const left = leftOf(m)
  return (
    <button type="button" className="card fin-mrow" aria-expanded={false} onClick={onOpen} aria-label={`Abrir ${monthLabel(m.ym)}`}>
      <span className="fin-mrow-name">
        <b>{monthName(m.ym)}</b>
        <Chip m={m} current={current} />
      </span>
      <span className="fin-mrow-num">
        <small>Entrou</small>
        {fmtBRL(m.received)}
      </span>
      <span className="fin-mrow-num">
        <small>Consumo</small>
        {fmtBRL(m.consumption)}
      </span>
      <span className="fin-mrow-num">
        <small>Guardado</small>
        {fmtBRL(m.saved)}
      </span>
      <span className={cn('fin-mrow-num', left < 0 ? 'is-bad' : 'is-good')}>
        <small>Sobrou</small>
        {signed(left)}
      </span>
      <ChevronDown aria-hidden className="fin-mrow-chev" />
    </button>
  )
}

function MonthOpen({ m, prev, current, onClose, onPick }: { m: MonthSummary; prev?: MonthSummary; current: boolean; onClose: () => void; onPick: () => void }) {
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const left = leftOf(m)
  const top = spendByCategory(data, settings, firstDay(m.ym), lastDay(m.ym))[0]
  const max = Math.max(m.received, m.consumption, m.saved, 1)
  const cmp = prev ? delta(m.consumption, prev.consumption) : null
  return (
    <section className="card fin-mopen" aria-label={`Fechamento de ${monthLabel(m.ym)}`}>
      <div className="fin-mopen-head">
        <button type="button" className="fin-mopen-title" aria-expanded onClick={onClose}>
          <h3>{monthName(m.ym)}</h3>
          <ChevronDown aria-hidden className="rotate-180" />
        </button>
        <Chip m={m} current={current} />
        <span className="fin-mopen-bal">
          Saldo <b>{fmtBRL(m.openingBalance)}</b> → <b>{fmtBRL(m.closingBalance)}</b>
        </span>
      </div>
      {m.warnings.length > 0 && (
        <ul className="fin-mopen-warn">
          {m.warnings.map((w) => (
            <li key={w}>
              <AlertTriangle aria-hidden /> {w}
            </li>
          ))}
        </ul>
      )}
      <div className="fin-mopen-main">
        <Big label="Entrou" value={m.received} pct={(m.received / max) * 100} color={S1} />
        <Big label="Consumo" value={m.consumption} pct={(m.consumption / max) * 100} color={S2} note={cmp && cmp.pct != null && Math.abs(cmp.pct) >= 0.5 ? { text: `${cmp.pct > 0 ? '↑' : '↓'} ${Math.abs(Math.round(cmp.pct))}% vs. ${monthName(prev!.ym).toLowerCase()}`, bad: cmp.pct > 0 } : null} />
        <Big label="Guardado" value={m.saved} pct={(Math.max(0, m.saved) / max) * 100} color={S3} note={m.received > 0 && m.saved > 0 ? { text: `${Math.round((m.saved / m.received) * 100)}% do que entrou`, bad: false } : null} />
        <div className={cn('fin-mopen-left', left < 0 && 'is-bad')}>
          <small>Sobrou no mês</small>
          <b>{signed(left)}</b>
          <span>entrou − consumo − guardado</span>
        </div>
      </div>
      <div className="fin-mopen-detail">
        <dl>
          <dt>O que saiu</dt>
          <Line label="Despesas fixas pagas" value={m.fixedPaid} />
          <Line label="Despesas variáveis" value={m.variable} />
          {top && <Line label={`Maior categoria: ${top.cat.name}`} value={top.amount} muted />}
          {m.fixedDuePending > 0 && <Line label="Contas do mês ainda em aberto" value={m.fixedDuePending} muted />}
        </dl>
        <dl>
          <dt>O que foi guardado</dt>
          <Line label="Para a reserva" value={m.toReserve} />
          <Line label="Aportes" value={m.invested} />
          <Line label="Retiradas da reserva" value={m.fromReserve} muted />
          <Line label="Resgates" value={m.redeemed} muted />
        </dl>
        <dl>
          <dt>{current ? 'Até hoje' : 'No fim do mês'}</dt>
          <Line label="Saldo disponível" value={m.closingBalance} />
          <Line label="Reserva" value={m.reserveEnd} />
          <Line label="Investimentos" value={m.investEnd} />
          <Line label="Patrimônio" value={m.netWorthEnd} strong />
        </dl>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="fin-shortcut" onClick={onPick}>
          Ver o mês na Visão geral
        </button>
        <Link to="/pilares/financas/despesas-variaveis" className="fin-shortcut">
          Ver os gastos
        </Link>
      </div>
    </section>
  )
}
function Big({ label, value, pct, color, note }: { label: string; value: number; pct: number; color: string; note?: { text: string; bad: boolean } | null }) {
  return (
    <div className="fin-big">
      <small>{label}</small>
      <b>{fmtBRL(value)}</b>
      <span className="fin-big-bar" aria-hidden>
        <i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
      </span>
      {note && <span className={cn('fin-big-note', note.bad ? 'is-bad' : 'is-good')}>{note.text}</span>}
    </div>
  )
}
function Line({ label, value, muted, strong }: { label: string; value: number; muted?: boolean; strong?: boolean }) {
  return (
    <dd className={cn(muted && 'is-muted', strong && 'is-strong')}>
      <span>{label}</span>
      <span>{fmtBRL(value)}</span>
    </dd>
  )
}

/** A tabela completa (como antes), para quem quer ver tudo de uma vez. */
function ClosingTable({ list, onPick }: { list: MonthSummary[]; onPick: (ym: YM) => void }) {
  const cols: { key: keyof MonthSummary; label: string; total?: boolean }[] = [
    { key: 'openingBalance', label: 'Saldo inicial' },
    { key: 'received', label: 'Entradas', total: true },
    { key: 'fixedPaid', label: 'Fixas pagas', total: true },
    { key: 'variable', label: 'Variáveis', total: true },
    { key: 'consumption', label: 'Consumo', total: true },
    { key: 'toReserve', label: 'Para a reserva', total: true },
    { key: 'invested', label: 'Aportes', total: true },
    { key: 'fromReserve', label: 'Retiradas', total: true },
    { key: 'redeemed', label: 'Resgates', total: true },
    { key: 'saved', label: 'Guardado', total: true },
    { key: 'closingBalance', label: 'Saldo final' },
    { key: 'netWorthEnd', label: 'Patrimônio' },
  ]
  const first = list[0]!
  const last = list[list.length - 1]!
  return (
    <div className="card fin-table-wrap">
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
            <th scope="row">Ano de {first.ym.slice(0, 4)}</th>
            {cols.map((c) => (
              <td key={c.key}>{fmtBRL(c.total ? tot(list, c.key) : c.key === 'openingBalance' ? first.openingBalance : (last[c.key] as number))}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function YearCompare({ y, a, b }: { y: string; a: MonthSummary[]; b: MonthSummary[] }) {
  const prev = String(Number(y) - 1)
  const series = [
    { key: y, label: y, color: S1, values: [tot(a, 'received'), tot(a, 'consumption'), tot(a, 'saved')] },
    { key: prev, label: prev, color: S2, values: [tot(b, 'received'), tot(b, 'consumption'), tot(b, 'saved')] },
  ]
  const labels = ['Entrou', 'Consumo', 'Guardado']
  return (
    <ChartBox title={`${y} × ${prev}`} sub={`Totais dos meses registrados (${a.length} e ${b.length})`} legend={<Legend series={series} />} table={{ head: ['', y, prev], rows: labels.map((l, i) => [l, fmtBRL(series[0]!.values[i]!), fmtBRL(series[1]!.values[i]!)]) }}>
      <BarsChart labels={labels} series={series} />
    </ChartBox>
  )
}
