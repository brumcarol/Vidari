import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { cap, monthName, shiftMonth } from '@/domain/favorites'
import { isOpen } from '@/domain/hooks'
import { monthPeriod, monthWindow, rangeLabel, reviewDayOf, weekPeriod, weeksOf, type PlanKind } from '@/domain/planning'
import { useFinishCycle } from '@/domain/planning-hooks'
import { agendaOf, daysOf, fullDay, rowsOf } from '@/domain/planning-rows'
import { progressOf, stepsOf } from '@/domain/planning-stages'
import { cn } from '@/lib/cn'
import { dayMonth, formatHM, weekOrder } from '@/lib/format'
import { Lists } from './Month'
import { usePlanNav, useStageColor, type Planning } from './data'

const INITIAL = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** A capa do Planejamento: o mês de destino, até onde ela foi e o que pede atenção. */
export function Overview({ plan, month, week }: { plan: Planning; month: string; week: string }) {
  const nav = usePlanNav()
  const colorOf = useStageColor()
  const cycle = plan.cycleOf('mes', month)
  const { d } = plan
  const steps = useMemo(() => stepsOf('mes', month, plan.prefs, cycle), [month, plan.prefs, cycle])
  const p = progressOf(steps, cycle)
  const cur = steps.find((s) => s.id === cycle?.current) ?? steps.find((s) => !cycle?.steps[s.id])
  const started = !!cycle && (p.seen > 0 || !!cycle.current)
  const period = useMemo(() => monthPeriod(month), [month])
  const agenda = useMemo(() => new Map(agendaOf(d, period).map((x) => [x.iso, x.items])), [d, period])
  const asks = useMemo(() => {
    const lists = steps.filter((s) => s.stage && !cycle?.steps[s.id]).map((s) => rowsOf(s.id, d, period).filter((r) => r.sec === 'decidir').slice(0, 2).map((r) => ({ s, r })))
    return lists.flat().filter((x, i, xs) => xs.findIndex((y) => y.r.id === x.r.id) === i).slice(0, 6)
  }, [steps, cycle, d, period])
  const live = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
  const events = [...agenda.values()].flat().filter((i) => i.kind === 'event' || i.kind === 'care').length
  const nums: [number, string, string][] = [
    [events, `compromisso em ${monthName(month)}`, `compromissos em ${monthName(month)}`],
    [live(d.habits).filter((h) => !h.archived).length, 'hábito ativo', 'hábitos ativos'],
    [live(d.projects).filter((x) => x.status !== 'concluido' && x.status !== 'cancelado' && x.status !== 'pausado').length, 'projeto andando', 'projetos andando'],
    [live(d.tasks).filter((t) => t.area !== 'inbox' && isOpen(t)).length, 'pendência aberta', 'pendências abertas'],
  ]
  return (
    <>
      <section className="pl-hero" aria-label={`Planejamento de ${monthName(month)}`}>
        <div>
          <p className="pl-mnav">
            <button type="button" className="pl-ic" aria-label="Mês anterior" onClick={() => nav.go({ m: shiftMonth(month, -1) })}>
              <ChevronLeft aria-hidden />
            </button>
            {cycle?.done ? 'Está planejado' : started ? 'Você está planejando' : 'O próximo a planejar'}
            <button type="button" className="pl-ic" aria-label="Próximo mês" onClick={() => nav.go({ m: shiftMonth(month, 1) })}>
              <ChevronRight aria-hidden />
            </button>
          </p>
          <h2>
            {cap(monthName(month))} <i>de {month.slice(0, 4)}</i>
          </h2>
          <div className="pl-acts">
            <button type="button" className="pl-b is-w" onClick={() => nav.go({ parte: 'mes', m: month })}>
              {cycle?.done ? 'Ver o plano' : started && cur ? `Continuar em ${cur.name}` : `Planejar ${monthName(month)}`}
            </button>
            <button type="button" className="pl-b is-g" onClick={() => nav.go({ parte: 'semana', s: week })}>
              Revisar a próxima semana
            </button>
          </div>
        </div>
        <div>
          <span className="pl-pct">
            {p.seen} de {p.total}
          </span>{' '}
          etapas
          <div className="pl-seg" aria-hidden>
            {steps.map((s) => (
              <i key={s.id} className={cn(cycle?.steps[s.id]?.s === 'ok' && 'is-ok', cycle?.steps[s.id]?.s === 'pulada' && 'is-pu', started && s === cur && !cycle?.done && 'is-now')} />
            ))}
          </div>
          <p className="pl-leg">
            <span>
              {p.ok} {p.ok === 1 ? 'revisada' : 'revisadas'}
            </span>
            <span>
              {p.skipped} {p.skipped === 1 ? 'pulada' : 'puladas'}
            </span>
            <span>{p.left} por ver</span>
          </p>
        </div>
      </section>
      <div className="pl-nums">
        {nums.map(([v, one, many]) => (
          <div key={one}>
            <b>{v}</b>
            <span>{v === 1 ? one : many}</span>
          </div>
        ))}
      </div>
      <div className="pl-two">
        <div className="pl-stack">
          <section className="pl-pan" aria-label="Precisa de você">
            <h3>Precisa de você</h3>
            {asks.length ? (
              <ul className="pl-li">
                {asks.map(({ s, r }) => (
                  <li key={r.key} style={{ '--k': colorOf(s.group, s.stage) } as React.CSSProperties}>
                    <span className="pl-dot" aria-hidden />
                    <span className="pl-t">
                      <b>{r.title}</b>
                      <small>
                        {s.name}, {r.info}
                      </small>
                    </span>
                    <button type="button" className="pl-b is-s" aria-label={`Resolver ${r.title}`} onClick={() => nav.go({ parte: 'mes', m: month, e: s.id })}>
                      Resolver
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pl-sm">Nada pedindo decisão por aqui.</p>
            )}
          </section>
          <CalendarTasks plan={plan} month={month} week={week} />
        </div>
        <div className="pl-stack">
          <Lists plan={plan} month={month} />
          <section className="pl-pan" aria-label={`Calendário de ${monthName(month)}`}>
            <div className="pl-hd">
              <h3>
                {cap(monthName(month))} de {month.slice(0, 4)}
              </h3>
              <button type="button" className="pl-link" onClick={() => nav.page('/calendario', { visao: 'mes', data: period.from })}>
                Abrir o Calendário
              </button>
            </div>
            <div className="pl-mo">
              {weekOrder().map((w) => (
                <span key={w} aria-hidden>
                  {INITIAL[w]}
                </span>
              ))}
              {weeksOf(month).flatMap((w, i) =>
                daysOf(w).map((iso) => (
                  <button type="button" key={iso} className={cn(iso.slice(0, 7) !== month && 'is-out', !!agenda.get(iso)?.length && 'is-in')} aria-label={`${fullDay(iso)}, ${agenda.get(iso)?.length ?? 0} coisas, abrir a semana ${i + 1}`} onClick={() => nav.go({ parte: 'mes', m: month, e: `semana-${i + 1}` })}>
                    {Number(iso.slice(8))}
                  </button>
                )),
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  )
}

/** As duas tarefas do Calendário, com concluir, reabrir e adiar. */
function CalendarTasks({ plan, month, week }: { plan: Planning; month: string; week: string }) {
  const nav = usePlanNav()
  const finish = useFinishCycle()
  const [ask, setAsk] = useState<{ kind: PlanKind; key: string; day: string } | null>(null)
  const { prefs } = plan
  const win = monthWindow(month, prefs.before)
  const rows = [
    { kind: 'mes' as const, key: month, on: prefs.month, title: `Planejar ${monthName(month)}`, when: `de ${dayMonth(win.from)} a ${dayMonth(win.to)}`, day: win.to },
    { kind: 'semana' as const, key: week, on: prefs.week, title: 'Revisar a próxima semana', when: `${fullDay(reviewDayOf(week, prefs.weekday))}${prefs.time ? `, às ${formatHM(prefs.time)}` : ''}, para a semana de ${rangeLabel(weekPeriod(week))}`, day: reviewDayOf(week, prefs.weekday) },
  ]
  return (
    <section className="pl-pan" aria-label="No Calendário">
      <h3>No Calendário</h3>
      <ul className="pl-li">
        {rows.map((r) => {
          const c = plan.cycleOf(r.kind, r.key)
          return (
            <li key={r.kind} className={r.on ? undefined : 'is-off'}>
              <button type="button" className="pl-t" onClick={() => nav.go(r.kind === 'mes' ? { parte: 'mes', m: r.key } : { parte: 'semana', s: r.key })}>
                <b>{r.title}</b>
                <small>{!r.on ? 'desligada nas Configurações' : c?.done ? 'concluída' : c?.taskDate ? `adiada para ${fullDay(c.taskDate)}` : r.when}</small>
              </button>
              <span className="pl-ac">
                <button type="button" className="pl-b is-s" aria-label={`${c?.done ? 'Reabrir' : 'Concluir'}: ${r.title}`} onClick={() => finish(`${r.kind}:${r.key}`, !c?.done)}>
                  {c?.done ? 'Reabrir' : 'Concluir'}
                </button>
                {!c?.done && (
                  <button type="button" className="pl-b is-s" aria-label={`Adiar: ${r.title}`} onClick={() => setAsk({ kind: r.kind, key: r.key, day: c?.taskDate ?? r.day })}>
                    Adiar
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      <Dialog open={!!ask} onOpenChange={(o) => !o && setAsk(null)} title="Adiar" description="Muda só desta vez. O período planejado continua o mesmo.">
        {ask && (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              plan.patch(ask.kind, ask.key, { taskDate: ask.day })
              setAsk(null)
            }}
          >
            <TextField label="Novo dia" type="date" value={ask.day} onChange={(e) => setAsk({ ...ask, day: e.target.value })} required />
            <div className="flex justify-end gap-2">
              {plan.cycleOf(ask.kind, ask.key)?.taskDate && (
                <Button type="button" variant="secondary" onClick={() => (plan.patch(ask.kind, ask.key, { taskDate: null }), setAsk(null))}>
                  Voltar ao dia de sempre
                </Button>
              )}
              <Button type="submit">Adiar</Button>
            </div>
          </form>
        )}
      </Dialog>
    </section>
  )
}
