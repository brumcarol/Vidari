import { Wallet } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { askExpense } from '@/domain/expense-ask'
import type { LinkType } from '@/domain/links'

export const EXPENSE_CATS = { roupa: ['vestuario', 'roupa', 'moda'], beleza: ['beleza'], passeio: ['passeio', 'lazer'], compras: ['compra'], saude: ['saude', 'medic', 'consult', 'farmac'] } as const

/**
 * "Lançar como gasto" (16/12): o preço de uma coisa vira um gasto em Finanças. Nunca é automático: abre o gasto
 * já preenchido (pelo `ExpenseAsk` do AppShell) e ela confere antes de registrar.
 */
export function ExpenseButton({ me, description, amount, date, kind, size = 'sm' }: { me: { type: LinkType; id: string }; description: string; amount: number | null | undefined; date?: string | null; kind: keyof typeof EXPENSE_CATS; size?: 'sm' | 'md' }) {
  return (
    <Button size={size} variant="secondary" onClick={() => askExpense({ description, amount, date, cats: [...EXPENSE_CATS[kind]], from: me })}>
      <Wallet aria-hidden /> Lançar como gasto
    </Button>
  )
}

/** Depois de marcar "Comprei": um aviso com "Lançar como gasto" (só quando tem preço; se não tocar, nada acontece). */
export function offerExpense(message: string, seed: { description: string; amount: number | null | undefined; kind: keyof typeof EXPENSE_CATS; from: { type: LinkType; id: string }; notes?: string | null }) {
  if (!seed.amount) return toast({ message })
  toast({ message, action: { label: 'Lançar como gasto', onClick: () => askExpense({ description: seed.description, amount: seed.amount, cats: [...EXPENSE_CATS[seed.kind]], from: seed.from, notes: seed.notes ?? null }) } })
}
