import { useMemo, useState } from 'react'
import { ArrowDownLeft, Receipt, ShoppingBag } from 'lucide-react'
import { Checkbox } from '@/design-system/components'
import { useUpdate } from '@/data/hooks'
import { todayISO } from '@/lib/format'
import { availableAt, availableFlows, billStatus, fmtBRL, investTotalsAt, lastDay, monthLimits, monthSummary, reserveProgress, reservesTotalAt, ymOf } from '@/domain/finance'
import type { FinBill } from '@/domain/entities'
import { useFinData, useFinSettings } from '@/features/finance/useFinance'
import { BillDialog, ExpenseDialog, IncomeDialog } from '@/features/finance/dialogs'
import { brDate } from '@/features/finance/shared'
import { XBar, XCard, XEmpty } from './shared'

/**
 * Os blocos de Finanças na página inicial (escolhidos em 14/12: os cinco da prévia).
 * Todos os números vêm da mesma conta da página de Finanças (nada estimado).
 */

/** F1: o saldo de hoje e o que entrou, saiu e foi guardado no mês. */
export function SaldoMes() {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const today = todayISO()
  const flows = useMemo(() => availableFlows(data), [data])
  const m = useMemo(() => monthSummary(data, settings, ymOf(today), today, flows), [data, settings, today, flows])
  const available = availableAt(data, settings, today, flows)
  const empty = !data.incomes.length && !data.bills.length && !data.expenses.length && settings.startBalance == null
  return (
    <XCard page="financas" title="Saldo e o mês">
      {loading ? (
        <XEmpty>Carregando…</XEmpty>
      ) : empty ? (
        <XEmpty>Quando você informar o saldo de hoje em Finanças, ele aparece aqui com o resumo do mês.</XEmpty>
      ) : (
        <>
          <div className="flex flex-col">
            <small className="text-muted">saldo disponível hoje</small>
            <b className={available < 0 ? 'xf-big is-neg' : 'xf-big'}>{fmtBRL(available)}</b>
          </div>
          <dl className="xf-rows">
            <div>
              <dt>Entrou no mês</dt>
              <dd>{fmtBRL(m.received)}</dd>
            </div>
            <div>
              <dt>Saiu no mês</dt>
              <dd>{fmtBRL(m.consumption)}</dd>
            </div>
            <div>
              <dt>Guardado</dt>
              <dd>{fmtBRL(m.saved)}</dd>
            </div>
          </dl>
        </>
      )}
    </XCard>
  )
}

/** F2: as contas fixas que faltam pagar (as atrasadas primeiro); o check já marca como paga. */
export function ContasPagar() {
  const { data, loading } = useFinData()
  const update = useUpdate('fin_bills')
  const today = todayISO()
  const end = lastDay(ymOf(today))
  const open = data.bills.filter((b) => !b.deletedAt && b.status !== 'paga' && b.dueDate <= end).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const setPaid = (b: FinBill) => update.mutate({ id: b.id, patch: { status: 'paga', paidDate: today } })
  return (
    <XCard page="financas" title="Contas a pagar" to="/pilares/financas/despesas-fixas">
      {loading ? (
        <XEmpty>Carregando…</XEmpty>
      ) : !open.length ? (
        <XEmpty>Nenhuma conta para pagar neste mês.</XEmpty>
      ) : (
        <ul className="xb-list">
          {open.slice(0, 6).map((b) => {
            const late = billStatus(b, today) === 'atrasada'
            return (
              <li key={b.id} className="xf-bill">
                <Checkbox checked={false} onChange={(v) => v && setPaid(b)} label={`${b.name}: paga`} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{b.name}</b>
                  <small className={late ? 'xf-late' : 'text-muted'}>{late ? `venceu ${brDate(b.dueDate, true)}` : `vence ${brDate(b.dueDate, true)}`}</small>
                </span>
                <span className="fin-money">{fmtBRL(b.amount)}</span>
              </li>
            )
          })}
          {open.length > 6 && <small className="text-muted">e mais {open.length - 6}</small>}
        </ul>
      )}
    </XCard>
  )
}

/** F3: o gasto do mês nas categorias que têm limite (e o limite geral), com a barra de cada uma. */
export function GastosCategoria() {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const ym = ymOf(todayISO())
  const { general, cats } = useMemo(() => monthLimits(data, settings, ym), [data, settings, ym])
  const color = (level: string) => (level === 'acima' ? 'var(--fin-bad)' : level === 'perto' ? 'var(--fin-wait)' : 'var(--fin-s1)')
  const rows = [...(general ? [{ key: 'geral', name: 'Limite do mês', ...general }] : []), ...cats.map((c) => ({ key: c.cat.id, name: c.cat.name, ...c }))]
  return (
    <XCard page="financas" title="Gastos do mês" to="/pilares/financas/despesas-variaveis">
      {loading ? (
        <XEmpty>Carregando…</XEmpty>
      ) : !rows.length ? (
        <XEmpty>Quando você puser limites nas categorias de Despesas variáveis, o quanto já foi de cada uma aparece aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {rows.slice(0, 6).map((r) => (
            <li key={r.key} className="xb-barrow">
              <span className="flex items-baseline justify-between gap-2">
                <b className="truncate">{r.name}</b>
                <small className="whitespace-nowrap text-muted">
                  {fmtBRL(r.spent)} de {fmtBRL(r.limit)}
                </small>
              </span>
              <XBar pct={r.pct} color={color(r.level)} label={`${r.name}: ${Math.round(r.pct)}% do limite`} />
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

/** F4: registrar uma entrada, um gasto ou uma conta fixa sem sair da página inicial (os mesmos formulários de Finanças). */
export function RegistrarRapido() {
  const [open, setOpen] = useState<'entrada' | 'gasto' | 'fixa' | null>(null)
  return (
    <XCard page="financas" title="Registrar">
      <small className="text-muted">Abre o mesmo formulário de Finanças, sem sair daqui.</small>
      <div className="fin-shortcuts xf-reg" role="group" aria-label="Registrar em Finanças">
        <button type="button" className="fin-shortcut" onClick={() => setOpen('entrada')}>
          <ArrowDownLeft aria-hidden /> Entrada
        </button>
        <button type="button" className="fin-shortcut" onClick={() => setOpen('gasto')}>
          <ShoppingBag aria-hidden /> Gasto
        </button>
        <button type="button" className="fin-shortcut" onClick={() => setOpen('fixa')}>
          <Receipt aria-hidden /> Conta fixa
        </button>
      </div>
      <IncomeDialog open={open === 'entrada'} income={null} onClose={() => setOpen(null)} />
      <ExpenseDialog open={open === 'gasto'} expense={null} onClose={() => setOpen(null)} />
      <BillDialog open={open === 'fixa'} bill={null} onClose={() => setOpen(null)} />
    </XCard>
  )
}

/** F5: quanto está na reserva e nos investimentos, com o andamento da meta da reserva. */
export function ReservaInvestimentos() {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const today = todayISO()
  const reserve = reservesTotalAt(data, today)
  const inv = investTotalsAt(data, today)
  const reserves = data.reserves.filter((r) => !r.deletedAt)
  const goals = reserves.map((r) => ({ r, p: reserveProgress(r, data, settings, today) })).filter((x) => x.p.pct != null)
  return (
    <XCard page="financas" title="Reserva e investimentos" to="/pilares/financas/investimentos-e-reservas">
      {loading ? (
        <XEmpty>Carregando…</XEmpty>
      ) : !reserves.length && !data.investments.some((i) => !i.deletedAt) ? (
        <XEmpty>Quando você criar a reserva ou um investimento em Finanças, os valores aparecem aqui.</XEmpty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col">
              <small className="text-muted">Reserva</small>
              <b className="xf-mid">{fmtBRL(reserve)}</b>
            </div>
            <div className="flex flex-col">
              <small className="text-muted">Investido</small>
              <b className="xf-mid">{fmtBRL(inv.invested)}</b>
              {inv.current !== inv.invested && <small className="text-muted">valor atual {fmtBRL(inv.current)}</small>}
            </div>
          </div>
          {goals.slice(0, 2).map(({ r, p }) => (
            <div key={r.id} className="xb-barrow">
              <span className="flex items-baseline justify-between gap-2">
                <small className="truncate">meta: {r.name}</small>
                <small className="text-muted">{Math.round(p.pct!)}%</small>
              </span>
              <XBar pct={p.pct!} color="var(--fin-s3)" label={`Meta da reserva ${r.name}: ${Math.round(p.pct!)}%`} />
            </div>
          ))}
        </>
      )}
    </XCard>
  )
}
