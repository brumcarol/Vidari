import { useEffect, useRef } from 'react'
import { consolidate, MEAL_SLOT_LABELS, mealPortions, needsOfMeals } from '@/domain/food'
import { useMealAsk } from '@/domain/meal-ask'
import { dayMonth } from '@/lib/format'
import { ConsumeDialog } from './parts'
import { useFood } from './useFood'

/** Marcar a refeição em qualquer lugar vale o mesmo que marcar na página dela: conta no hábito e pergunta da baixa no estoque. */
export function MealDone() {
  const { req, close } = useMealAsk()
  const food = useFood()
  const meal = food.meals.find((m) => m.id === req?.id)
  const needs = meal && req?.done && !meal.stockDone ? consolidate(needsOfMeals([meal], food.byId)) : []
  const seen = useRef<object | null>(null)
  const ready = !food.loading && !!meal
  useEffect(() => {
    if (!ready || !meal || !req || seen.current === req) return
    seen.current = req
    food.setMealDone(meal, req.done)
    if (!needs.length) close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, req])
  if (!meal || !needs.length) return null
  return (
    <ConsumeDialog
      food={food}
      open
      onClose={close}
      title={`Dar baixa no estoque? ${MEAL_SLOT_LABELS[meal.slot]}`}
      rows={needs.map((n) => ({ itemId: n.itemId, qty: n.need, unit: n.unit }))}
      refId={`meal:${meal.id}`}
      note={`${MEAL_SLOT_LABELS[meal.slot]} ${dayMonth(meal.day)}`}
      portions={mealPortions(meal, food.byId)}
      onDone={() => food.updateMeal.mutate({ id: meal.id, patch: { stockDone: true } })}
    />
  )
}
