import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Check, ChevronLeft, ChevronRight, Minus } from 'lucide-react'
import { cap, monthLong, monthName } from '@/domain/favorites'
import { monthPeriod, rangeLabel, type PlanPeriod } from '@/domain/planning'
import { rowsOf, snapOf } from '@/domain/planning-rows'
import { activeStages, groupLabel, progressOf, stepsOf, type PlanStep } from '@/domain/planning-stages'
import { cn } from '@/lib/cn'
import { dayMonth } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { Auto } from '../monthfav/ui'
import { usePlanNav, useStageColor, type Planning, type PlanSearch } from './data'
import { usePlanBack } from './data-back'
import { PageButton, StageBody } from './Stage'
import { WeekGrid } from './Week'
import { WeekAreas } from './WeekReview'

/** O roteiro do mês: a faixa com as etapas e a folha da etapa em que ela está. */
export function Month({ plan, month, search }: { plan: Planning; month: string; search: PlanSearch }) {
  const nav = usePlanNav()
  const colorOf = useStageColor()
  const setBack = usePlanBack((s) => s.set)
  const [menu, setMenu] = useState(false)
  const cycle = plan.cycleOf('mes', month)
  const steps = useMemo(() => stepsOf('mes', month, plan.prefs, cycle), [month, plan.prefs, cycle])
  const p = progressOf(steps, cycle)
  const first = steps.find((s) => !cycle?.steps[s.id]) ?? steps[0]
  const wanted = search.e ?? (cycle?.done ? 'fim' : cycle?.current)
  const step = steps.find((s) => s.id === wanted) ?? (wanted === 'fim' && cycle?.done ? undefined : first)
  const at = step ? steps.indexOf(step) : -1
  const go = (id: string, sub?: string) => (setMenu(false), nav.go({ parte: 'mes', m: month, e: id, ...(sub ? { sub } : {}) }))
  const label = step?.name
  const sub = search.sub
  useEffect(() => {
    if (label && step) setBack({ search: { parte: 'mes', m: month, e: step.id, ...(sub ? { sub } : {}) }, label })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label, step?.id, sub, month])
  const period = useMemo(() => monthPeriod(month), [month])

  const mark = (s: PlanStep, how: 'ok' | 'pulada') => {
    const state = { ...cycle?.steps, [s.id]: { s: how, at: nowISO() } }
    const rest = [...steps.slice(at + 1), ...steps.slice(0, at)]
    const next = steps[at + 1] && !(rest.every((x) => state[x.id]) && !cycle?.done) ? steps[at + 1] : rest.find((x) => !state[x.id])
    const over = steps.every((x) => state[x.id])
    plan.patch('mes', month, (c) => ({
      steps: { ...c.steps, [s.id]: { s: how, at: nowISO() } },
      current: next?.id ?? null,
      ...(s.week ? { snaps: { ...c.snaps, [s.week.from]: { at: nowISO(), items: snapOf(plan.d, s.week) } } } : {}),
      ...(over && !c.done ? { done: true, doneAt: nowISO(), roster: steps.map((x) => ({ id: x.id, name: x.name, group: x.group })) } : {}),
    }))
    go(next?.id ?? 'fim')
  }
  const back = (id: string) => (plan.patch('mes', month, { current: id }), go(id))
  if (!step) return <Finish plan={plan} month={month} steps={steps} onStep={(id) => go(id)} />

  const color = colorOf(step.group, step.stage)
  const state = cycle?.steps[step.id]
  const groups = [...new Set(steps.map((s) => s.group))]
  return (
    <div className="pl-ed" style={{ '--c': color } as CSSProperties}>
      <aside className={cn('pl-band', menu && 'is-open')} aria-label={`Etapas de ${monthLong(month)}`}>
        <h2>{cap(monthLong(month))}</h2>
        <p>
          {p.seen} de {p.total} etapas
        </p>
        <div className="pl-prog" aria-hidden>
          <i style={{ width: `${(p.seen / Math.max(1, p.total)) * 100}%` }} />
        </div>
        <button type="button" className="pl-b is-g pl-mob" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          {menu ? 'Fechar as etapas' : `${step.name}, ver todas`}
        </button>
        <nav aria-label="Etapas do planejamento">
          {groups.map((g) => {
            const list = steps.filter((s) => s.group === g)
            return (
              <details key={g} open={g === step.group || undefined}>
                <summary>
                  {g === 'semanas' ? 'Semana por semana' : groupLabel(g)}
                  <span>
                    {list.filter((s) => cycle?.steps[s.id]).length} de {list.length}
                  </span>
                </summary>
                {list.map((s) => (
                  <StepButton key={s.id} s={s} state={cycle?.steps[s.id]?.s} on={s.id === step.id} onClick={() => back(s.id)} />
                ))}
              </details>
            )
          })}
        </nav>
      </aside>
      <section className="pl-leaf" key={step.id} aria-label={step.name}>
        <header>
          <div>
            <h2>{step.name}</h2>
            <p>{step.week ? `De ${rangeLabel(step.week)}.` : step.stage?.help}</p>
          </div>
          {state && (
            <span className="pl-state">
              {state.s === 'ok' ? 'Revisada' : 'Pulada'}
              <button type="button" className="pl-link" onClick={() => plan.patch('mes', month, (c) => ({ steps: Object.fromEntries(Object.entries(c.steps).filter(([k]) => k !== step.id)), done: false, doneAt: null, current: step.id }))}>
                Reabrir
              </button>
            </span>
          )}
          {step.stage?.page && <PageButton label="Abrir a página" onClick={() => nav.page((step.stage!.subs.find((x) => x.id === sub)?.page ?? step.stage!.page!).path)} />}
        </header>
        {step.week ? (
          <WeekStep plan={plan} month={month} week={step.week} id={step.id} />
        ) : step.stage ? (
          <StageBody plan={plan} stage={step.stage} period={period} cycle={cycle} color={color} sub={sub} onSub={(x) => go(step.id, x)} />
        ) : (
          <p className="pl-none">Esta etapa não existe mais no roteiro. O registro dela fica guardado aqui.</p>
        )}
        <footer className="pl-foot">
          <button type="button" className="pl-b" disabled={at <= 0} onClick={() => back(steps[at - 1]!.id)}>
            <ChevronLeft aria-hidden /> Anterior
          </button>
          <button
            type="button"
            className="pl-b"
            onClick={() => {
              plan.patch('mes', month, { current: step.id })
              setBack(null)
              nav.go({ m: month })
            }}
          >
            Salvar e sair
          </button>
          <button type="button" className="pl-b pl-r" onClick={() => mark(step, 'pulada')}>
            Pular
          </button>
          <button type="button" className="pl-b is-p" onClick={() => (state?.s === 'ok' && steps[at + 1] ? back(steps[at + 1]!.id) : mark(step, 'ok'))}>
            {state?.s === 'ok' ? 'Próximo' : 'Revisado, próximo'} <ChevronRight aria-hidden />
          </button>
        </footer>
      </section>
    </div>
  )
}
const StepButton = ({ s, state, on, onClick }: { s: PlanStep; state?: 'ok' | 'pulada'; on: boolean; onClick: () => void }) => (
  <button type="button" className={cn('pl-stp', state === 'ok' && 'is-ok', state === 'pulada' && 'is-pu')} aria-current={on ? 'step' : undefined} onClick={onClick}>
    <span className="pl-mk" aria-hidden>
      {state === 'ok' ? <Check /> : state === 'pulada' ? <Minus /> : null}
    </span>
    <span>
      {s.name}
      {state && <span className="sr-only">, {state === 'ok' ? 'revisada' : 'pulada'}</span>}
    </span>
    {s.week && (
      <small>
        {dayMonth(s.week.from)} a {dayMonth(s.week.to)}
      </small>
    )}
  </button>
)

/** Uma semana dentro do mês: o calendário dela e só as áreas que têm algo marcado. */
function WeekStep({ plan, month, week, id }: { plan: Planning; month: string; week: PlanPeriod; id: string }) {
  const cycle = plan.cycleOf('mes', month)
  const areas = useMemo(() => activeStages(plan.prefs, 'semana').filter((s) => s.id !== 'calendario' && s.id !== 'inbox' && rowsOf(s.id, plan.d, week).some((r) => r.sec !== 'aberto')), [plan.prefs, plan.d, week])
  return (
    <>
      {(week.from.slice(0, 7) !== month || week.to.slice(0, 7) !== month) && <p className="pl-sm">Os dias tracejados são de outro mês.</p>}
      <WeekGrid plan={plan} period={week} month={month} />
      {!!cycle?.priorities.length && (
        <p className="pl-sm">
          Prioridades de {monthName(month)}: {cycle.priorities.map((x) => x.text).join(', ')}.
        </p>
      )}
      <section className="pl-box">
        <h3>Só desta semana</h3>
        {areas.length ? <WeekAreas plan={plan} week={week} stages={areas} /> : <p className="pl-none">Nenhuma outra área tem algo para esta semana.</p>}
      </section>
      <Auto key={id} label="Anotação desta semana (opcional)" value={cycle?.notes[id]} onSave={(v) => plan.patch('mes', month, (c) => ({ notes: { ...c.notes, [id]: v } }))} />
    </>
  )
}

/** O mês planejado: o resumo, com tudo reabrível. */
function Finish({ plan, month, steps, onStep }: { plan: Planning; month: string; steps: PlanStep[]; onStep: (id: string) => void }) {
  const nav = usePlanNav()
  const cycle = plan.cycleOf('mes', month)
  const p = progressOf(steps, cycle)
  const weeks = steps.filter((s) => s.group === 'semanas' && cycle?.steps[s.id]?.s === 'ok').length
  const notes = Object.entries(cycle?.notes ?? {}).filter(([, v]) => v.trim())
  return (
    <>
      <section className="pl-hero">
        <div>
          <p>Está planejado</p>
          <h2>
            {cap(monthName(month))} <i>de {month.slice(0, 4)}</i>
          </h2>
          <div className="pl-acts">
            <button type="button" className="pl-b is-w" onClick={() => nav.page('/calendario', { visao: 'mes', data: `${month}-01` })}>
              Ver no Calendário
            </button>
            <button type="button" className="pl-b is-g" onClick={() => (plan.patch('mes', month, { done: false, doneAt: null, current: steps[0]?.id ?? null }), steps[0] && onStep(steps[0].id))}>
              Reabrir
            </button>
          </div>
        </div>
        <div>
          <span className="pl-pct">{p.ok}</span> {p.ok === 1 ? 'etapa revisada' : 'etapas revisadas'}
          <p>
            {p.skipped} {p.skipped === 1 ? 'pulada' : 'puladas'}, {p.left} sem ver, {weeks} {weeks === 1 ? 'semana conferida' : 'semanas conferidas'}.
          </p>
          <p>
            {cycle?.startedAt && `Começou em ${dayMonth(cycle.startedAt.slice(0, 10))}. `}
            {cycle?.doneAt && `Concluído em ${dayMonth(cycle.doneAt.slice(0, 10))}.`}
          </p>
        </div>
      </section>
      <div className="pl-two">
        <section className="pl-pan">
          <h3>Etapas</h3>
          <ul className="pl-li pl-cols">
            {steps.map((s) => (
              <li key={s.id}>
                <button type="button" className="pl-t" onClick={() => onStep(s.id)}>
                  <b>{s.name}</b>
                  <small>{cycle?.steps[s.id] ? (cycle.steps[s.id]!.s === 'ok' ? 'revisada' : 'pulada') : 'sem ver'}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <div className="pl-stack">
          <Lists plan={plan} month={month} />
          {notes.length > 0 && (
            <section className="pl-pan">
              <h3>Anotações</h3>
              {notes.map(([k, v]) => (
                <div key={k} className="pl-nt">
                  <b>{steps.find((s) => s.id === k)?.name ?? 'Etapa antiga'}</b>
                  <p>{v}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </>
  )
}

/** As prioridades e o que ela escolheu para o mês. */
export function Lists({ plan, month }: { plan: Planning; month: string }) {
  const [text, setText] = useState('')
  const cycle = plan.cycleOf('mes', month)
  const name = monthName(month)
  return (
    <>
      <section className="pl-pan" aria-label={`Prioridades de ${name}`}>
        <h3>Prioridades de {name}</h3>
        <ul className="pl-li">
          {(cycle?.priorities ?? []).map((x) => (
            <li key={x.id}>
              <span className="pl-t">
                <b>{x.text}</b>
              </span>
              <button type="button" className="pl-b is-s" aria-label={`Tirar ${x.text}`} onClick={() => plan.patch('mes', month, (c) => ({ priorities: c.priorities.filter((y) => y.id !== x.id) }))}>
                Tirar
              </button>
            </li>
          ))}
        </ul>
        <form
          className="pl-add"
          onSubmit={(e) => {
            e.preventDefault()
            const t = text.trim()
            if (t) plan.patch('mes', month, (c) => ({ priorities: [...c.priorities, { id: crypto.randomUUID(), text: t }] }))
            setText('')
          }}
        >
          <input className="input" aria-label="Nova prioridade" placeholder="Nova prioridade" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="pl-b">
            Pôr
          </button>
        </form>
      </section>
      {!!cycle?.picks.length && (
        <section className="pl-pan" aria-label={`Escolhidos para ${name}`}>
          <h3>Escolhidos para {name}</h3>
          <ul className="pl-li">
            {cycle.picks.map((x) => (
              <li key={`${x.type}${x.id}`}>
                <span className="pl-t">
                  <b>{x.title}</b>
                  <small>{activeStages(plan.prefs, 'mes').find((s) => s.id === x.stage)?.name}</small>
                </span>
                <button type="button" className="pl-b is-s" aria-label={`Tirar ${x.title}`} onClick={() => plan.patch('mes', month, (c) => ({ picks: c.picks.filter((y) => y.id !== x.id) }))}>
                  Tirar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
