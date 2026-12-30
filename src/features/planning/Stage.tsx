import { lazy, Suspense, useMemo, useState } from 'react'
import { ArrowUpRight, Plus } from 'lucide-react'
import { useInsert } from '@/data/hooks'
import type { PlanCycle, Task } from '@/domain/entities'
import { monthName, shiftMonth } from '@/domain/favorites'
import type { PlanPeriod } from '@/domain/planning'
import { rowsOf } from '@/domain/planning-rows'
import type { StageDef } from '@/domain/planning-stages'
import { formatCurrency } from '@/lib/format'
import { EventDialog, type EventDraft } from '../calendar/EventDialog'
import { ScheduleDialog } from '../common/ScheduleDialog'
import { HabitDialog } from '../habits/HabitDialog'
import { Auto } from '../monthfav/ui'
import { usePlanNav, type Planning } from './data'
import { Rows } from './Rows'

const FavStep = lazy(() => import('./FavStep').then((m) => ({ default: m.FavStep })))

/** Uma etapa por dentro: as partes, os registros, o que dá para acrescentar e a anotação. */
export function StageBody({ plan, stage, period, cycle, color, sub, onSub, compact }: { plan: Planning; stage: StageDef; period: PlanPeriod; cycle?: PlanCycle; color: string; sub?: string; onSub?: (s?: string) => void; /** dentro da revisão da semana: sem partes nem anotação */ compact?: boolean }) {
  const nav = usePlanNav()
  const rows = useMemo(() => rowsOf(stage.id, plan.d, period), [stage.id, plan.d, period])
  const cur = stage.subs.find((s) => s.id === sub)
  const shown = cur ? rows.filter((r) => r.sub === cur.id) : rows
  const page = cur?.page ?? stage.page
  const here = compact ? page && <PageButton label={`Abrir ${page.label}`} onClick={() => nav.page(page.path)} /> : null
  return (
    <>
      {!compact && stage.subs.length > 0 && stage.id !== 'favoritos-do-mes' && (
        <div className="pl-subs" role="group" aria-label="Partes desta etapa">
          <button type="button" aria-pressed={!cur} onClick={() => onSub?.()}>
            Tudo
          </button>
          {stage.subs.map((s) => (
            <button type="button" key={s.id} aria-pressed={cur?.id === s.id} onClick={() => onSub?.(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      {stage.id === 'favoritos-do-mes' ? (
        <Suspense fallback={<p className="pl-sm">Carregando…</p>}>
          <FavStep month={shiftMonth(period.from.slice(0, 7), -1)} />
        </Suspense>
      ) : (
        <>
          {stage.id === 'financas' && !cur && <MoneyStrip plan={plan} period={period} />}
          <Rows
            key={`${stage.id}${period.key}${cur?.id ?? ''}`}
            plan={plan}
            rows={shown}
            period={period}
            stage={stage.id}
            cycle={cycle}
            color={color}
            empty={
              stage.own ? null : cur?.page ? (
                <div className="pl-none">
                  <p>Nada de {cur.label} pede atenção neste período.</p>
                  <PageButton label={`Abrir ${cur.label}`} onClick={() => nav.page(cur.page!.path)} />
                </div>
              ) : (
                <p className="pl-none">Não há nada desta área para {period.kind === 'mes' ? monthName(period.key) : 'esta semana'}. Pode seguir.</p>
              )
            }
          />
          <AddHere stage={stage} period={period} plan={plan} here={here} />
        </>
      )}
      {!compact && <Auto key={`${period.key}${stage.id}`} label="Anotação desta etapa (opcional)" value={cycle?.notes[stage.id]} onSave={(v) => plan.patch(period.kind, period.key, (c) => ({ notes: { ...c.notes, [stage.id]: v } }))} />}
    </>
  )
}
export const PageButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="pl-b is-s" onClick={onClick}>
    {label} <ArrowUpRight aria-hidden />
  </button>
)

/** Acrescentar sem sair daqui: tarefa da área, compromisso, hábito, projeto ou um horário no Calendário. */
function AddHere({ stage, period, plan, here }: { stage: StageDef; period: PlanPeriod; plan: Planning; here: React.ReactNode }) {
  const [text, setText] = useState('')
  const [event, setEvent] = useState<EventDraft | null>(null)
  const [habit, setHabit] = useState(false)
  const [when, setWhen] = useState(false)
  const insertTask = useInsert('tasks')
  const insertProject = useInsert('projects')
  const project = stage.id === 'metas'
  const day = period.from > plan.d.today ? period.from : plan.d.today
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const title = text.trim().slice(0, 300)
    if (!title) return
    if (project) insertProject.mutate({ title, status: 'pendente', pillar: null, goalId: null, startDate: null, dueDate: null, notes: null })
    else insertTask.mutate({ title, notes: null, area: stage.area!, pillar: (stage.page?.pillar as Task['pillar']) ?? null, status: 'pendente', dueDate: null, dueTime: null, projectId: null, goalId: null, recurrence: null, completedAt: null, position: Date.now() })
    setText('')
  }
  const label = project ? 'Novo projeto' : stage.area === 'inbox' ? 'Anotar mais uma coisa' : `Nova tarefa de ${stage.page?.label ?? stage.name}`
  return (
    <div className="pl-adds">
      {(stage.area || project) && (
        <form className="pl-add" onSubmit={add}>
          <input className="input" aria-label={label} placeholder={label} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="pl-b">
            <Plus aria-hidden /> Pôr
          </button>
        </form>
      )}
      {stage.id === 'calendario' && (
        <button type="button" className="pl-b" onClick={() => setEvent({ date: day })}>
          <Plus aria-hidden /> Compromisso
        </button>
      )}
      {stage.id === 'habitos' && (
        <button type="button" className="pl-b" onClick={() => setHabit(true)}>
          <Plus aria-hidden /> Hábito
        </button>
      )}
      {!stage.area && !['calendario', 'habitos', 'metas'].includes(stage.id) && (
        <button type="button" className="pl-b is-s" onClick={() => setWhen(true)}>
          <Plus aria-hidden /> Marcar um momento
        </button>
      )}
      {here}
      <EventDialog event={null} draft={event} onOpenChange={(o) => !o && setEvent(null)} />
      <HabitDialog habit={null} creating={habit} onOpenChange={setHabit} />
      <ScheduleDialog open={when} onOpenChange={setWhen} title={stage.name} notes="" heading={`Marcar um momento: ${stage.name}`} eyebrow="Planejamento" repeat day={day} extra={{ pillar: stage.page?.pillar ?? null }} />
    </div>
  )
}

/** Previsto de um lado, realizado do outro. Nada é somado junto. */
function MoneyStrip({ plan, period }: { plan: Planning; period: PlanPeriod }) {
  const { d, fin } = plan
  const inP = (iso: string | null | undefined) => !!iso && iso >= period.from && iso <= period.to
  const sum = (xs: { amount: number }[]) => Math.round(xs.reduce((s, x) => s + x.amount * 100, 0)) / 100
  const live = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
  const expected = sum(live(d.fin_incomes).filter((i) => inP(i.expectedDate)))
  const got = sum(live(d.fin_incomes).filter((i) => i.status === 'recebido' && inP(i.receivedDate)))
  const bills = sum(live(d.fin_bills).filter((b) => !b.cardId && inP(b.dueDate)))
  const paid = sum(live(d.fin_bills).filter((b) => !b.cardId && b.status === 'paga' && inP(b.paidDate)))
  const spent = sum(live(d.fin_expenses).filter((x) => inP(x.date)))
  const [limit, setLimit] = useState<string | null>(null)
  const saved = fin.settings.monthlyLimit
  const save = () => {
    if (limit === null) return
    const v = limit.trim() ? Number(limit.replace(/\./g, '').replace(',', '.')) : null
    if (v === null || (Number.isFinite(v) && v >= 0)) fin.save({ monthlyLimit: v })
    setLimit(null)
  }
  return (
    <section className="pl-money" aria-label="Previsto e realizado">
      <table>
        <thead>
          <tr>
            <th />
            <th scope="col">Previsto</th>
            <th scope="col">Realizado</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Entradas</th>
            <td>{formatCurrency(expected)}</td>
            <td>{formatCurrency(got)}</td>
          </tr>
          <tr>
            <th scope="row">Contas fixas</th>
            <td>{formatCurrency(bills)}</td>
            <td>{formatCurrency(paid)}</td>
          </tr>
          <tr>
            <th scope="row">Gastos variáveis</th>
            <td>
              {period.kind === 'mes' ? (
                <input className="input" inputMode="decimal" aria-label="Limite do mês para gastos variáveis" placeholder="limite do mês" value={limit ?? (saved == null ? '' : saved.toLocaleString('pt-BR', { minimumFractionDigits: 2 }))} onChange={(e) => setLimit(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
              ) : saved == null ? (
                'sem limite'
              ) : (
                `${formatCurrency(saved)} no mês`
              )}
            </td>
            <td>{formatCurrency(spent)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  )
}
