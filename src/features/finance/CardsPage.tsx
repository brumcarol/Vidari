import { useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Check, ChevronLeft, ChevronRight, CreditCard, Pencil, Plus, Undo2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { Button, Dialog, SelectField, TextField } from '@/design-system/components'
import type { FinCard } from '@/domain/entities'
import { INVOICE_LABEL, invoiceBill, invoiceDue, invoiceId, invoiceOf, invoiceRows, invoiceState, invoiceTotal } from '@/domain/credit-card'
import { addMonthsYM, catById, catsOf, DEFAULT_METHODS, fmtBRL, methodsOf, monthName, parseMoney, ymOf } from '@/domain/finance'
import { guessExpenseCat } from '@/domain/quick-expense'
import { todayISO } from '@/lib/format'
import { fold } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { useOpenItem } from '../item/useOpenItem'
import { cardSentence, PARCELS, useCardBuy, useCards } from './cardBuy'
import { CatSelect, DeleteButton, FinEmpty, MoneyField } from './ui'
import { useFinData, useFinSettings } from './useFinance'

const COLORS = ['#5c4185', '#2f5d92', '#a3365f', '#2f6b52', '#8a4b2d', '#2f2f3d']

/** Finanças › Cartões (31/12): as compras em parcelas e a fatura de cada mês. Só o apelido do cartão, nunca o número. */
export function CardsPage() {
  const { data, loading } = useFinData()
  const cards = useCards()
  const all = useCollection('fin_cards').data ?? []
  const old = all.filter((c) => c.archived)
  const today = todayISO()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as { cartao?: string; fatura?: string }
  const update = useUpdate('fin_cards')
  const [editing, setEditing] = useState<FinCard | 'novo' | null>(null)
  const card = all.find((c) => c.id === search.cartao) ?? cards[0] ?? old[0]
  const go = (cartao: string, fatura?: string) => void navigate({ to: pageByKey('financas-cartoes')!.path, search: { cartao, ...(fatura ? { fatura } : {}) }, replace: true, resetScroll: false } as never)
  // abre na que falta pagar; sem nenhuma, na que está recebendo as compras de hoje
  const pending = card && data.bills.filter((b) => b.cardId === card.id && b.status !== 'paga').map((b) => b.invoice!).sort()[0]
  const invoice = card ? (search.fatura ?? pending ?? invoiceOf(card, today)) : ymOf(today)
  return (
    <>
      <PageHeader page={pageByKey('financas-cartoes')!} />
      <div className="fin-page mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !card ? (
          <FinEmpty title="Nenhum cartão ainda" actions={<Button onClick={() => setEditing('novo')}><Plus aria-hidden /> Cadastrar um cartão</Button>}>
            Ponha um apelido, o dia que fecha e o dia que vence. O número do cartão nunca é pedido nem guardado.
          </FinEmpty>
        ) : (
          <>
            <div className="cc-row" role="group" aria-label="Seus cartões">
              {cards.map((c) => (
                <span key={c.id} className="cc-wrap">
                  <button type="button" className="cc-card" style={{ '--c': c.color } as CSSProperties} aria-pressed={c.id === card.id} onClick={() => go(c.id)}>
                    <b>{c.name}</b>
                    <span>
                      fecha dia {c.closingDay}
                      <br />
                      vence dia {c.dueDay}
                    </span>
                  </button>
                  <button type="button" className="cc-edit" aria-label={`Editar o cartão ${c.name}`} onClick={() => setEditing(c)}>
                    <Pencil aria-hidden />
                  </button>
                </span>
              ))}
              <button type="button" className="cc-new" onClick={() => setEditing('novo')}>
                <Plus aria-hidden /> Cartão
              </button>
            </div>
            {old.length > 0 && (
              <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted">
                Que você não usa mais:
                {old.map((c) => (
                  <button key={c.id} type="button" className="chip chip-sm" aria-pressed={c.id === card.id} onClick={() => go(c.id)}>
                    {c.name}
                  </button>
                ))}
              </p>
            )}
            {card.archived && (
              <p className="m-0 flex flex-wrap items-center gap-3">
                <b>{card.name}</b>
                <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: card.id, patch: { archived: false } })}>
                  Voltar a usar
                </Button>
              </p>
            )}
            <div className="cc-two">
              <div className="flex flex-col gap-5">
                {!card.archived && <BuyForm key={card.id} card={card} onSaved={(date) => go(card.id, invoiceOf(card, date))} />}
                <NextInvoices card={card} onOpen={(i) => go(card.id, i)} />
              </div>
              <Invoice card={card} invoice={invoice} onGo={(i) => go(card.id, i)} />
            </div>
          </>
        )}
      </div>
      <CardDialog card={editing} onClose={() => setEditing(null)} onSaved={(id) => go(id)} />
    </>
  )
}

function BuyForm({ card, onSaved }: { card: FinCard; onSaved: (date: string) => void }) {
  const today = todayISO()
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const buy = useCardBuy()
  const [what, setWhat] = useState('')
  const [value, setValue] = useState('')
  const [times, setTimes] = useState('1')
  const [date, setDate] = useState(today)
  const [cat, setCat] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cats = catsOf(settings, 'variavel')
  const category = cat ?? (what.trim() ? guessExpenseCat({ where: null, what }, cats, data.expenses) : '')
  const amount = parseMoney(value)
  const save = () => {
    if (!what.trim()) return setError('Escreva o que você comprou.')
    if (!amount || amount <= 0) return setError('Informe o valor, como 35,90.')
    if (!date) return setError('Informe a data.')
    const method = [...methodsOf(settings), ...DEFAULT_METHODS].find((m) => fold(m).includes('credito')) ?? null
    buy.save({ description: what.trim(), amount, date, category: category || null, paymentMethod: method, notes: null, receipt: null }, { card, parcels: Number(times) })
    setWhat('')
    setValue('')
    setTimes('1')
    setCat(null)
    setError(null)
    onSaved(date)
  }
  return (
    <section className="card cc-box" aria-label="Anotar uma compra">
      <h2>Anotar uma compra</h2>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <TextField label="O quê" value={what} maxLength={200} placeholder="Ex.: cafeteira" onChange={(e) => setWhat(e.target.value)} />
          <MoneyField label="Valor total" value={value} onChange={setValue} />
          <SelectField label="Em quantas vezes" value={times} onChange={(e) => setTimes(e.target.value)} options={PARCELS} />
          <TextField label="Dia da compra" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <CatSelect label="Categoria" kind="variavel" settings={settings} value={category} onChange={setCat} />
        {date && <p className="m-0 text-sm text-muted">{cardSentence(card, amount, Number(times), date, today)}</p>}
        {error && (
          <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
            {error}
          </p>
        )}
        <Button type="submit" className="self-end">
          <Check aria-hidden /> Guardar
        </Button>
      </form>
    </section>
  )
}

function Invoice({ card, invoice, onGo }: { card: FinCard; invoice: string; onGo: (i: string) => void }) {
  const today = todayISO()
  const { data } = useFinData()
  const { settings } = useFinSettings()
  const insert = useInsert('fin_bills')
  const update = useUpdate('fin_bills')
  const openItem = useOpenItem()
  const rows = invoiceRows(data.expenses, card.id, invoice)
  const total = invoiceTotal(data.expenses, card.id, invoice)
  const bill = data.bills.find((b) => b.id === invoiceId(card.id, invoice))
  const state = invoiceState(card, invoice, bill, today)
  const paid = state === 'paga'
  const cats = catsOf(settings, 'variavel')
  const pay = () => {
    const patch = paid ? { status: 'pendente' as const, paidDate: null } : { status: 'paga' as const, paidDate: today }
    if (bill) update.mutate({ id: bill.id, patch })
    else insert.mutate({ ...invoiceBill(card, invoice, total), ...patch })
  }
  const year = invoice.slice(0, 4) === today.slice(0, 4) ? '' : ` de ${invoice.slice(0, 4)}`
  return (
    <section className="card cc-box" aria-label="Fatura">
      <div className="cc-month">
        <button type="button" aria-label="Fatura anterior" onClick={() => onGo(addMonthsYM(invoice, -1))}>
          <ChevronLeft aria-hidden />
        </button>
        <h2>
          Fatura de {monthName(invoice)}
          {year}
        </h2>
        <button type="button" aria-label="Próxima fatura" onClick={() => onGo(addMonthsYM(invoice, 1))}>
          <ChevronRight aria-hidden />
        </button>
      </div>
      <div className="cc-total">
        <div>
          <strong>{fmtBRL(total)}</strong>
          <small>
            {paid && bill?.paidDate ? `paga em ${Number(bill.paidDate.slice(8))} de ${monthName(bill.paidDate.slice(0, 7))}` : `vence em ${Number(invoiceDue(card, invoice).slice(8))} de ${monthName(invoice)}`}
          </small>
        </div>
        {(rows.length > 0 || paid) && <span className={`cc-tag is-${state}`}>{INVOICE_LABEL[state]}</span>}
      </div>
      {rows.length ? (
        <ul className="cc-lines">
          {rows.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => openItem('gasto', e.id)}>
                <span>
                  <b>{e.description}</b>
                  <small>{[e.category ? catById(cats, e.category).name : 'sem categoria', (e.parcels ?? 1) > 1 ? `parcela ${e.parcel} de ${e.parcels}` : null].filter(Boolean).join(' · ')}</small>
                </span>
                <b>{fmtBRL(e.amount)}</b>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 py-6 text-muted">Nenhuma compra nesta fatura.</p>
      )}
      {(rows.length > 0 || paid) && (
        <Button className="self-start" variant={paid ? 'secondary' : 'primary'} onClick={pay}>
          {paid ? <Undo2 aria-hidden /> : <Check aria-hidden />} {paid ? 'Desfazer pagamento' : 'Paguei esta fatura'}
        </Button>
      )}
      <p className="m-0 text-sm text-muted">O dinheiro sai do seu saldo só quando você paga a fatura. Nas categorias e nos limites, cada parcela conta no mês dela.</p>
    </section>
  )
}

function NextInvoices({ card, onOpen }: { card: FinCard; onOpen: (i: string) => void }) {
  const { data } = useFinData()
  const first = invoiceOf(card, todayISO())
  const list = Array.from({ length: 5 }, (_, i) => addMonthsYM(first, i)).map((i) => ({ i, v: invoiceTotal(data.expenses, card.id, i) }))
  const max = Math.max(1, ...list.map((x) => x.v))
  return (
    <section className="card cc-box" aria-label="As próximas faturas">
      <h2>As próximas faturas</h2>
      <div className="cc-bars">
        {list.map((x) => (
          <button key={x.i} type="button" onClick={() => onOpen(x.i)}>
            <span>{monthName(x.i)}</span>
            <i aria-hidden style={{ width: `${Math.max(2, (x.v / max) * 100)}%` }} />
            <b>{fmtBRL(x.v)}</b>
          </button>
        ))}
      </div>
      <p className="m-0 text-sm text-muted">Já com as parcelas que ainda vão vir.</p>
    </section>
  )
}

function CardDialog({ card, onClose, onSaved }: { card: FinCard | 'novo' | null; onClose: () => void; onSaved: (id: string) => void }) {
  return (
    <Dialog open={!!card} onOpenChange={(o) => !o && onClose()} title={card === 'novo' ? 'Novo cartão' : 'Editar cartão'} eyebrow="Finanças › Cartões" accent="var(--v-pillar-financas)">
      {card && <CardForm card={card === 'novo' ? null : card} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  )
}
function CardForm({ card, onClose, onSaved }: { card: FinCard | null; onClose: () => void; onSaved: (id: string) => void }) {
  const insert = useInsert('fin_cards')
  const update = useUpdate('fin_cards')
  const remove = useRemove('fin_cards')
  const { data } = useFinData()
  const [name, setName] = useState(card?.name ?? '')
  const [color, setColor] = useState(card?.color ?? COLORS[0]!)
  const [closing, setClosing] = useState(card ? String(card.closingDay) : '')
  const [due, setDue] = useState(card ? String(card.dueDay) : '')
  const [error, setError] = useState<string | null>(null)
  const used = !!card && data.expenses.some((e) => e.cardId === card.id)
  const day = (s: string) => (/^\d{1,2}$/.test(s.trim()) && Number(s) >= 1 && Number(s) <= 31 ? Number(s) : null)
  const save = () => {
    if (!name.trim()) return setError('Dê um apelido ao cartão.')
    if (/\d{8,}/.test(name.replace(/[\s.-]/g, ''))) return setError('Ponha só um apelido, sem o número do cartão.')
    const [closingDay, dueDay] = [day(closing), day(due)]
    if (!closingDay || !dueDay) return setError('Informe os dois dias, de 1 a 31.')
    const f = { name: name.trim(), color, closingDay, dueDay }
    if (card) update.mutate({ id: card.id, patch: f })
    else onSaved(insert.mutate({ ...f, notes: null, archived: false, position: Date.now() }))
    onClose()
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <TextField label="Apelido" value={name} maxLength={60} autoFocus={!card} placeholder="Ex.: Cartão roxo" hint="Só o apelido. O número nunca é guardado." onChange={(e) => setName(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Fecha no dia" inputMode="numeric" value={closing} maxLength={2} onChange={(e) => setClosing(e.target.value)} />
        <TextField label="Vence no dia" inputMode="numeric" value={due} maxLength={2} onChange={(e) => setDue(e.target.value)} />
      </div>
      <div className="field">
        <span className="field-label">Cor</span>
        <div className="cc-colors" role="radiogroup" aria-label="Cor">
          {[...COLORS, ...(COLORS.includes(color) ? [] : [color])].map((c, i) => (
            <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={`Cor ${i + 1}`} style={{ background: c }} onClick={() => setColor(c)}>
              {c === color && <Check aria-hidden />}
            </button>
          ))}
        </div>
      </div>
      {used && <p className="m-0 text-sm text-muted">Mudar os dias vale para as próximas compras e para o vencimento das faturas abertas.</p>}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {card &&
          (used ? (
            <Button variant="ghost" className="mr-auto" onClick={() => (update.mutate({ id: card.id, patch: { archived: true } }), onClose())}>
              Não uso mais
            </Button>
          ) : (
            <DeleteButton label="Excluir" onDelete={() => (remove.mutate(card, 'Cartão excluído'), onClose())} />
          ))}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">
          {!card && <CreditCard aria-hidden />} {card ? 'Salvar' : 'Criar cartão'}
        </Button>
      </div>
    </form>
  )
}
