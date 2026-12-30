import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { TrendingUp, ShoppingBag, ReceiptText, Wallet, ArrowDownLeft, ArrowUpRight, Check, LineChart, Pencil, Undo2 } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useUpdate } from '@/data/hooks'
import { billStatus, BILL_STATUS_LABEL, fmtBRL, incomeStatus, monthLabel, INCOME_STATUS_LABEL, investStateAt, describeFrequency } from '@/domain/finance'
import { relativeDay, todayISO } from '@/lib/format'
import { useOpenItem } from '../item/useOpenItem'
import { FavStar } from '../common/FavStar'
import { ItemBadge, ItemBody, ItemHero, ItemPage, Panel, Props, useGoBack } from '../item/ItemShell'
import { useInPeek, useInSide } from '../item/peek'
import { BillDialog, ExpenseDialog, IncomeDialog, InvestMoveDialog, InvestmentDialog } from './dialogs'
import { brDate } from './shared'
import { catOf } from './ui'
import { useFinData, useFinSettings } from './useFinance'
import type { FinInvestMoveKind } from '@/domain/entities'

/*
 * Finanças (22/12): entradas, contas fixas, gastos e investimentos também abrem para ver (paginazinha, lateral ou página grande);
 * “Editar” abre a mesma janela de antes. Antes, tocar abria direto o editar.
 */

const COLOR = 'var(--v-pillar-financas)'
const PATH = { entrada: '/pilares/financas/entradas', conta: '/pilares/financas/despesas-fixas', gasto: '/pilares/financas/despesas-variaveis', investimento: '/pilares/financas/investimentos-e-reservas' } as const

function useBack(kind: keyof typeof PATH) {
  const navigate = useNavigate()
  return useGoBack(() => navigate({ to: PATH[kind] } as never))
}

function Missing({ kind, loading, back }: { kind: string; loading: boolean; back: () => void }) {
  return (
    <ItemPage color={COLOR} label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Sistema.'} />
    </ItemPage>
  )
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" variant="secondary" onClick={onClick} data-edit>
      <Pencil /> Editar
    </Button>
  )
}

/** As outras vezes da mesma conta, entrada ou gasto (28/12): dá para comparar os valores. */
function PastList({ rows, tipo }: { rows: { id: string; date: string; amount: number; note: string }[]; tipo: 'conta' | 'entrada' | 'gasto' }) {
  const open = useOpenItem()
  if (!rows.length) return null
  return (
    <Panel title="Outras vezes">
      <ul className="fin-past">
        {rows.slice(0, 12).map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => open(tipo, r.id)}>
              <span>{brDate(r.date)}</span>
              <small>{r.note}</small>
              <b>{fmtBRL(r.amount)}</b>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function IncomeItemPage({ id }: { id: string }) {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const update = useUpdate('fin_incomes')
  const back = useBack('entrada')
  const peek = useInPeek()
  const side = useInSide()
  const [editing, setEditing] = useState(false)
  const today = todayISO()
  const i = data.incomes.find((x) => x.id === id && !x.deletedAt)
  if (!i) return <Missing kind="Finanças · Entrada" loading={loading} back={back} />
  const c = catOf(settings, 'entrada', i.category)
  const st = incomeStatus(i, today)
  const rec = i.recurrenceId ? data.recurrences.find((r) => r.id === i.recurrenceId) : undefined
  const facts = [
    { k: 'Valor', v: fmtBRL(i.amount) },
    { k: 'Status', v: INCOME_STATUS_LABEL[st] },
    { k: i.status === 'recebido' ? 'Recebido em' : 'Previsto para', v: brDate(i.status === 'recebido' ? i.receivedDate : i.expectedDate) },
  ]
  const past = data.incomes.filter((x) => !x.deletedAt && x.id !== i.id && (i.recurrenceId ? x.recurrenceId === i.recurrenceId : x.description.toLowerCase() === i.description.toLowerCase())).sort((x, y) => y.expectedDate.localeCompare(x.expectedDate))
  const rows = [...facts, { k: 'Quando', v: i.status === 'recebido' ? null : relativeDay(i.expectedDate, today) }, { k: 'Categoria', v: i.category ? c.name : null }, { k: 'Origem', v: i.source ?? null }, { k: 'Tipo', v: i.incomeType ?? null }, { k: 'Repete', v: rec ? describeFrequency(rec) : null }]
  return (
    <ItemPage color={c.color} label={`Entrada: ${i.description}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind="Finanças · Entrada"
        title={i.description}
        subtitle={i.category ? c.name : undefined}
        media={<ItemBadge><Wallet /></ItemBadge>}
        facts={facts}
        peekInfo={{ facts: rows, text: i.notes }}
        actions={
          <>
            <EditButton onClick={() => setEditing(true)} />
            {i.status !== 'recebido' ? (
              <Button size="sm" onClick={() => update.mutate({ id: i.id, patch: { status: 'recebido', receivedDate: today } })}>
                <Check /> Recebi
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: i.id, patch: { status: 'previsto', receivedDate: null } })}>
                <Undo2 /> Ainda não recebi
              </Button>
            )}
            <FavStar on={!!i.favorite} label={i.description} onChange={(v) => update.mutate({ id: i.id, patch: { favorite: v } })} />
          </>
        }
      />
      {!peek && <ItemBody main={<>{!side && <Panel title="Detalhes"><Props rows={rows.filter((r) => r.v)} />{i.notes && <p className="m-0 mt-3 whitespace-pre-line text-sm">{i.notes}</p>}</Panel>}<PastList rows={past.map((x) => ({ id: x.id, date: x.expectedDate, amount: x.amount, note: INCOME_STATUS_LABEL[incomeStatus(x, today)] }))} tipo="entrada" /></>} />}
      <IncomeDialog open={editing} income={i} onClose={() => setEditing(false)} />
    </ItemPage>
  )
}

export function BillItemPage({ id }: { id: string }) {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const update = useUpdate('fin_bills')
  const navigate = useNavigate()
  const back = useBack('conta')
  const peek = useInPeek()
  const side = useInSide()
  const [editing, setEditing] = useState(false)
  const today = todayISO()
  const b = data.bills.find((x) => x.id === id && !x.deletedAt)
  if (!b) return <Missing kind="Finanças · Conta fixa" loading={loading} back={back} />
  const c = catOf(settings, 'fixa', b.category)
  const st = billStatus(b, today)
  const rec = b.recurrenceId ? data.recurrences.find((r) => r.id === b.recurrenceId) : undefined
  const facts = [
    { k: 'Valor', v: fmtBRL(b.amount) },
    { k: 'Status', v: BILL_STATUS_LABEL[st] },
    { k: 'Vencimento', v: brDate(b.dueDate) },
  ]
  const past = data.bills.filter((x) => !x.deletedAt && x.id !== b.id && (b.recurrenceId ? x.recurrenceId === b.recurrenceId : x.name.toLowerCase() === b.name.toLowerCase())).sort((x, y) => y.dueDate.localeCompare(x.dueDate))
  const lastPaid = past.find((x) => x.status === 'paga')
  const rows = [...facts, { k: 'Quando', v: b.status === 'paga' ? null : relativeDay(b.dueDate, today) }, { k: 'Da última vez', v: lastPaid ? `${fmtBRL(lastPaid.amount)} em ${brDate(lastPaid.dueDate)}` : null }, { k: 'Paga em', v: b.paidDate ? brDate(b.paidDate) : null }, { k: 'Categoria', v: b.category ? c.name : null }, { k: 'Forma', v: b.paymentMethod ?? null }, { k: 'Repete', v: rec ? describeFrequency(rec) : null }]
  return (
    <ItemPage color={c.color} label={`${b.cardId ? 'Fatura' : 'Conta fixa'}: ${b.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={b.cardId ? 'Finanças · Fatura do cartão' : 'Finanças · Conta fixa'}
        title={b.name}
        subtitle={b.category ? c.name : undefined}
        media={<ItemBadge><ReceiptText /></ItemBadge>}
        facts={facts}
        peekInfo={{ facts: rows, text: b.notes }}
        actions={
          <>
            {b.cardId ? (
              <Button size="sm" variant="secondary" onClick={() => void navigate({ to: '/pilares/financas/cartoes', search: { cartao: b.cardId, fatura: b.invoice } } as never)}>
                Ver as compras
              </Button>
            ) : (
              <EditButton onClick={() => setEditing(true)} />
            )}
            {b.status !== 'paga' ? (
              <Button size="sm" onClick={() => update.mutate({ id: b.id, patch: { status: 'paga', paidDate: today } })}>
                <Check /> Paguei
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: b.id, patch: { status: 'pendente', paidDate: null } })}>
                <Undo2 /> Desfazer pagamento
              </Button>
            )}
            <FavStar on={!!b.favorite} label={b.name} onChange={(v) => update.mutate({ id: b.id, patch: { favorite: v } })} />
          </>
        }
      />
      {!peek && <ItemBody main={<>{!side && <Panel title="Detalhes"><Props rows={rows.filter((r) => r.v)} />{b.notes && <p className="m-0 mt-3 whitespace-pre-line text-sm">{b.notes}</p>}</Panel>}<PastList rows={past.map((x) => ({ id: x.id, date: x.dueDate, amount: x.amount, note: BILL_STATUS_LABEL[billStatus(x, today)] }))} tipo="conta" /></>} />}
      <BillDialog open={editing} bill={b} onClose={() => setEditing(false)} />
    </ItemPage>
  )
}

export function ExpenseItemPage({ id }: { id: string }) {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const update = useUpdate('fin_expenses')
  const back = useBack('gasto')
  const peek = useInPeek()
  const side = useInSide()
  const [editing, setEditing] = useState(false)
  const e = data.expenses.find((x) => x.id === id && !x.deletedAt)
  if (!e) return <Missing kind="Finanças · Gasto" loading={loading} back={back} />
  const c = catOf(settings, 'variavel', e.category)
  const facts = [
    { k: 'Valor', v: fmtBRL(e.amount) },
    { k: 'Data', v: brDate(e.date) },
    { k: 'Categoria', v: e.category ? c.name : null },
  ]
  const same = data.expenses.filter((x) => !x.deletedAt && x.date.slice(0, 7) === e.date.slice(0, 7) && x.category === e.category)
  const past = data.expenses.filter((x) => !x.deletedAt && x.id !== e.id && (!e.purchaseId || x.purchaseId !== e.purchaseId) && x.description.toLowerCase() === e.description.toLowerCase()).sort((x, y) => y.date.localeCompare(x.date))
  const rows = [...facts, { k: 'Na categoria, no mês', v: same.length > 1 ? `${fmtBRL(same.reduce((t, x) => t + x.amount, 0))} em ${same.length} gastos` : null }, { k: 'Forma', v: e.paymentMethod ?? null }, { k: 'Parcela', v: (e.parcels ?? 1) > 1 ? `${e.parcel} de ${e.parcels}` : null }, { k: 'Fatura', v: e.invoice ? monthLabel(e.invoice) : null }, { k: 'Comprovante', v: e.receipt ? 'anexado' : null }]
  return (
    <ItemPage color={c.color} label={`Gasto: ${e.description}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind="Finanças · Gasto"
        title={e.description}
        subtitle={e.category ? c.name : undefined}
        media={<ItemBadge><ShoppingBag /></ItemBadge>}
        facts={facts}
        peekInfo={{ facts: rows, text: e.notes }}
        actions={
          <>
            <EditButton onClick={() => setEditing(true)} />
            <FavStar on={!!e.favorite} label={e.description} onChange={(v) => update.mutate({ id: e.id, patch: { favorite: v } })} />
          </>
        }
      />
      {!peek && <ItemBody main={<>{!side && <Panel title="Detalhes"><Props rows={rows.filter((r) => r.v)} />{e.notes && <p className="m-0 mt-3 whitespace-pre-line text-sm">{e.notes}</p>}</Panel>}<PastList rows={past.map((x) => ({ id: x.id, date: x.date, amount: x.amount, note: c.name }))} tipo="gasto" /></>} />}
      <ExpenseDialog open={editing} expense={e} onClose={() => setEditing(false)} />
    </ItemPage>
  )
}

export function InvestmentItemPage({ id }: { id: string }) {
  const { data, loading } = useFinData()
  const { settings } = useFinSettings()
  const back = useBack('investimento')
  const peek = useInPeek()
  const [editing, setEditing] = useState(false)
  const [move, setMove] = useState<FinInvestMoveKind | null>(null)
  const inv = data.investments.find((x) => x.id === id && !x.deletedAt)
  if (!inv) return <Missing kind="Finanças · Investimento" loading={loading} back={back} />
  const c = catOf(settings, 'investimento', inv.category)
  const st = investStateAt(inv, data.investMoves, todayISO())
  const pct = st.pct != null ? ` (${st.pct >= 0 ? '+' : ''}${st.pct.toFixed(2).replace('.', ',')}%)` : ''
  const facts = [
    { k: 'Valor atual', v: fmtBRL(st.current) },
    { k: 'Aportado', v: fmtBRL(st.invested) },
    { k: st.gain >= 0 ? 'Rendeu' : 'Perdeu', v: `${fmtBRL(st.gain)}${pct}` },
  ]
  const rows = [...facts, { k: 'Tipo', v: inv.category ? c.name : null }, { k: 'Onde', v: inv.institution ?? null }, { k: 'Rentabilidade', v: inv.rate ?? null }, { k: 'Valor informado em', v: st.valueDate ? brDate(st.valueDate) : null }]
  const moves = data.investMoves.filter((m) => m.investmentId === inv.id && !m.deletedAt).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <ItemPage color={c.color} label={`Investimento: ${inv.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind="Finanças · Investimento"
        title={inv.name}
        subtitle={[inv.category ? c.name : null, inv.institution].filter(Boolean).join(' · ') || undefined}
        media={<ItemBadge><TrendingUp /></ItemBadge>}
        facts={facts}
        peekInfo={{ facts: rows, text: inv.notes }}
        actions={
          <>
            <EditButton onClick={() => setEditing(true)} />
            <Button size="sm" onClick={() => setMove('aporte')}>
              <ArrowDownLeft /> Aportar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMove('resgate')}>
              <ArrowUpRight /> Resgatar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMove('valor')}>
              <LineChart /> Atualizar valor
            </Button>
          </>
        }
      />
      {!peek && (
        <ItemBody
          main={
            <Panel title="Movimentações" count={moves.length}>
              {moves.length ? (
                <ul className="fin-soon">
                  {moves.map((m) => (
                    <li key={m.id}>
                      <span className="fin-soon-main">
                        <b>{m.kind === 'aporte' ? 'Aporte' : m.kind === 'resgate' ? 'Resgate' : 'Valor informado'}</b>
                        <small>{brDate(m.date)}</small>
                      </span>
                      <b>{fmtBRL(m.amount)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-sm text-muted">Nenhuma movimentação ainda.</p>
              )}
            </Panel>
          }
          side={<Panel title="Detalhes"><Props rows={rows.filter((r) => r.v)} /></Panel>}
        />
      )}
      <InvestmentDialog open={editing} investment={inv} onClose={() => setEditing(false)} />
      <InvestMoveDialog open={!!move} investment={inv} move={null} kind={move ?? undefined} onClose={() => setMove(null)} />
    </ItemPage>
  )
}
