import { useNavigate } from '@tanstack/react-router'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import { catsOf } from '@/domain/finance'
import { useExpenseAsk } from '@/domain/expense-ask'
import { fold } from '@/lib/search'
import { useFinSettings } from '../finance/useFinance'
import { ExpenseDialog } from '../finance/dialogs'

/** O gasto pedido por outra página (peça, produto, desejo, visita…), aberto para conferir. Liga a coisa ao gasto (“comprei”). */
export function ExpenseAsk() {
  const seed = useExpenseAsk((s) => s.seed)
  const close = useExpenseAsk((s) => s.close)
  const { settings } = useFinSettings()
  const link = useInsert('entity_links')
  const navigate = useNavigate()
  if (!seed) return null
  const cats = catsOf(settings, 'variavel')
  const wanted = (seed.cats ?? []).map(fold)
  const category = cats.find((c) => wanted.some((w) => fold(c.name).startsWith(w)))?.id ?? cats.find((c) => c.id === (seed.fallback ?? 'compras'))?.id ?? null
  return (
    <ExpenseDialog
      open
      expense={null}
      seed={{ description: seed.description.slice(0, 200), amount: seed.amount ?? null, date: seed.date ?? null, category, notes: seed.notes ?? null }}
      onClose={close}
      onSaved={(id) => {
        if (seed.from) link.mutate({ fromType: seed.from.type, fromId: seed.from.id, toType: 'gasto', toId: id, relation: 'comprei', note: seed.linkNote ?? null })
        toast({ message: 'Gasto lançado em Finanças.', action: { label: 'Ver gastos', onClick: () => void navigate({ to: '/pilares/financas/despesas-variaveis' as never }) } })
      }}
    />
  )
}
