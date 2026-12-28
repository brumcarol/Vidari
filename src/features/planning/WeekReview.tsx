import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { monthName } from '@/domain/favorites'
import { changesOf, rangeLabel, reviewDayOf, weekPeriod, type PlanPeriod } from '@/domain/planning'
import { fullDay, rowsOf, snapOf } from '@/domain/planning-rows'
import { progressOf, stepsOf, type StageDef } from '@/domain/planning-stages'
import { addDaysISO, formatHM } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { Auto } from '../monthfav/ui'
import { usePlanNav, useStageColor, type Planning } from './data'
import { usePlanBack } from './data-back'
import { StageBody } from './Stage'
import { WeekGrid } from './Week'

/** As áreas de uma semana: um resumo por linha e, em “Ajustar”, os registros de verdade. */
export function WeekAreas({ plan, week, stages, checks, start }: { plan: Planning; week: PlanPeriod; stages: StageDef[]; /** marca cada área como vista */ checks?: { on: (id: string) => boolean; toggle: (id: string) => void }; start?: string }) {
  const colorOf = useStageColor()
  const [open, setOpen] = useState<string | null>(start ?? null)
  const cycle = plan.cycleOf('semana', week.key)
  return (
    <ul className="pl-li pl-areas">
      {stages.map((s) => {
        const rows = rowsOf(s.id, plan.d, week)
        const [ask, has] = [rows.filter((r) => r.sec === 'decidir').length, rows.filter((r) => r.sec === 'periodo').length]
        const info = [ask && `${ask} para decidir`, has && `${has} nesta semana`].filter(Boolean).join(', ') || 'nada marcado'
        const color = colorOf(s.group, s)
        return (
          <li key={s.id} style={{ '--k': color } as CSSProperties}>
            {checks ? (
              <button type="button" className="pl-ck" role="checkbox" aria-checked={checks.on(s.id)} aria-label={`${s.name}: revisado`} onClick={() => checks.toggle(s.id)}>
                <Check aria-hidden />
              </button>
            ) : (
              <span className="pl-dot" aria-hidden />
            )}
            <span className="pl-t">
              <b>{s.name}</b>
              <small>{info}</small>
            </span>
            <button type="button" className="pl-b is-s" aria-expanded={open === s.id} aria-label={`${open === s.id ? 'Fechar' : 'Ajustar'} ${s.name}`} onClick={() => setOpen(open === s.id ? null : s.id)}>
              {open === s.id ? 'Fechar' : 'Ajustar'}
            </button>
            {open === s.id && (
              <div className="pl-in">
                <StageBody plan={plan} stage={s} period={week} cycle={cycle} color={color} compact />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** A revisão de sábado: a semana inteira, o que mudou e uma passada curta por área. */
export function WeekReview({ plan, week, open }: { plan: Planning; week: string; open?: string }) {
  const nav = usePlanNav()
  const setBack = usePlanBack((s) => s.set)
  const period = useMemo(() => weekPeriod(week), [week])
  const cycle = plan.cycleOf('semana', week)
  const steps = stepsOf('semana', week, plan.prefs, cycle)
  const p = progressOf(steps, cycle)
  const day = cycle?.taskDate ?? reviewDayOf(week, plan.prefs.weekday)
  const snap = plan.lastSnap(week)
  const changes = useMemo(() => (snap ? changesOf(snap.items, snapOf(plan.d, period), fullDay) : []), [snap, plan.d, period])
  const months = [...new Set([week.slice(0, 7), period.to.slice(0, 7)])].map((m) => ({ m, c: plan.cycleOf('mes', m) })).filter((x) => x.c?.priorities.length)
  useEffect(() => setBack({ search: { parte: 'semana', s: week }, label: 'revisão da semana' }), [week, setBack])
  const go = (d: number) => nav.go({ parte: 'semana', s: addDaysISO(week, d * 7) })
  const finish = () => plan.patch('semana', week, (c) => (c.done ? { done: false, doneAt: null } : { done: true, doneAt: nowISO(), roster: steps.map((x) => ({ id: x.id, name: x.name, group: x.group })), snaps: { [week]: { at: nowISO(), items: snapOf(plan.d, period) } } }))
  const toggle = (id: string) => plan.patch('semana', week, (c) => ({ steps: c.steps[id] ? Object.fromEntries(Object.entries(c.steps).filter(([k]) => k !== id)) : { ...c.steps, [id]: { s: 'ok' as const, at: nowISO() } } }))
  return (
    <>
      <div className="pl-bar">
        <button type="button" className="pl-ic" aria-label="Semana anterior" onClick={() => go(-1)}>
          <ChevronLeft aria-hidden />
        </button>
        <div>
          <h2>Semana de {rangeLabel(period)}</h2>
          <p className="pl-sm">
            Revisão de {fullDay(day)}
            {plan.prefs.time && `, às ${formatHM(plan.prefs.time)}`}. {p.ok} de {p.total} vistas.
          </p>
        </div>
        <button type="button" className="pl-ic" aria-label="Próxima semana" onClick={() => go(1)}>
          <ChevronRight aria-hidden />
        </button>
        <button type="button" className={`pl-b pl-r${cycle?.done ? '' : ' is-p'}`} onClick={finish}>
          {cycle?.done ? 'Reabrir a revisão' : 'Concluir a revisão'}
        </button>
      </div>
      {cycle?.done && (
        <p className="pl-note" role="status">
          Semana revisada. O que ficou sem ver não atrapalha.
        </p>
      )}
      <section className="pl-pan" aria-label="O que mudou">
        <h3>{snap?.from === 'semana' ? 'Mudou desde a última revisão' : 'Mudou desde o plano do mês'}</h3>
        {changes.length ? (
          <ul className="pl-li">
            {changes.slice(0, 12).map((c) => (
              <li key={c.key}>
                <span className="pl-dot" aria-hidden />
                <span className="pl-t">
                  <b>{c.title}</b>
                  <small>{c.what}</small>
                </span>
              </li>
            ))}
            {changes.length > 12 && <li className="pl-sm">E mais {changes.length - 12}.</li>}
          </ul>
        ) : (
          <p className="pl-sm">{snap ? 'Nada mudou nesta semana.' : 'Esta semana ainda não foi vista num plano do mês. A partir daqui, o app compara.'}</p>
        )}
        {months.map(({ m, c }) => (
          <p className="pl-sm" key={m}>
            Prioridades de {monthName(m)}: {c!.priorities.map((x) => x.text).join(', ')}.
          </p>
        ))}
      </section>
      <section className="pl-pan pl-stack" aria-label="A semana">
        <WeekGrid plan={plan} period={period} />
      </section>
      <section className="pl-pan" aria-label="Passe por aqui">
        <h3>Passe por aqui</h3>
        <WeekAreas plan={plan} week={period} stages={steps.flatMap((s) => (s.stage ? [s.stage] : []))} start={open} checks={{ on: (id) => !!cycle?.steps[id], toggle }} />
      </section>
      <section className="pl-pan">
        <Auto key={week} label="Anotação da semana (opcional)" value={cycle?.notes.semana} onSave={(v) => plan.patch('semana', week, (c) => ({ notes: { ...c.notes, semana: v } }))} />
      </section>
    </>
  )
}
