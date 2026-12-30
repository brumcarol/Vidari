import { guessTripCat } from '@/domain/central'
import { TripPills, useTripMoney } from '../trips/tripMoney'
import { purchaseRows } from '@/domain/credit-card'
import { useCardBuy, useCardChoice } from './cardBuy'
import { usualExpenses } from '@/domain/usual'
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import type { FinBill, FinExpense, FinIncome, FinInvestment, FinInvestmentMove, FinInvestMoveKind, FinRecurrence, FinReserve, FinReserveMove, FinReserveMoveKind } from '@/domain/entities'
import { catTree, catsOf, describeFrequency, fmtBRL, INCOME_TYPES, moneyInput, occurrenceId, parseMoney, sum, type FinSettings } from '@/domain/finance'
import { todayISO } from '@/lib/format'
import { PhotoField } from '../explore/PhotoField'
import { CatSelect, DeleteButton, MethodSelect, MoneyField } from './ui'
import { useFinSettings, useSeriesEdit } from './useFinance'
import { FlowAnother, useCreateFlow } from '../common/createFlow'

/**
 * As janelas de criar e editar das Finanças. Tudo grava nas coleções de sempre (fila de gravação, Lixeira com Desfazer).
 * Regra das séries: mudar o valor/nome/categoria de um vencimento pode valer "só para este" ou "para este e os próximos
 * ainda abertos"; mudar a repetição começa uma série nova a partir desta data. Pagos e recebidos nunca mudam sozinhos.
 */
const ACCENT = 'var(--v-pillar-financas)'
const Err = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
      {text}
    </p>
  ) : null

/* ---------- repetição ---------- */

type Repeat = { frequency: FinRecurrence['frequency'] | 'nao'; every: number; unit: FinRecurrence['unit']; endDate: string }
const noRepeat = (frequency: Repeat['frequency'] = 'nao'): Repeat => ({ frequency, every: 1, unit: 'mes', endDate: '' })
const repeatOf = (r: FinRecurrence | null | undefined): Repeat => (r ? { frequency: r.frequency, every: r.every, unit: r.unit, endDate: r.endDate ?? '' } : noRepeat())
const sameRule = (a: Repeat, r: FinRecurrence) => a.frequency === r.frequency && (a.frequency !== 'personalizada' || (a.every === r.every && a.unit === r.unit))
function RepeatFields({ value, onChange, allowNone = true }: { value: Repeat; onChange: (r: Repeat) => void; allowNone?: boolean }) {
  return (
    <div className="grid gap-3 tablet:grid-cols-2">
      <SelectField
        label="Repetir"
        value={value.frequency}
        onChange={(e) => onChange({ ...value, frequency: e.target.value as Repeat['frequency'] })}
        options={[...(allowNone ? [{ value: 'nao', label: 'Não repete' }] : []), { value: 'semanal', label: 'Toda semana' }, { value: 'mensal', label: 'Todo mês' }, { value: 'anual', label: 'Todo ano' }, { value: 'personalizada', label: 'Personalizada' }]}
      />
      {value.frequency !== 'nao' && <TextField label="Termina em (opcional)" type="date" value={value.endDate} onChange={(e) => onChange({ ...value, endDate: e.target.value })} />}
      {value.frequency === 'personalizada' && (
        <div className="flex items-end gap-2 tablet:col-span-2">
          <TextField label="A cada" type="number" min={1} max={365} value={String(value.every)} onChange={(e) => onChange({ ...value, every: Math.max(1, Math.min(365, Number(e.target.value) || 1)) })} className="w-28" />
          <SelectField label="Unidade" value={value.unit} onChange={(e) => onChange({ ...value, unit: e.target.value as Repeat['unit'] })} options={[{ value: 'dia', label: 'dias' }, { value: 'semana', label: 'semanas' }, { value: 'mes', label: 'meses' }, { value: 'ano', label: 'anos' }]} className="flex-1" />
        </div>
      )}
    </div>
  )
}
type Scope = 'este' | 'proximos'
function ScopeChoice({ value, onChange, what }: { value: Scope; onChange: (s: Scope) => void; what: string }) {
  return (
    <fieldset className="fin-fieldset">
      <legend>Esta mudança vale para</legend>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="chip chip-sm" aria-pressed={value === 'este'} onClick={() => onChange('este')}>
          Só {what}
        </button>
        <button type="button" className="chip chip-sm" aria-pressed={value === 'proximos'} onClick={() => onChange('proximos')}>
          Este e os próximos em aberto
        </button>
      </div>
      <p className="mb-0 mt-1 text-xs text-muted">Os que já foram pagos ou recebidos nunca mudam.</p>
    </fieldset>
  )
}

/* ---------- entradas ---------- */

export function IncomeDialog({ open, income, onClose }: { open: boolean; income: FinIncome | null; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={income ? 'Editar entrada' : 'Nova entrada'} eyebrow="Finanças › Entradas" accent={ACCENT}>
      {open && <IncomeForm key={income?.id ?? 'nova'} income={income} onClose={onClose} />}
    </Dialog>
  )
}
function IncomeForm({ income, onClose }: { income: FinIncome | null; onClose: () => void }) {
  const flow = useCreateFlow()
  const { settings } = useFinSettings()
  const recs = useCollection('fin_recurrences').data ?? []
  const rec = income?.recurrenceId ? recs.find((r) => r.id === income.recurrenceId) : null
  const insert = useInsert('fin_incomes')
  const update = useUpdate('fin_incomes')
  const remove = useRemove('fin_incomes')
  const insertRec = useInsert('fin_recurrences')
  const series = useSeriesEdit()
  const today = todayISO()
  const [description, setDescription] = useState(income?.description ?? '')
  const [amount, setAmount] = useState(moneyInput(income?.amount))
  const [expected, setExpected] = useState(income?.expectedDate ?? today)
  const [received, setReceived] = useState(income?.status === 'recebido')
  const [receivedDate, setReceivedDate] = useState(income?.receivedDate ?? today)
  const [category, setCategory] = useState(income?.category ?? '')
  const [source, setSource] = useState(income?.source ?? '')
  const [type, setType] = useState(income?.incomeType ?? '')
  const [notes, setNotes] = useState(income?.notes ?? '')
  const [repeat, setRepeat] = useState<Repeat>(repeatOf(rec))
  const [scope, setScope] = useState<Scope>('este')
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const value = parseMoney(amount)
    if (!description.trim()) return setError('Escreva uma descrição.')
    if (value == null) return setError('Informe o valor, como 2.500,00.')
    if (!expected) return setError('Informe a data prevista.')
    if (received && !receivedDate) return setError('Informe a data em que recebeu.')
    if (repeat.endDate && repeat.endDate < expected) return setError('O término precisa ser depois da data prevista.')
    const fields = { description: description.trim(), amount: value, expectedDate: expected, status: received ? ('recebido' as const) : ('previsto' as const), receivedDate: received ? receivedDate : null, category: category || null, source: source.trim() || null, incomeType: type || null, notes: notes.trim() || null }
    const rule = { frequency: repeat.frequency === 'nao' ? ('mensal' as const) : repeat.frequency, every: repeat.every, unit: repeat.unit, endDate: repeat.endDate || null }
    if (!income) {
      if (repeat.frequency === 'nao') insert.mutate(fields)
      else {
        // a série nasce com a 1ª entrada já criada (com o que foi preenchido aqui); as próximas são criadas sozinhas
        const rid = insertRec.mutate({ kind: 'entrada', name: fields.description, amount: value, category: fields.category, source: fields.source, incomeType: fields.incomeType, notes: fields.notes, ...rule, startDate: expected, active: true, generatedUntil: expected, position: 0, paymentMethod: null })
        insert.mutate({ ...fields, id: occurrenceId(rid, expected), recurrenceId: rid, recurrenceDate: expected })
      }
      return flow.after(null, onClose, 'Entrada adicionada')
    }
    update.mutate({ id: income.id, patch: fields })
    if (rec && scope === 'proximos') {
      const from = income.recurrenceDate ?? income.expectedDate
      if (repeat.frequency === 'nao') series.reschedule(rec, addDay(from), { ...rec, ...rule, active: false, startDate: addDay(from) })
      else if (!sameRule(repeat, rec) || (repeat.endDate || null) !== (rec.endDate ?? null)) series.reschedule(rec, addDay(from), { kind: 'entrada', name: fields.description, amount: value, category: fields.category, source: fields.source, incomeType: fields.incomeType, notes: fields.notes, paymentMethod: null, ...rule, startDate: nextAfter(expected, rule), active: true, position: rec.position })
      else series.applyFrom(rec, from, { name: fields.description, amount: value, category: fields.category, source: fields.source, incomeType: fields.incomeType })
    } else if (!rec && repeat.frequency !== 'nao') {
      // uma entrada avulsa que passa a se repetir: vira a 1ª da série
      const rid = insertRec.mutate({ kind: 'entrada', name: fields.description, amount: value, category: fields.category, source: fields.source, incomeType: fields.incomeType, notes: fields.notes, ...rule, startDate: expected, active: true, generatedUntil: expected, position: 0, paymentMethod: null })
      update.mutate({ id: income.id, patch: { recurrenceId: rid, recurrenceDate: expected } })
    }
    onClose()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Descrição" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} autoFocus={!income} required />
      <div className="grid gap-3 tablet:grid-cols-2">
        <MoneyField label="Valor" value={amount} onChange={setAmount} required />
        <TextField label="Data prevista" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} required />
      </div>
      <fieldset className="fin-fieldset">
        <legend>Status</legend>
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" className="chip chip-sm" aria-pressed={!received} onClick={() => setReceived(false)}>
            Previsto
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={received} onClick={() => setReceived(true)}>
            Recebido
          </button>
          {received && <TextField label="Data em que recebeu" type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} className="ml-auto" />}
        </div>
        <p className="mb-0 mt-1 text-xs text-muted">Só o que foi recebido entra no saldo disponível. Previsto com a data passada aparece como atrasado.</p>
      </fieldset>
      <div className="grid gap-3 tablet:grid-cols-2">
        <CatSelect label="Categoria" kind="entrada" settings={settings} value={category} onChange={setCategory} />
        <SelectField label="Tipo" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: '', label: '—' }, ...INCOME_TYPES.map((t) => ({ value: t, label: t })), ...(type && !INCOME_TYPES.includes(type) ? [{ value: type, label: type }] : [])]} />
      </div>
      <TextField label="Origem (de quem ou de onde vem)" value={source} maxLength={120} onChange={(e) => setSource(e.target.value)} />
      {rec && <ScopeChoice value={scope} onChange={setScope} what="esta entrada" />}
      {(!rec || scope === 'proximos') && <RepeatFields value={repeat} onChange={setRepeat} />}
      {rec && scope === 'este' && <p className="m-0 text-xs text-muted">Repete: {describeFrequency(rec)}. Para mudar a repetição, escolha “Este e os próximos”.</p>}
      <TextArea label="Observações" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      <Err text={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {income && <DeleteButton label="Excluir entrada" onDelete={() => (remove.mutate(income, 'Entrada excluída'), onClose())} />}
        {!income && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">{income ? 'Salvar' : 'Adicionar entrada'}</Button>
      </div>
    </form>
  )
}
const addDay = (iso: string) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + 1)).toISOString().slice(0, 10)
/** A série nova começa no próximo vencimento depois deste (este fica como está). */
function nextAfter(iso: string, rule: { frequency: FinRecurrence['frequency']; every: number; unit: FinRecurrence['unit'] }) {
  const n = rule.frequency === 'personalizada' ? rule.every : 1
  const unit = rule.frequency === 'semanal' ? 'semana' : rule.frequency === 'mensal' ? 'mes' : rule.frequency === 'anual' ? 'ano' : rule.unit
  if (unit === 'dia') return addDays(iso, n)
  if (unit === 'semana') return addDays(iso, 7 * n)
  const months = unit === 'ano' ? 12 * n : n
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const t = y * 12 + (m - 1) + months
  const yy = Math.floor(t / 12)
  const mm = (t % 12) + 1
  const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate()
  return `${yy}-${String(mm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}
const addDays = (iso: string, n: number) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10)

/* ---------- despesas fixas ---------- */

export function BillDialog({ open, bill, onClose }: { open: boolean; bill: FinBill | null; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={bill ? 'Editar conta' : 'Nova despesa fixa'} eyebrow="Finanças › Despesas fixas" accent={ACCENT}>
      {open && <BillForm key={bill?.id ?? 'nova'} bill={bill} onClose={onClose} />}
    </Dialog>
  )
}
function BillForm({ bill, onClose }: { bill: FinBill | null; onClose: () => void }) {
  const flow = useCreateFlow()
  const { settings } = useFinSettings()
  const recs = useCollection('fin_recurrences').data ?? []
  const rec = bill?.recurrenceId ? recs.find((r) => r.id === bill.recurrenceId) : null
  const insert = useInsert('fin_bills')
  const update = useUpdate('fin_bills')
  const remove = useRemove('fin_bills')
  const insertRec = useInsert('fin_recurrences')
  const series = useSeriesEdit()
  const today = todayISO()
  const [name, setName] = useState(bill?.name ?? '')
  const [amount, setAmount] = useState(moneyInput(bill?.amount))
  const [due, setDue] = useState(bill?.dueDate ?? today)
  const [category, setCategory] = useState(bill?.category ?? '')
  const [method, setMethod] = useState(bill?.paymentMethod ?? '')
  const [paid, setPaid] = useState(bill?.status === 'paga')
  const [paidDate, setPaidDate] = useState(bill?.paidDate ?? today)
  const [notes, setNotes] = useState(bill?.notes ?? '')
  const [repeat, setRepeat] = useState<Repeat>(bill ? repeatOf(rec) : noRepeat('mensal'))
  const [scope, setScope] = useState<Scope>('este')
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const value = parseMoney(amount)
    if (!name.trim()) return setError('Dê um nome à conta.')
    if (value == null) return setError('Informe o valor, como 129,90.')
    if (!due) return setError('Informe o vencimento.')
    if (paid && !paidDate) return setError('Informe a data do pagamento.')
    if (repeat.endDate && repeat.endDate < due) return setError('O término precisa ser depois do vencimento.')
    const fields = { name: name.trim(), amount: value, dueDate: due, category: category || null, paymentMethod: method || null, status: paid ? ('paga' as const) : ('pendente' as const), paidDate: paid ? paidDate : null, notes: notes.trim() || null }
    const rule = { frequency: repeat.frequency === 'nao' ? ('mensal' as const) : repeat.frequency, every: repeat.every, unit: repeat.unit, endDate: repeat.endDate || null }
    const newRec = (start: string) => insertRec.mutate({ kind: 'fixa', name: fields.name, amount: value, category: fields.category, paymentMethod: fields.paymentMethod, notes: fields.notes, ...rule, startDate: start, active: true, generatedUntil: start, position: 0, source: null, incomeType: null })
    if (!bill) {
      if (repeat.frequency === 'nao') insert.mutate(fields)
      else {
        const rid = newRec(due)
        insert.mutate({ ...fields, id: occurrenceId(rid, due), recurrenceId: rid, recurrenceDate: due })
      }
      return flow.after(null, onClose, 'Conta adicionada')
    }
    update.mutate({ id: bill.id, patch: fields })
    if (rec && scope === 'proximos') {
      const from = bill.recurrenceDate ?? bill.dueDate
      if (repeat.frequency === 'nao') series.reschedule(rec, addDay(from), { ...rec, ...rule, active: false, startDate: addDay(from) })
      else if (!sameRule(repeat, rec) || (repeat.endDate || null) !== (rec.endDate ?? null)) series.reschedule(rec, addDay(from), { kind: 'fixa', name: fields.name, amount: value, category: fields.category, paymentMethod: fields.paymentMethod, notes: fields.notes, source: null, incomeType: null, ...rule, startDate: nextAfter(due, rule), active: true, position: rec.position })
      else series.applyFrom(rec, from, { name: fields.name, amount: value, category: fields.category, paymentMethod: fields.paymentMethod })
    } else if (!rec && repeat.frequency !== 'nao') {
      const rid = newRec(due)
      update.mutate({ id: bill.id, patch: { recurrenceId: rid, recurrenceDate: due } })
    }
    onClose()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} autoFocus={!bill} required />
      <div className="grid gap-3 tablet:grid-cols-2">
        <MoneyField label="Valor" value={amount} onChange={setAmount} required />
        <TextField label="Vencimento" type="date" value={due} onChange={(e) => setDue(e.target.value)} required />
        <CatSelect label="Categoria" kind="fixa" settings={settings} value={category} onChange={setCategory} />
        <MethodSelect settings={settings} value={method} onChange={setMethod} />
      </div>
      {rec && <ScopeChoice value={scope} onChange={setScope} what="este vencimento" />}
      {(!rec || scope === 'proximos') && <RepeatFields value={repeat} onChange={setRepeat} />}
      {rec && scope === 'este' && <p className="m-0 text-xs text-muted">Repete: {describeFrequency(rec)}, desde {rec.startDate.split('-').reverse().join('/')}{rec.endDate ? ` até ${rec.endDate.split('-').reverse().join('/')}` : ''}.</p>}
      <fieldset className="fin-fieldset">
        <legend>Pagamento</legend>
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" className="chip chip-sm" aria-pressed={!paid} onClick={() => setPaid(false)}>
            Pendente
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={paid} onClick={() => setPaid(true)}>
            Paga
          </button>
          {paid && <TextField label="Data do pagamento" type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} className="ml-auto" />}
        </div>
        <p className="mb-0 mt-1 text-xs text-muted">Cada vencimento fica pendente até você marcar como paga. Só as pagas saem do saldo.</p>
      </fieldset>
      <TextArea label="Observações" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      <Err text={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {bill && <DeleteButton label="Excluir vencimento" onDelete={() => (remove.mutate(bill, 'Vencimento excluído'), onClose())} />}
        {!bill && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">{bill ? 'Salvar' : 'Adicionar conta'}</Button>
      </div>
    </form>
  )
}

/** A série de uma conta fixa ou entrada: pausar (não cria mais vencimentos) ou excluir. Os vencimentos já criados ficam. */
export function SeriesDialog({ open, rec, onClose }: { open: boolean; rec: FinRecurrence | null; onClose: () => void }) {
  const update = useUpdate('fin_recurrences')
  const remove = useRemove('fin_recurrences')
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={rec?.name ?? ''} eyebrow={rec?.kind === 'entrada' ? 'Entrada que se repete' : 'Conta fixa'} accent={ACCENT}>
      {rec && (
        <div className="flex flex-col gap-3">
          <dl className="fin-facts">
            <dt>Valor</dt>
            <dd>{fmtBRL(rec.amount)}</dd>
            <dt>Repete</dt>
            <dd>{describeFrequency(rec)}</dd>
            <dt>Desde</dt>
            <dd>{rec.startDate.split('-').reverse().join('/')}</dd>
            <dt>Até</dt>
            <dd>{rec.endDate ? rec.endDate.split('-').reverse().join('/') : 'sem data para terminar'}</dd>
            <dt>Situação</dt>
            <dd>{rec.active ? 'Ativa: os próximos são criados sozinhos' : 'Pausada: nenhum vencimento novo é criado'}</dd>
          </dl>
          <p className="m-0 text-sm text-muted">Para mudar o valor ou a repetição, edite um vencimento e escolha “Este e os próximos em aberto”.</p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <DeleteButton label="Excluir a série" onDelete={() => (remove.mutate(rec, 'Série excluída (os vencimentos já criados continuam)'), onClose())} />
            <Button variant="secondary" onClick={() => (update.mutate({ id: rec.id, patch: { active: !rec.active } }), onClose())}>
              {rec.active ? 'Pausar' : 'Voltar a repetir'}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

/* ---------- despesas variáveis ---------- */

/** Um gasto já preenchido, vindo de outra página (o preço de uma peça ou de um produto): ela confere e confirma. */
export type ExpenseSeed = { description: string; amount?: number | null; date?: string | null; category?: string | null; notes?: string | null; tripId?: string | null }

export function ExpenseDialog({ open, expense, onClose, defaultDate, seed, onSaved }: { open: boolean; expense: FinExpense | null; onClose: () => void; defaultDate?: string; seed?: ExpenseSeed; onSaved?: (id: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={expense ? 'Editar gasto' : seed ? 'Lançar como gasto' : 'Novo gasto'} eyebrow="Finanças › Despesas variáveis" accent={ACCENT}>
      {open && <ExpenseForm key={expense?.id ?? 'novo'} expense={expense} onClose={onClose} defaultDate={defaultDate} seed={seed} onSaved={onSaved} />}
    </Dialog>
  )
}
function ExpenseForm({ expense: given, onClose, defaultDate, seed, onSaved }: { expense: FinExpense | null; onClose: () => void; defaultDate?: string; seed?: ExpenseSeed; onSaved?: (id: string) => void }) {
  const { settings } = useFinSettings()
  const past = useCollection('fin_expenses').data
  const buy = useCardBuy()
  // uma parcela abre a compra inteira: mudar ou excluir vale para todas
  const [rows] = useState(() => (given?.cardId ? purchaseRows(past ?? [], given) : given ? [given] : []))
  const expense = given ? { ...(rows[0] ?? given), amount: sum(rows.map((r) => r.amount)) || given.amount } : null
  const [description, setDescription] = useState(expense?.description ?? seed?.description ?? '')
  const [amount, setAmount] = useState(moneyInput(expense?.amount ?? seed?.amount ?? undefined))
  const [date, setDate] = useState(expense?.date ?? seed?.date ?? defaultDate ?? todayISO())
  const [category, setCategory] = useState(expense?.category ?? seed?.category ?? '')
  const [method, setMethod] = useState(expense?.paymentMethod ?? '')
  const [notes, setNotes] = useState(expense?.notes ?? seed?.notes ?? '')
  const [receipt, setReceipt] = useState<string[]>(expense?.receipt ? [expense.receipt] : [])
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(0)
  const money = useTripMoney()
  const [tripId, setTripId] = useState(expense?.tripId ?? seed?.tripId ?? '')
  const [tripCat, setTripCat] = useState(expense?.tripCat ?? '')
  const trip = money.trips.find((t) => t.id === tripId) ?? null
  const card = useCardChoice(method, { cardId: expense?.cardId, parcels: expense?.parcels })
  const save = (again: boolean) => {
    const value = parseMoney(amount)
    if (!description.trim()) return setError('Escreva o que foi o gasto.')
    if (value == null) return setError('Informe o valor, como 35,90.')
    if (!date) return setError('Informe a data.')
    const fields = { description: description.trim(), amount: value, date, category: category || null, paymentMethod: method || null, notes: notes.trim() || null, receipt: receipt[0] ?? null, ...(tripId || expense?.tripId ? { tripId: tripId || null, tripCat: tripId ? tripCat || guessTripCat(description, trip?.costs ?? []) : null } : {}) }
    money.ensure(fields.category)
    // gravar sempre; o aviso para quem abriu (ex.: ligar a peça ao gasto) vem depois
    const id = buy.save(fields, card.choice, rows)
    if (!expense) onSaved?.(id)
    if (!again) return onClose()
    // registrar outro no mesmo dia: fica a data e a forma de pagamento
    setSaved(saved + 1)
    setDescription('')
    setAmount('')
    setNotes('')
    setReceipt([])
    setError(null)
  }
  // “o de sempre” (28/12): as categorias mais usadas primeiro e os gastos que se repetem num toque
  const [usual] = useState(() => usualExpenses(past ?? []))
  const rank = (id: string) => usual.cats.get(id) ?? 0
  const cats = catTree(catsOf(settings, 'variavel')).filter((t) => !t.depth).sort((a, b) => rank(b.cat.id) - rank(a.cat.id))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save(false)
      }}
      className="flex flex-col gap-3"
    >
      {saved > 0 && (
        <p className="m-0 text-sm font-semibold text-[color:var(--v-pillar-financas)]" role="status">
          {saved === 1 ? '1 gasto registrado.' : `${saved} gastos registrados.`} Pode registrar o próximo.
        </p>
      )}
      {!expense && !description && usual.top.length > 0 && (
        <div className="fin-quick-cats" role="group" aria-label="O de sempre">
          <small className="text-muted">O de sempre:</small>
          {usual.top.map((u) => (
            <button key={u.description} type="button" className="chip chip-sm" onClick={() => (setDescription(u.description), setCategory(u.category ?? ''), setMethod(u.paymentMethod ?? ''))}>
              {u.description}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-3 tablet:grid-cols-[minmax(0,1fr)_10rem]">
        <TextField label="Descrição" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} autoFocus required />
        <MoneyField label={card.choice && card.choice.parcels > 1 ? 'Valor total' : 'Valor'} value={amount} onChange={setAmount} required />
      </div>
      <div className="fin-quick-cats" role="group" aria-label="Categoria rápida">
        {cats.map(({ cat }) => (
          <button key={cat.id} type="button" className="chip chip-sm fin-cat-chip" style={{ '--c': cat.color } as React.CSSProperties} aria-pressed={category === cat.id} onClick={() => setCategory(category === cat.id ? '' : cat.id)}>
            <i aria-hidden />
            {cat.name}
          </button>
        ))}
      </div>
      <div className="grid gap-3 tablet:grid-cols-3">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        {/* as pílulas em cima já escolhem a categoria; a lista só aparece quando há subcategorias (30/12) */}
        {(catTree(catsOf(settings, 'variavel')).some((t) => t.depth > 0) || (!!category && !cats.some((t) => t.cat.id === category))) && <CatSelect label="Categoria" kind="variavel" settings={settings} value={category} onChange={setCategory} />}
        <MethodSelect settings={settings} value={method} onChange={setMethod} />
      </div>
      {card.fields && <div className="grid gap-3 tablet:grid-cols-3">{card.fields}</div>}
      {card.hint(parseMoney(amount), date)}
      <TripPills trips={money.trips} trip={trip} cat={tripCat || guessTripCat(description, trip?.costs ?? [])} onTrip={(id) => (setTripId(id), setTripCat(''), id && !category && setCategory(money.travel.id))} onCat={setTripCat} />
      <TextArea label="Observações" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      <PhotoField label="Comprovante (opcional)" value={receipt} onChange={(v) => setReceipt(v.slice(-1))} folder="financas" max={1} />
      <Err text={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {expense && <DeleteButton label={rows.length > 1 ? `Excluir a compra (${rows.length} parcelas)` : 'Excluir gasto'} onDelete={() => (buy.remove(rows), onClose())} />}
        <Button variant="secondary" onClick={onClose}>
          {saved ? 'Fechar' : 'Cancelar'}
        </Button>
        {!expense && !seed && (
          <Button variant="secondary" onClick={() => save(true)}>
            Salvar e registrar outro
          </Button>
        )}
        <Button type="submit">{expense ? 'Salvar' : 'Registrar gasto'}</Button>
      </div>
    </form>
  )
}

/* ---------- investimentos ---------- */

export function InvestmentDialog({ open, investment, onClose }: { open: boolean; investment: FinInvestment | null; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={investment ? 'Editar investimento' : 'Novo investimento'} eyebrow="Finanças › Investimentos" accent={ACCENT}>
      {open && <InvestmentForm key={investment?.id ?? 'novo'} investment={investment} onClose={onClose} />}
    </Dialog>
  )
}
function InvestmentForm({ investment, onClose }: { investment: FinInvestment | null; onClose: () => void }) {
  const { settings } = useFinSettings()
  const insert = useInsert('fin_investments')
  const update = useUpdate('fin_investments')
  const remove = useRemove('fin_investments')
  const insertMove = useInsert('fin_investment_moves')
  const [name, setName] = useState(investment?.name ?? '')
  const [category, setCategory] = useState(investment?.category ?? '')
  const [institution, setInstitution] = useState(investment?.institution ?? '')
  const [rate, setRate] = useState(investment?.rate ?? '')
  const [notes, setNotes] = useState(investment?.notes ?? '')
  const [links, setLinks] = useState(investment?.attachments ?? [])
  const [date, setDate] = useState(todayISO())
  const [amount, setAmount] = useState('')
  const [qty, setQty] = useState('')
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Dê um nome ao investimento.')
    const value = parseMoney(amount)
    if (amount.trim() && value == null) return setError('O valor do aporte precisa ser um valor, como 1.000,00.')
    const q = qty.trim() ? Number(qty.replace(',', '.')) : null
    if (q != null && (!Number.isFinite(q) || q < 0)) return setError('A quantidade precisa ser um número.')
    const bad = links.find((l) => l.url && !/^https?:\/\//i.test(l.url))
    if (bad) return setError('Os links precisam começar com http:// ou https://.')
    const fields = { name: name.trim(), category: category || null, institution: institution.trim() || null, rate: rate.trim() || null, notes: notes.trim() || null, attachments: links.filter((l) => l.url || l.label) }
    if (investment) update.mutate({ id: investment.id, patch: fields })
    else {
      const id = insert.mutate({ ...fields, archived: false, position: 0 })
      if (value) insertMove.mutate({ investmentId: id, kind: 'aporte', date, amount: value, quantity: q, notes: null })
    }
    onClose()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} autoFocus={!investment} required />
      <div className="grid gap-3 tablet:grid-cols-2">
        <CatSelect label="Tipo" kind="investimento" settings={settings} value={category} onChange={setCategory} />
        <TextField label="Instituição ou corretora" value={institution} maxLength={120} onChange={(e) => setInstitution(e.target.value)} />
      </div>
      <TextField label="Rentabilidade contratada (como está no contrato)" placeholder="ex.: 110% do CDI, IPCA + 6%" value={rate} maxLength={120} onChange={(e) => setRate(e.target.value)} />
      {!investment && (
        <fieldset className="fin-fieldset">
          <legend>Primeiro aporte (opcional)</legend>
          <div className="grid gap-3 tablet:grid-cols-3">
            <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <MoneyField label="Valor" value={amount} onChange={setAmount} />
            <TextField label="Quantidade (cotas, ações…)" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <p className="mb-0 mt-1 text-xs text-muted">O aporte sai do saldo disponível e entra no investimento (não é gasto).</p>
        </fieldset>
      )}
      <fieldset className="fin-fieldset">
        <legend>Anexos (links de notas, extratos, contratos)</legend>
        {links.map((l, i) => (
          <div key={l.id} className="mb-2 flex items-end gap-2">
            <TextField label="Nome" value={l.label} maxLength={120} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className="w-32" />
            <TextField label="Link" type="url" value={l.url} maxLength={2000} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} className="flex-1" />
            <button type="button" className="icon-btn-sm mb-2" aria-label="Tirar o anexo" onClick={() => setLinks(links.filter((_, j) => j !== i))}>
              <Trash2 aria-hidden />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="sm" onClick={() => setLinks([...links, { id: Math.random().toString(36).slice(2, 10), label: '', url: '' }])}>
          <Plus aria-hidden /> Anexo
        </Button>
      </fieldset>
      <TextArea label="Observações" value={notes} maxLength={4000} onChange={(e) => setNotes(e.target.value)} />
      <Err text={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {investment && <DeleteButton label="Excluir investimento" onDelete={() => (remove.mutate(investment, 'Investimento excluído'), onClose())} />}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">{investment ? 'Salvar' : 'Adicionar investimento'}</Button>
      </div>
    </form>
  )
}

const INV_MOVE_LABEL: Record<FinInvestMoveKind, string> = { aporte: 'Aporte', resgate: 'Resgate', valor: 'Atualizar o valor atual' }
export function InvestMoveDialog({ open, investment, move, kind, onClose }: { open: boolean; investment: FinInvestment | null; move: FinInvestmentMove | null; kind?: FinInvestMoveKind; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={move ? `Editar ${INV_MOVE_LABEL[move.kind].toLowerCase()}` : INV_MOVE_LABEL[kind ?? 'aporte']} eyebrow={investment?.name ?? 'Investimento'} accent={ACCENT}>
      {open && investment && <InvestMoveForm key={move?.id ?? kind} investment={investment} move={move} kind={move?.kind ?? kind ?? 'aporte'} onClose={onClose} />}
    </Dialog>
  )
}
function InvestMoveForm({ investment, move, kind: k0, onClose }: { investment: FinInvestment; move: FinInvestmentMove | null; kind: FinInvestMoveKind; onClose: () => void }) {
  const insert = useInsert('fin_investment_moves')
  const update = useUpdate('fin_investment_moves')
  const remove = useRemove('fin_investment_moves')
  const [kind, setKind] = useState<FinInvestMoveKind>(k0)
  const [date, setDate] = useState(move?.date ?? todayISO())
  const [amount, setAmount] = useState(moneyInput(move?.amount))
  const [qty, setQty] = useState(move?.quantity != null ? String(move.quantity).replace('.', ',') : '')
  const [notes, setNotes] = useState(move?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const value = parseMoney(amount)
    if (value == null) return setError('Informe o valor.')
    if (!date) return setError('Informe a data.')
    const q = qty.trim() ? Number(qty.replace(',', '.')) : null
    if (q != null && (!Number.isFinite(q) || q < 0)) return setError('A quantidade precisa ser um número.')
    const fields = { kind, date, amount: value, quantity: q, notes: notes.trim() || null }
    if (move) update.mutate({ id: move.id, patch: fields })
    else insert.mutate({ ...fields, investmentId: investment.id })
    onClose()
  }
  const HINT: Record<FinInvestMoveKind, string> = { aporte: 'Sai do saldo disponível e entra no investimento. Não é gasto.', resgate: 'Sai do investimento e volta para o saldo disponível.', valor: 'Quanto o investimento vale nesta data, como está no app do banco ou da corretora. Não mexe no saldo.' }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de movimentação">
        {(['aporte', 'resgate', 'valor'] as const).map((x) => (
          <button key={x} type="button" className="chip chip-sm" aria-pressed={kind === x} onClick={() => setKind(x)}>
            {x === 'valor' ? 'Valor atual' : INV_MOVE_LABEL[x]}
          </button>
        ))}
      </div>
      <p className="m-0 text-xs text-muted">{HINT[kind]}</p>
      <div className="grid gap-3 tablet:grid-cols-3">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        <MoneyField label={kind === 'valor' ? 'Valor atual' : 'Valor'} value={amount} onChange={setAmount} required autoFocus />
        {kind !== 'valor' && <TextField label="Quantidade (opcional)" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />}
      </div>
      <TextArea label="Observações" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      <Err text={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {move && <DeleteButton label="Excluir" onDelete={() => (remove.mutate(move, 'Movimentação excluída'), onClose())} />}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

/* ---------- reserva ---------- */

export function ReserveDialog({ open, reserve, onClose }: { open: boolean; reserve: FinReserve | null; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={reserve ? 'Configurar a reserva' : 'Nova reserva'} eyebrow="Finanças › Reserva de emergência" accent={ACCENT}>
      {open && <ReserveForm key={reserve?.id ?? 'nova'} reserve={reserve} onClose={onClose} />}
    </Dialog>
  )
}
function ReserveForm({ reserve, onClose }: { reserve: FinReserve | null; onClose: () => void }) {
  const { settings } = useFinSettings()
  const insert = useInsert('fin_reserves')
  const update = useUpdate('fin_reserves')
  const remove = useRemove('fin_reserves')
  const [name, setName] = useState(reserve?.name ?? 'Reserva de emergência')
  const [mode, setMode] = useState(reserve?.goalMode ?? 'manual')
  const [goal, setGoal] = useState(moneyInput(reserve?.goalAmount))
  const [months, setMonths] = useState(String(reserve?.months ?? 6))
  const [cats, setCats] = useState<string[]>(reserve?.essentialCategories ?? [])
  const [initial, setInitial] = useState(moneyInput(reserve?.initialAmount ?? null))
  const [location, setLocation] = useState(reserve?.location ?? '')
  const [start, setStart] = useState(reserve?.startDate ?? todayISO())
  const [notes, setNotes] = useState(reserve?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Dê um nome à reserva.')
    const g = parseMoney(goal)
    if (mode === 'manual' && goal.trim() && g == null) return setError('A meta precisa ser um valor.')
    const m = Number(months)
    if (mode === 'meses' && (!Number.isInteger(m) || m < 1 || m > 60)) return setError('Escolha de 1 a 60 meses.')
    if (mode === 'meses' && !cats.length) return setError('Escolha pelo menos uma categoria de despesa essencial.')
    const i = parseMoney(initial)
    if (initial.trim() && i == null) return setError('O valor inicial precisa ser um valor.')
    const fields = { name: name.trim(), goalMode: mode, goalAmount: mode === 'manual' ? g : (reserve?.goalAmount ?? null), months: mode === 'meses' ? m : (reserve?.months ?? null), essentialCategories: cats, initialAmount: i ?? 0, location: location.trim() || null, startDate: start || null, notes: notes.trim() || null }
    if (reserve) update.mutate({ id: reserve.id, patch: fields })
    else insert.mutate({ ...fields, position: 0 })
    onClose()
  }
  const toggle = (key: string) => setCats(cats.includes(key) ? cats.filter((x) => x !== key) : [...cats, key])
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} required />
      <fieldset className="fin-fieldset">
        <legend>Meta</legend>
        <div className="mb-2 flex flex-wrap gap-1.5">
          <button type="button" className="chip chip-sm" aria-pressed={mode === 'manual'} onClick={() => setMode('manual')}>
            Um valor
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={mode === 'meses'} onClick={() => setMode('meses')}>
            Meses de despesas essenciais
          </button>
        </div>
        {mode === 'manual' ? (
          <MoneyField label="Valor da meta" value={goal} onChange={setGoal} />
        ) : (
          <>
            <TextField label="Quantos meses" type="number" min={1} max={60} value={months} onChange={(e) => setMonths(e.target.value)} className="w-40" />
            <p className="mb-1 mt-2 text-xs text-muted">A meta é a média do que você gastou nessas categorias nos últimos 3 meses completos × os meses. Sem gastos registrados nelas, a meta fica “a calcular”.</p>
            <EssentialPicker settings={settings} value={cats} onToggle={toggle} />
          </>
        )}
        <p className="mb-0 mt-2 text-xs text-muted">Mudar a meta não apaga nenhuma movimentação.</p>
      </fieldset>
      <div className="grid gap-3 tablet:grid-cols-2">
        <MoneyField label="Valor que já estava guardado" value={initial} onChange={setInitial} />
        <TextField label="Data de início" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
      </div>
      <TextField label="Onde o dinheiro está guardado" value={location} maxLength={200} onChange={(e) => setLocation(e.target.value)} />
      <TextArea label="Observações" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      <Err text={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {reserve && <DeleteButton label="Excluir a reserva" onDelete={() => (remove.mutate(reserve, 'Reserva excluída'), onClose())} />}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">{reserve ? 'Salvar' : 'Criar reserva'}</Button>
      </div>
    </form>
  )
}
function EssentialPicker({ settings, value, onToggle }: { settings: FinSettings; value: string[]; onToggle: (key: string) => void }) {
  return (
    <div className="grid gap-2 tablet:grid-cols-2">
      {(['fixa', 'variavel'] as const).map((k) => (
        <div key={k}>
          <p className="mb-1 mt-0 text-xs font-semibold text-muted">{k === 'fixa' ? 'Despesas fixas' : 'Despesas variáveis'}</p>
          <div className="flex flex-wrap gap-1.5">
            {catTree(catsOf(settings, k))
              .filter((t) => !t.depth)
              .map(({ cat }) => (
                <button key={cat.id} type="button" className="chip chip-sm fin-cat-chip" style={{ '--c': cat.color } as React.CSSProperties} aria-pressed={value.includes(`${k}:${cat.id}`)} onClick={() => onToggle(`${k}:${cat.id}`)}>
                  <i aria-hidden />
                  {cat.name}
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  )
}

const RES_MOVE_LABEL: Record<FinReserveMoveKind, string> = { deposito: 'Depósito', retirada: 'Retirada', ajuste: 'Ajuste' }
export function ReserveMoveDialog({ open, reserve, move, kind, onClose }: { open: boolean; reserve: FinReserve | null; move: FinReserveMove | null; kind?: FinReserveMoveKind; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={move ? `Editar ${RES_MOVE_LABEL[move.kind].toLowerCase()}` : RES_MOVE_LABEL[kind ?? 'deposito']} eyebrow={reserve?.name ?? 'Reserva'} accent={ACCENT}>
      {open && reserve && <ReserveMoveForm key={move?.id ?? kind} reserve={reserve} move={move} kind={move?.kind ?? kind ?? 'deposito'} onClose={onClose} />}
    </Dialog>
  )
}
function ReserveMoveForm({ reserve, move, kind: k0, onClose }: { reserve: FinReserve; move: FinReserveMove | null; kind: FinReserveMoveKind; onClose: () => void }) {
  const insert = useInsert('fin_reserve_moves')
  const update = useUpdate('fin_reserve_moves')
  const remove = useRemove('fin_reserve_moves')
  const [kind, setKind] = useState<FinReserveMoveKind>(k0)
  const [date, setDate] = useState(move?.date ?? todayISO())
  const [amount, setAmount] = useState(moneyInput(move ? Math.abs(move.amount) : null))
  const [down, setDown] = useState(!!move && move.amount < 0)
  const [description, setDescription] = useState(move?.description ?? '')
  const [notes, setNotes] = useState(move?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const value = parseMoney(amount)
    if (value == null) return setError('Informe o valor.')
    if (!date) return setError('Informe a data.')
    const fields = { kind, date, amount: kind === 'ajuste' && down ? -value : value, description: description.trim() || null, notes: notes.trim() || null }
    if (move) update.mutate({ id: move.id, patch: fields })
    else insert.mutate({ ...fields, reserveId: reserve.id })
    onClose()
  }
  const HINT: Record<FinReserveMoveKind, string> = { deposito: 'Sai do saldo disponível e vai para a reserva. É uma transferência, não um gasto.', retirada: 'Sai da reserva e volta para o saldo disponível.', ajuste: 'Corrige o saldo da reserva (ex.: rendimento ou tarifa), sem mexer no saldo disponível.' }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de movimentação">
        {(['deposito', 'retirada', 'ajuste'] as const).map((x) => (
          <button key={x} type="button" className="chip chip-sm" aria-pressed={kind === x} onClick={() => setKind(x)}>
            {RES_MOVE_LABEL[x]}
          </button>
        ))}
      </div>
      <p className="m-0 text-xs text-muted">{HINT[kind]}</p>
      <div className="grid gap-3 tablet:grid-cols-2">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        <MoneyField label="Valor" value={amount} onChange={setAmount} required autoFocus />
      </div>
      {kind === 'ajuste' && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="O ajuste">
          <button type="button" className="chip chip-sm" aria-pressed={!down} onClick={() => setDown(false)}>
            Aumenta a reserva
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={down} onClick={() => setDown(true)}>
            Diminui a reserva
          </button>
        </div>
      )}
      <TextField label="Descrição" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} />
      <TextArea label="Observações" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      <Err text={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {move && <DeleteButton label="Excluir" onDelete={() => (remove.mutate(move, 'Movimentação excluída'), onClose())} />}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}
