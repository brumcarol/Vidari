import { useMealAsk } from '@/domain/meal-ask'
import { useState } from 'react'
import { Dumbbell, Plus } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { useNavigate } from '@tanstack/react-router'
import { Card, Checkbox, EmptyState, Segmented } from '@/design-system/components'
import type { FoodMeal, MealSlot } from '@/domain/entities'
import { lacks, consolidate, MEAL_SLOT_LABELS, needsOfMeals, PLAN_SLOTS } from '@/domain/food'
import { addDaysISO, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Photo } from '@/features/explore/PhotoField'
import { useFood, type Food } from '@/features/food/useFood'

type When = 'hoje' | 'amanha'
const WHEN: { value: When; label: string }[] = [
  { value: 'hoje', label: 'Hoje' },
  { value: 'amanha', label: 'Amanhã' },
]
const COLOR = 'var(--v-food, #4e8a6a)'

/** O nome que aparece: o título do horário ou os itens dele. */
const mealName = (food: Food, m: FoodMeal) => m.title?.trim() || m.items.map((x) => food.byId.get(x.id)?.name).filter(Boolean).join(' + ')

/** Quantos ingredientes faltam no estoque para este horário (só dos itens com estoque controlado). */
function missingOf(food: Food, m: FoodMeal) {
  return consolidate(needsOfMeals([m], food.byId)).filter((n) => {
    const it = food.byId.get(n.itemId)
    return lacks(it, n.need, n.unit)
  }).length
}

/**
 * Refeições (23/12, prévia aprovada): o mesmo tamanho e o mesmo jeito da Rotina. Uma linha por horário planejado,
 * com check, foto redonda, nome e o aviso do que falta. Marcar feita pergunta da baixa no estoque, com a confirmação
 * das quantidades, igual à página de Refeições (31/12).
 */
export function MealsWidget() {
  const food = useFood()
  const navigate = useNavigate()
  const [when, setWhen] = useState<When>('hoje')
  const day = when === 'hoje' ? todayISO() : addDaysISO(todayISO(), 1)
  const bySlot = new Map<MealSlot, FoodMeal>()
  for (const m of food.meals) if (m.day === day && !bySlot.has(m.slot) && (m.items.length || m.title)) bySlot.set(m.slot, m)
  const rows = [...PLAN_SLOTS, 'extra' as const].map((s) => ({ slot: s, meal: bySlot.get(s) })).filter((r) => r.meal || r.slot !== 'extra')
  const planned = rows.filter((r) => r.meal)
  const done = planned.filter((r) => r.meal!.done).length
  // treino ↔ refeição (23/12): se o plano de treinos tem treino nesse dia, o bloco avisa
  const fit = (useCollection('fit_sessions').data ?? []).filter((x) => !x.archived && !x.deletedAt && x.weekdays.includes(new Date(`${day}T12:00:00`).getDay()))
  const open = (id?: string) => void navigate({ to: '/corpo/alimentacao/refeicoes' as never, search: (id ? { item: id } : {}) as never })
  return (
    <Card
      icon="utensils"
      title={planned.length ? <>Refeições <span className="card-count">{done}/{planned.length}</span></> : 'Refeições'}
      action={{ label: 'Ver cardápio', to: '/corpo/alimentacao/refeicoes' }}
      tools={
        <div className="filter-seg flex flex-wrap items-center gap-1.5">
          <Segmented<When> label="Dia das refeições" value={when} onChange={setWhen} options={WHEN} />
        </div>
      }
    >
      {fit.length > 0 && (
        <p className="ml-fit">
          <Dumbbell aria-hidden className="h-3.5 w-3.5" /> Dia de treino: {fit.map((x) => [x.name, x.time].filter(Boolean).join(' às ')).join(', ')}
        </p>
      )}
      {!planned.length ? (
        <EmptyState ornament="sprig" title={when === 'hoje' ? 'Nenhuma refeição planejada para hoje' : 'Nenhuma refeição planejada para amanhã'}>
          <button type="button" className="fd-link" onClick={() => open()}>
            Planejar as refeições
          </button>
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-1.5">
          {rows.map(({ slot, meal }) => {
            if (!meal)
              return (
                <button key={slot} type="button" className="ml-row is-empty" onClick={() => open()}>
                  <span className="ml-ph is-empty" aria-hidden>
                    <Plus className="h-4 w-4" />
                  </span>
                  <span className="house-item-meta">{MEAL_SLOT_LABELS[slot]} · escolher</span>
                </button>
              )
            const first = meal.items.map((x) => food.byId.get(x.id)).find((it) => it?.photo) ?? food.byId.get(meal.items[0]?.id ?? '')
            const miss = meal.done ? 0 : missingOf(food, meal)
            const name = mealName(food, meal) || MEAL_SLOT_LABELS[slot]
            return (
              <div key={slot} className={cn('week-item house-item rt-item ml-row', meal.done && 'is-done')} style={{ '--p': COLOR } as React.CSSProperties}>
                <Checkbox checked={meal.done} onChange={(v) => (food.updateMeal.mutate({ id: meal.id, patch: { done: v } }), useMealAsk.getState().ask(meal.id, v))} label={`Feita: ${name}`} />
                <Photo src={first?.photo} alt="" className="ml-ph" fallback={<span className="ml-ph is-empty" aria-hidden>{name.slice(0, 1)}</span>} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <button type="button" className="week-item-title truncate text-left" onClick={() => open(meal.items.length === 1 ? meal.items[0]!.id : undefined)}>
                    {name}
                  </button>
                  <span className="house-item-meta">{MEAL_SLOT_LABELS[slot]}</span>
                </div>
                {miss > 0 && <span className="ml-miss">falta {miss} {miss === 1 ? 'item' : 'itens'}</span>}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
