import { useMemo, useState } from 'react'
import { Check, Wallet } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import type { FinExpense } from '@/domain/entities'
import { catsOf, DEFAULT_METHODS } from '@/domain/finance'
import { guessExpenseCat, parseQuickExpense } from '@/domain/quick-expense'
import { dateShort, todayISO } from '@/lib/format'
import { toast } from '@/design-system/components/Toaster'
import { PillSelect } from '../common/Toolbar'
import { DockPanel, PurseArt } from '../inbox/DockPanel'
import { useTripChoice } from '../trips/tripMoney'
import { takeParcels } from '@/domain/credit-card'
import { useCardBuy, useCardChoice } from './cardBuy'
import { useFinSettings } from './useFinance'
import { useOneDock } from '@/features/common/useOneDock'

const EMPTY: never[] = []
const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Gasto rápido (27/12): o botão entre o de música e o da Caixa de entrada. Ela escreve do jeito dela e o app separa. */
export function QuickExpense() {
  const [open, setOpen] = useState(false)
  useOneDock('gasto', open, () => setOpen(false), () => setOpen(true))
  return (
    <DockPanel
      open={open}
      onOpenChange={setOpen}
      name="Gasto rápido"
      art={<PurseArt />}
      eyebrow="Gasto rápido"
      title="Anotar um gasto"
      sub="escreva do seu jeito, eu separo"
      trigger={
        <button type="button" aria-label="Gasto rápido" title="Gasto rápido" className="fab fab-gasto fixed right-4 z-40 tablet:right-6">
          <Wallet className="h-5 w-5" />
        </button>
      }
    >
      <Form onDone={() => setOpen(false)} />
    </DockPanel>
  )
}

function Form({ onDone }: { onDone: () => void }) {
  const today = todayISO()
  const { settings } = useFinSettings()
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const buy = useCardBuy()
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const inParcels = takeParcels(text)
  const e = parseQuickExpense(inParcels.text, settings.methods?.length ? settings.methods : DEFAULT_METHODS, today)
  const card = useCardChoice(e.method, { parcels: inParcels.n })
  const trip = useTripChoice(text, e.date)
  const cats = trip.trip ? trip.withTravel : catsOf(settings, 'variavel')
  const past = useMemo(() => [...(expenses as FinExpense[])].sort((a, b) => b.date.localeCompare(a.date)), [expenses])
  const cat = picked ?? (trip.trip ? trip.travel.id : guessExpenseCat(e, cats, past))
  const chips: [string, string | null][] = [['Valor', e.amount ? money(e.amount) : null], ['Onde', e.where], ['O que foi', e.what], ['Como paguei', e.method], ['Dia', e.date === today ? 'hoje' : dateShort(e.date)]]
  const save = () => {
    if (!e.amount) return
    const description = (e.what ?? e.where ?? cats.find((c) => c.id === cat)?.name ?? 'Gasto').slice(0, 200)
    const data = { description, amount: e.amount, date: e.date, category: cat || null, paymentMethod: e.method, notes: e.what && e.where ? e.where : null, ...trip.fields }
    trip.ensure(data.category)
    const made = buy.add(data, card.choice)
    toast({ message: `${money(e.amount)} em Despesas variáveis${trip.trip ? ` e na viagem ${trip.trip.name}` : ''}.`, action: { label: 'Desfazer', onClick: made.undo } })
    onDone()
  }
  return (
    <form
      className="dk-body"
      onSubmit={(ev) => {
        ev.preventDefault()
        save()
      }}
    >
      <input className="dk-in" aria-label="Escreva o gasto" autoFocus autoComplete="off" value={text} maxLength={300} placeholder="mercado, pão e leite, 23,50 pix" onChange={(ev) => setText(ev.target.value)} />
      {text.trim() ? (
        <>
          <ul className="dk-chips" aria-label="O que eu entendi">
            {chips.map(([k, v]) => (
              <li key={k} className={v ? undefined : 'is-off'}>
                {k}: {v ?? (k === 'Valor' ? 'falta' : 'sem')}
              </li>
            ))}
          </ul>
          <PillSelect label="Categoria" value={cat} onChange={setPicked} options={cats.map((c) => ({ value: c.id, label: c.name }))} />
          {card.pills}
          {trip.pills}
          {card.hint(e.amount, e.date)}
        </>
      ) : (
        <p className="m-0 text-sm text-muted">Pode ser só o valor. O dia é hoje, a não ser que você escreva outro (ontem, 05/01).</p>
      )}
      <Button type="submit" className="justify-self-end" disabled={!e.amount}>
        <Check aria-hidden className="h-4 w-4" /> Guardar em Despesas variáveis
      </Button>
    </form>
  )
}
