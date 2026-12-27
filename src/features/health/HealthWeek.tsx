import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Apple, Check, Dumbbell, Ruler, Stethoscope } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { sessionsOnWeekday, weekStart } from '@/domain/health'
import { MEAL_SLOT_LABELS } from '@/domain/food'
import type { FoodMeal } from '@/domain/entities'
import { addDaysISO, dateWithWeekday, formatHM, todayISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useOpenItem } from '../item/useOpenItem'
import type { HealthData } from './parts'

const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** O nome de uma refeição planejada: o que ela escreveu ou os itens dela. */
export function useMealNames() {
  const meals = (useCollection('food_meals').data ?? []).filter((m) => !m.deletedAt && (m.items.length || m.title))
  const items = useCollection('food_items').data ?? []
  const nameOf = (m: FoodMeal) => m.title || m.items.map((x) => items.find((i) => i.id === x.id)?.name).filter(Boolean).join(', ') || 'refeição'
  return { meals, nameOf }
}

/** A semana da Saúde (73): cada dia vem do que está registrado (treinos, refeições, consultas e registro do corpo). Tocar num dia mostra o que tem nele. */
export function HealthWeek({ data }: { data: HealthData }) {
  const today = todayISO()
  const start = weekStart(today)
  const [day, setDay] = useState(today)
  const { meals, nameOf } = useMealNames()
  const openItem = useOpenItem()
  const of = (d: string) => {
    const logs = data.logs.filter((l) => l.date === d)
    const plan = sessionsOnWeekday(data.sessions, weekdayOfISO(d)).filter((s) => !logs.some((l) => l.sessionId === s.id))
    return { logs, plan, meals: meals.filter((m) => m.day === d), appts: data.items.filter((i) => i.date === d && i.status !== 'cancelado'), body: data.checkins.filter((c) => c.date === d) }
  }
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)).map((d) => {
    const x = of(d)
    const done = x.logs.length > 0 || x.body.length > 0 || x.meals.some((m) => m.done) || x.appts.some((i) => i.status === 'realizado')
    return { d, done, some: done || x.plan.length + x.meals.length + x.appts.length > 0 }
  })
  const week = days.map((x) => of(x.d))
  const trained = week.reduce((n, x) => n + x.logs.length, 0)
  const planned = week.reduce((n, x) => n + x.meals.length, 0)
  const cur = of(day)
  const row = (key: string, I: typeof Apple, title: string, sub: string, done: boolean, go?: () => void) => (
    <li key={key}>
      <I aria-hidden />
      {go ? (
        <button type="button" onClick={go}>
          {title}
        </button>
      ) : (
        <span>{title}</span>
      )}
      <small>{sub}</small>
      {done && <Check aria-label="feito" className="is-done" />}
    </li>
  )
  const empty = !cur.logs.length && !cur.plan.length && !cur.meals.length && !cur.appts.length && !cur.body.length
  return (
    <div className="hw">
      <div className="hw-days" role="group" aria-label="Dias da semana">
        {days.map((x, i) => (
          <button key={x.d} type="button" className={cn(x.done && 'is-done', x.d === today && 'is-today')} aria-pressed={day === x.d} aria-label={`${dateWithWeekday(x.d)}: ${x.done ? 'algo feito' : x.some ? 'algo planejado' : 'nada registrado'}`} onClick={() => setDay(x.d)}>
            <small>{LETTERS[i]}</small>
            <b>{Number(x.d.slice(8))}</b>
            <i className={cn(x.some && !x.done && 'is-on')} />
          </button>
        ))}
      </div>
      <p className="m-0 text-sm text-muted">
        {trained} {trained === 1 ? 'treino feito' : 'treinos feitos'} e {planned} {planned === 1 ? 'refeição planejada' : 'refeições planejadas'}
      </p>
      <div className="hw-day" aria-live="polite">
        <b>{day === today ? 'Hoje' : dateWithWeekday(day)}</b>
        {empty ? (
          <p className="m-0 text-sm text-muted">Nada registrado neste dia.</p>
        ) : (
          <ul>
            {cur.appts.map((i) => row(i.id, Stethoscope, i.name, i.time ? formatHM(i.time) : 'consulta', i.status === 'realizado', () => openItem('consulta', i.id)))}
            {cur.logs.map((l) => row(l.id, Dumbbell, l.sessionName || 'Treino', 'treino feito', true))}
            {cur.plan.map((s) => row(s.id, Dumbbell, s.name, 'treino marcado', false, () => openItem('treino', s.id)))}
            {cur.meals.map((m) => row(m.id, Apple, nameOf(m), MEAL_SLOT_LABELS[m.slot].toLowerCase(), !!m.done))}
            {cur.body.map((c) => row(c.id, Ruler, 'Registro do corpo', 'peso, medidas ou fotos', true))}
          </ul>
        )}
      </div>
      <p className="hw-legend">
        <span>
          <i className="is-done" /> fez alguma coisa
        </span>
        <span>
          <i className="is-plan" /> tem algo marcado
        </span>
        <Link to={'/calendario' as never}>calendário</Link>
      </p>
    </div>
  )
}
