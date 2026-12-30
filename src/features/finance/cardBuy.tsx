import { useState, type ReactNode } from 'react'
import { useCollection } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { SelectField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { FinCard, FinExpense } from '@/domain/entities'
import { cardRows, invoiceDue, invoiceOf, parcelAmounts } from '@/domain/credit-card'
import { addMonthsYM, fmtBRL, monthName } from '@/domain/finance'
import { newId, nowISO } from '@/lib/id'
import { todayISO } from '@/lib/format'
import { fold } from '@/lib/search'
import { PillSelect } from '../common/Toolbar'

const EMPTY: never[] = []
export interface CardChoice { card: FinCard; parcels: number }
type Base = Omit<FinExpense, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>

export const useCards = () => [...(useCollection('fin_cards').data ?? EMPTY)].filter((c: FinCard) => !c.archived).sort((a: FinCard, b: FinCard) => a.position - b.position)

/** Guarda um gasto. No cartão, vira uma linha por parcela, todas da mesma compra; mudar ou excluir vale para a compra inteira. */
export function useCardBuy() {
  /** `rows`: as linhas que já existem desta compra (vazio = compra nova). Devolve o id da primeira. */
  const save = (base: Base, choice: CardChoice | null, rows: FinExpense[] = []) => {
    const now = nowISO()
    const list: object[] = choice
      ? cardRows(choice.card, { purchaseId: rows[0]?.purchaseId ?? newId(), amount: base.amount, date: base.date, parcels: choice.parcels }).map((r, i) => ({ ...base, ...r, ...(i ? { receipt: null } : {}) }))
      : [{ ...base, ...(rows[0]?.cardId ? { cardId: null, purchaseId: null, parcel: null, parcels: null, invoice: null } : {}) }]
    const ids = list.map((data, i) => {
      const id = rows[i]?.id ?? newId()
      if (rows[i]) enqueue('fin_expenses', 'update', id, { ...data, updatedAt: now })
      else enqueue('fin_expenses', 'insert', id, { ...data, id, createdAt: now, updatedAt: now })
      return id
    })
    for (const r of rows.slice(list.length)) enqueue('fin_expenses', 'remove', r.id, { ...r })
    return ids
  }
  const drop = (rows: FinExpense[]) => rows.forEach((r) => enqueue('fin_expenses', 'remove', r.id, { ...r }))
  return {
    save: (base: Base, choice: CardChoice | null, rows: FinExpense[] = []) => save(base, choice, rows)[0]!,
    add: (base: Base, choice: CardChoice | null) => {
      const ids = save(base, choice)
      return { id: ids[0]!, undo: () => ids.forEach((id) => enqueue('fin_expenses', 'remove', id, { ...base, id })) }
    },
    remove: (rows: FinExpense[]) => {
      drop(rows)
      toast({ message: `${rows.length > 1 ? 'Compra excluída, com todas as parcelas' : 'Gasto excluído'}. Ele fica na Lixeira por 30 dias.`, action: { label: 'Desfazer', onClick: () => rows.forEach((r) => enqueue('fin_expenses', 'restore', r.id, { ...r })) } })
    },
  }
}

/** “3 vezes de R$ 100,00. Entra na fatura de fevereiro e vai até abril, porque este cartão fecha no dia 25.” */
export function cardSentence(card: FinCard, amount: number | null, parcels: number, date: string, today: string): string {
  const first = invoiceOf(card, date)
  const each = amount ? (parcels > 1 ? `${parcels} vezes de ${fmtBRL(parcelAmounts(amount, parcels)[parcels - 1]!)}. ` : `${fmtBRL(amount)} à vista. `) : ''
  const when = `${date === today ? 'Comprando hoje' : 'Comprando'}, dia ${Number(date.slice(8))}, entra na fatura de ${monthName(first)}${parcels > 1 ? ` e vai até ${monthName(addMonthsYM(first, parcels - 1))}` : ''}, porque este cartão fecha no dia ${card.closingDay}.`
  return each + when + (invoiceDue(card, first) < today ? ' As faturas que já venceram entram como pagas.' : '')
}
export const PARCELS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: i ? `${i + 1} vezes` : 'à vista' }))

/** Ao escolher “Cartão de crédito”: qual cartão e em quantas vezes. Sem cartão cadastrado, nada muda. */
export function useCardChoice(method: string | null, start: { cardId?: string | null; parcels?: number | null } = {}): { choice: CardChoice | null; fields: ReactNode; pills: ReactNode; hint: (amount: number | null, date: string) => ReactNode } {
  const all = useCollection('fin_cards').data ?? EMPTY
  // o cartão que ela não usa mais só aparece na compra que já é dele
  const cards = all.filter((c) => !c.archived || c.id === start.cardId).sort((a, b) => a.position - b.position)
  const [picked, setPicked] = useState<string | null>(start.cardId ?? null)
  const [n, setN] = useState<number | null>(null)
  const on = !!cards.length && fold(method ?? '').includes('credito')
  const parcels = n ?? start.parcels ?? 1
  // '' = ela escolheu não pôr em cartão nenhum
  const card = !on || picked === '' ? null : (cards.find((c) => c.id === picked) ?? cards[0]!)
  const list = [...cards.map((c) => ({ value: c.id, label: c.name })), { value: '', label: 'nenhum destes' }]
  const times = parcels > 12 ? [...PARCELS, { value: String(parcels), label: `${parcels} vezes` }] : PARCELS
  return {
    choice: card && { card, parcels },
    fields: on && (
      <>
        <SelectField label="Qual cartão" value={card?.id ?? ''} onChange={(e) => setPicked(e.target.value)} options={list} />
        {card && <SelectField label="Em quantas vezes" value={String(parcels)} onChange={(e) => setN(Number(e.target.value))} options={times} />}
      </>
    ),
    pills: on && (
      <span className="flex flex-wrap gap-1.5">
        <PillSelect label="Cartão" value={card?.id ?? ''} onChange={setPicked} options={list} />
        {card && <PillSelect label="Vezes" value={String(parcels)} onChange={(v) => setN(Number(v))} options={times} />}
      </span>
    ),
    hint: (amount, date) => card && date && <p className="m-0 text-sm text-muted">{cardSentence(card, amount, parcels, date, todayISO())}</p>,
  }
}
