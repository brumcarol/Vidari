import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ListChecks, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { MiniRoutine, RoutineBlock, RoutineFrequency, RoutineLog } from '@/domain/entities'
import { durationLabel, leafKeys, routineMinutes, stepTree, toggleStep, type StepNode } from '@/domain/mini-routines'
import { daysBetween, monthEndOf, monthStartOf, weekStartOf } from '@/domain/habits'
import { PILLARS } from '@/domain/pillars'
import { describeRoutine, routineDoneDates, routineDueOn, routineFrequencyOf, routineIsFlexible, routinePeriodOf, routineTargetOf } from '@/domain/routine'
import { useToggleRoutine } from '@/domain/day'
import { addDaysISO, dayMonth, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, longDayFmt, monthFmt, noon, pillarStyle } from '../calendar/shared'
import { ItemDialog, type ItemTarget } from '../calendar/ItemDialog'
import { PageHeader } from '../common/PageHeader'
import { calendarItemsOn } from '@/domain/calendar'
import { onlyRoutine } from '@/domain/catalog'
import { ChainView } from '../catalog/Chain'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { TimelineView } from '../catalog/Timeline'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { Nav } from '../habits/views'
import { RoutineDialog, type RoutineDraft } from './RoutineDialog'
import { RoutineListView, RoutineTableView } from './views-more'
import { MiniRoutinesDialog } from './MiniRoutinesDialog'
import { leafCount, leafDoneCount, StepsChecklist } from './StepsChecklist'

const IDS = ['day', 'week', 'month', 'timeline', 'list', 'table', 'chain'] as const
type RView = (typeof IDS)[number] | AnyView
const isOwn = (v: RView) => (IDS as readonly string[]).includes(v)
type Filter = 'todas' | 'espiritual'
const OPTIONS = allViewOptions(IDS)
const DEFAULTS: RView[] = ['day', 'week', 'month']
const VIEW_FREQ: Partial<Record<RView, RoutineFrequency>> = { day: 'diario', week: 'semanal', month: 'mensal' }
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WD_NAME = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const shortFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const short = (iso: string) => shortFmt.format(noon(iso)).replace('.', '')
const byTime = (a: RoutineBlock, b: RoutineBlock) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99') || a.position - b.position

interface Ctx {
  blocks: RoutineBlock[]
  logs: RoutineLog[]
  minis: MiniRoutine[]
  /** marcar/desmarcar um passo (ou mini rotina) num dia */
  onToggleStep: (b: RoutineBlock, iso: string, nodes: StepNode[], node: StepNode, v: boolean) => void
  today: string
  date: string
  onDate: (iso: string) => void
  /** marcar/desmarcar uma atividade num dia */
  onToggle: (b: RoutineBlock, iso: string, done: boolean) => void
  onEdit: (b: RoutineBlock) => void
  onOpen: (b: RoutineBlock, iso: string) => void
}

/** Rotina (aba do Calendário): o que se faz todo dia, toda semana e todo mês, com check de cada vez. */
export function RoutinePage({ top }: { top?: ReactNode }) {
  const page = pageByKey('calendario')!
  const today = todayISO()
  const blocksQ = useCollection('routine_blocks')
  const logsData = useCollection('routine_logs').data
  const logs = useMemo(() => logsData ?? [], [logsData])
  const minisData = useCollection('mini_routines').data
  const minis = useMemo(() => minisData ?? [], [minisData])
  const [minisOpen, setMinisOpen] = useState(false)
  const toggle = useToggleRoutine()
  const views = usePageViews('rotina', 'routine_blocks', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<RView | null>(null)
  const view: RView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'day')
  const [filter, setFilter] = useState<Filter>('todas')
  const [date, setDate] = useState(today)
  const [editing, setEditing] = useState<RoutineBlock | null>(null)
  const [draft, setDraft] = useState<RoutineDraft | null>(null)
  const [target, setTarget] = useState<ItemTarget | null>(null)

  const all = useMemo(() => [...(blocksQ.data ?? [])].sort(byTime), [blocksQ.data])
  const blocks = filter === 'espiritual' ? all.filter((b) => b.spiritual) : all
  const onToggle = (b: RoutineBlock, iso: string, done: boolean) => {
    if (iso > today) return
    const log = logs.find((l) => l.routineBlockId === b.id && l.date === iso)
    const leaves = b.steps?.length ? leafKeys(stepTree(b.steps, minis)) : []
    toggle(b.id, iso, log?.id ?? null, done, leaves.length ? (done ? leaves : []) : undefined)
  }
  const onToggleStep = (b: RoutineBlock, iso: string, nodes: StepNode[], node: StepNode, v: boolean) => {
    if (iso > today) return
    const log = logs.find((l) => l.routineBlockId === b.id && l.date === iso)
    const r = toggleStep(nodes, stepsDoneOf(log, nodes), node, v)
    toggle(b.id, iso, log?.id ?? null, r.done, r.stepsDone)
  }
  const calData = useMemo(() => onlyRoutine(blocks, logs), [blocks, logs])
  const itemsOn = useCallback((iso: string) => calendarItemsOn(calData, iso, null), [calData])
  const byId = new Map(all.map((b) => [b.id, b]))
  const chainRows = blocks
    .filter((b) => !b.onlyDate)
    .map((b) => {
      const d = routineDoneDates(logs, b.id)
      return {
        id: b.id,
        name: b.title,
        sub: [b.pillar ? PILLARS[b.pillar].name : null, describeRoutine(b)].filter(Boolean).join(' · '),
        pillar: b.pillar ?? null,
        isDone: (iso: string) => d.has(iso),
        isDue: (iso: string) => routineDueOn(b, iso),
        streak: routineIsFlexible(b) ? `${[...d].filter((x) => x > addDaysISO(today, -30)).length} vezes nos últimos 30 dias` : undefined,
      }
    })
  const ctx: Ctx = { blocks, logs, minis, onToggleStep, today, date, onDate: setDate, onToggle, onEdit: setEditing, onOpen: (b, iso) => setTarget({ kind: 'routine', id: b.id, date: iso }) }

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-32 pt-6 tablet:px-8 tablet:pb-24">
        {top}
        <div className="page-toolbar">
          <ViewTabs label="Visualização da rotina" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar rotina">
            {(['todas', 'espiritual'] as Filter[]).map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === 'todas' ? 'Todas' : 'Espiritual'}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Rotina" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
            <Button size="sm" variant="secondary" onClick={() => setMinisOpen(true)}>
              <ListChecks /> Mini rotinas
            </Button>
            <Button size="sm" onClick={() => setDraft({ frequency: VIEW_FREQ[view] ?? 'diario', spiritual: filter === 'espiritual' })}>
              <Plus /> Nova atividade
            </Button>
          </div>
        </div>

        {blocksQ.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : all.length === 0 ? (
          <div className="card">
            <EmptyState title="Nenhuma atividade na rotina ainda" ornament="laurel">
              <p className="m-0">Crie a primeira: diária, semanal (em dias fixos ou X vezes por semana) ou mensal (em dias do mês ou X vezes no mês).</p>
              <Button className="mt-3" onClick={() => setDraft({ frequency: VIEW_FREQ[view] ?? 'diario' })}>
                Criar atividade
              </Button>
            </EmptyState>
          </div>
        ) : (
          <>
            {view === 'day' && <DayRoutine {...ctx} />}
            {view === 'week' && <WeekRoutine {...ctx} />}
            {view === 'month' && <MonthRoutine {...ctx} />}
            {view === 'timeline' && <TimelineView itemsOn={itemsOn} date={date} today={today} onDate={setDate} onOpenItem={(it, iso) => setTarget({ kind: 'routine', id: it.id, date: iso })} empty="Nenhuma atividade com horário nesta semana." />}
            {view === 'list' && <RoutineListView blocks={blocks} logs={logs} today={today} onToggle={onToggle} onEdit={setEditing} />}
            {view === 'table' && <RoutineTableView blocks={blocks} logs={logs} today={today} onToggle={onToggle} onEdit={setEditing} />}
            {!isOwn(view) && <ForeignView key={view} id={view} data={calData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
            {view === 'chain' && <ChainView rows={chainRows} today={today} onToggle={(id, iso, v) => byId.get(id) && onToggle(byId.get(id)!, iso, v)} onOpen={(id) => byId.get(id) && setEditing(byId.get(id)!)} />}
          </>
        )}
      </div>
      <RoutineDialog
        block={editing}
        draft={draft}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        }}
      />
      <ItemDialog target={target} onClose={() => setTarget(null)} />
      <MiniRoutinesDialog open={minisOpen} onOpenChange={setMinisOpen} />
    </>
  )
}

/* ---------------- partes comuns ---------------- */

function Name({ b, sub, onClick }: { b: RoutineBlock; sub: string; onClick: () => void }) {
  return (
    <span className="h-name flex min-w-0 flex-col">
      <button type="button" className="pend-title" onClick={onClick}>
        {b.title}
      </button>
      <span className="text-xs text-muted">
        {b.pillar ? `${PILLARS[b.pillar].name} · ` : ''}
        {sub}
        {b.spiritual && <span className="routine-spiritual"> · ✦ espiritual</span>}
      </span>
    </span>
  )
}

function BigCheck({ done, disabled, label, onChange }: { done: boolean; disabled?: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={label} disabled={disabled} className={cn('h-check', done && 'is-on')} onClick={() => onChange(!done)}>
      {done && <Check className="h-4 w-4" />}
    </button>
  )
}

const timeOf = (b: RoutineBlock) => (b.startTime ? `${b.startTime}${b.endTime ? `–${b.endTime}` : ''}` : '')

/* ---------------- Diária ---------------- */

function DayRoutine({ blocks, logs, minis, today, date, onDate, onToggle, onToggleStep, onOpen }: Ctx) {
  const future = date > today
  const due = blocks.filter((b) => routineDueOn(b, date))
  const doneOn = (b: RoutineBlock) => logs.some((l) => l.routineBlockId === b.id && l.date === date && l.done)
  const daily = due.filter((b) => routineFrequencyOf(b) === 'diario')
  const weekly = due.filter((b) => routineFrequencyOf(b) === 'semanal')
  const monthly = due.filter((b) => routineFrequencyOf(b) === 'mensal')
  const doneCount = due.filter(doneOn).length

  const row = (b: RoutineBlock) => <DayRow key={b.id} b={b} log={logs.find((l) => l.routineBlockId === b.id && l.date === date) ?? null} minis={minis} date={date} future={future} onToggle={onToggle} onToggleStep={onToggleStep} onOpen={onOpen} />

  return (
    <div className="flex flex-col gap-5">
      <Nav
        label={capitalize(longDayFmt.format(noon(date)))}
        onPrev={() => onDate(addDaysISO(date, -1))}
        onNext={() => onDate(addDaysISO(date, 1))}
        prevLabel="Dia anterior"
        nextLabel="Próximo dia"
        extra={
          date !== today && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Hoje
            </button>
          )
        }
      />
      {future && <p className="m-0 text-sm text-muted">Dia que ainda não chegou: dá para ver, mas o check fica para o dia.</p>}
      <section className="card">
        <header className="card-head">
          <h2 className="card-title">
            {date === today ? 'Hoje' : 'Neste dia'} · {doneCount} de {due.length}
          </h2>
        </header>
        {daily.length ? <div className="flex flex-col gap-1.5">{daily.map(row)}</div> : <p className="m-0 text-sm text-muted">Nenhuma atividade diária neste dia.</p>}
        <h3 className="routine-sub">Da semana, {date === today ? 'hoje' : 'neste dia'}</h3>
        {weekly.length ? <div className="flex flex-col gap-1.5">{weekly.map(row)}</div> : <p className="m-0 text-sm text-muted">Nada da semana marcado para este dia.</p>}
        <h3 className="routine-sub">Do mês, {date === today ? 'hoje' : 'neste dia'}</h3>
        {monthly.length ? <div className="flex flex-col gap-1.5">{monthly.map(row)}</div> : <p className="m-0 text-sm text-muted">Nada do mês marcado para este dia.</p>}
      </section>
      <p className="m-0 text-xs text-muted">As de “X vezes por semana” e “X vezes no mês” ficam nas abas Semanal e Mensal, onde dá para marcar em qualquer dia.</p>
    </div>
  )
}

/** Passos feitos num dia: com a atividade marcada inteira, todos. */
function stepsDoneOf(log: RoutineLog | null | undefined, nodes: StepNode[]) {
  if (log?.done) return leafKeys(nodes)
  return log?.stepsDone ?? []
}

/** Uma atividade na visão diária: horário, duração e os passos (que abrem e fecham). */
function DayRow({ b, log, minis, date, future, onToggle, onToggleStep, onOpen }: { b: RoutineBlock; log: RoutineLog | null; minis: MiniRoutine[]; date: string; future: boolean } & Pick<Ctx, 'onToggle' | 'onToggleStep' | 'onOpen'>) {
  const [open, setOpen] = useState(false)
  const nodes = useMemo(() => stepTree(b.steps, minis), [b.steps, minis])
  const isDone = !!log?.done
  const done = new Set(stepsDoneOf(log, nodes))
  const total = leafCount(nodes)
  const dur = durationLabel(routineMinutes(b, nodes))
  return (
    <div className={cn('h-row routine-day-row', isDone && 'is-done', nodes.length > 0 && 'has-steps')} style={pillarStyle(b.pillar)}>
      <div className="routine-day-head">
        <BigCheck done={isDone} disabled={future} label={`Feito: ${b.title}`} onChange={(v) => onToggle(b, date, v)} />
        <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-muted">{b.startTime ?? ''}</span>
        <Name b={b} sub={describeRoutine(b)} onClick={() => onOpen(b, date)} />
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {dur && <span className="dur-chip">{dur}</span>}
          {total > 0 && (
            <button type="button" className="step-toggle" aria-expanded={open} aria-label={`${open ? 'Fechar' : 'Ver'} os passos de ${b.title}`} onClick={() => setOpen(!open)}>
              {leafDoneCount(nodes, done)} de {total}
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
            </button>
          )}
        </span>
      </div>
      {open && total > 0 && <StepsChecklist nodes={nodes} done={done} disabled={future} label={`Passos de ${b.title}`} onToggle={(n, v) => onToggleStep(b, date, nodes, n, v)} />}
    </div>
  )
}

/* ---------------- Semanal ---------------- */

function WeekRoutine({ blocks, logs, today, date, onDate, onToggle, onEdit }: Ctx) {
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const days = daysBetween(start, end)
  const list = blocks.filter((b) => !b.onlyDate && routineFrequencyOf(b) !== 'mensal')
  const groups: { label: string; items: RoutineBlock[] }[] = [
    { label: 'Diárias', items: list.filter((b) => routineFrequencyOf(b) === 'diario') },
    { label: 'Semanais', items: list.filter((b) => routineFrequencyOf(b) === 'semanal') },
  ]
  return (
    <div className="flex flex-col gap-5">
      <Nav
        label={`${short(start)} a ${short(end)}`}
        onPrev={() => onDate(addDaysISO(start, -7))}
        onNext={() => onDate(addDaysISO(start, 7))}
        prevLabel="Semana anterior"
        nextLabel="Próxima semana"
        extra={
          (today < start || today > end) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Esta semana
            </button>
          )
        }
      />
      {groups.map((g) =>
        g.items.length ? (
          <section key={g.label} className="card">
            <header className="card-head">
              <h2 className="card-title">{g.label}</h2>
            </header>
            <div className="flex flex-col gap-1.5">
              {g.items.map((b) => {
                const done = routineDoneDates(logs, b.id)
                const flex = routineIsFlexible(b)
                const count = days.filter((d) => done.has(d)).length
                return (
                  <div key={b.id} className="h-row" style={pillarStyle(b.pillar)}>
                    <Name b={b} sub={[describeRoutine(b), timeOf(b)].filter(Boolean).join(' · ')} onClick={() => onEdit(b)} />
                    {flex && (
                      <b className="text-xs tabular-nums">
                        {count}/{routineTargetOf(b)} na semana
                      </b>
                    )}
                    <DayDots title={b.title} days={days} done={done} today={today} isDue={(iso) => flex || routineDueOn(b, iso)} labelOf={(iso, i) => `${WD_NAME[i]} ${Number(iso.slice(8))}`} short={(_, i) => WD[i]!} onToggle={(iso, v) => onToggle(b, iso, v)} />
                  </div>
                )
              })}
            </div>
          </section>
        ) : null,
      )}
      {!list.length && <p className="m-0 text-sm text-muted">Nenhuma atividade diária ou semanal{blocks.length ? ' com este filtro' : ''}.</p>}
      <p className="m-0 text-xs text-muted">Toque no dia para marcar. Dias apagados não são dias da atividade; os que ainda não chegaram ficam bloqueados.</p>
    </div>
  )
}

function DayDots({
  title,
  days,
  done,
  today,
  isDue,
  labelOf,
  short: shortOf,
  onToggle,
}: {
  title: string
  days: string[]
  done: Set<string>
  today: string
  isDue: (iso: string) => boolean
  labelOf: (iso: string, i: number) => string
  short: (iso: string, i: number) => string
  onToggle: (iso: string, done: boolean) => void
}) {
  return (
    <span className="routine-dots" role="group" aria-label={`Dias de ${title}`}>
      {days.map((iso, i) => {
        const due = isDue(iso)
        const isDone = done.has(iso)
        return (
          <button
            key={iso}
            type="button"
            role="checkbox"
            aria-checked={isDone}
            disabled={iso > today || (!due && !isDone)}
            className={cn('h-day', isDone && 'is-on', !due && 'is-off', iso === today && 'is-today')}
            aria-label={`${title}, ${labelOf(iso, i)}${iso > today ? ': ainda não chegou' : !due ? ': não é dia' : isDone ? ': feito' : ': não feito'}`}
            onClick={() => onToggle(iso, !isDone)}
          >
            {shortOf(iso, i)}
          </button>
        )
      })}
    </span>
  )
}

/* ---------------- Mensal ---------------- */

function MonthRoutine({ blocks, logs, today, date, onDate, onToggle, onEdit }: Ctx) {
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const days = daysBetween(first, last)
  const list = blocks.filter((b) => !b.onlyDate && routineFrequencyOf(b) === 'mensal')
  const shift = (d: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    onDate(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 10))
  }
  return (
    <div className="flex flex-col gap-5">
      <Nav
        label={capitalize(monthFmt.format(noon(first)))}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
        prevLabel="Mês anterior"
        nextLabel="Próximo mês"
        extra={
          (today < first || today > last) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Este mês
            </button>
          )
        }
      />
      <section className="card">
        {list.length === 0 ? (
          <p className="m-0 text-sm text-muted">Nenhuma atividade mensal{blocks.length ? ' com este filtro' : ''}. Use “Nova atividade” e escolha Mensal.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {list.map((b) => {
              const done = routineDoneDates(logs, b.id)
              const flex = routineIsFlexible(b)
              const p = routinePeriodOf(b, first)
              const doneDays = days.filter((d) => done.has(d))
              const fixed = days.filter((d) => routineDueOn(b, d))
              const next = fixed.find((d) => d >= today && !done.has(d))
              const status = doneDays.length
                ? `feito em ${doneDays.map(dayMonth).join(', ')}`
                : next && p.from <= today && today <= p.to
                  ? next === today
                    ? 'é hoje'
                    : `próxima em ${Math.round((noon(next).getTime() - noon(today).getTime()) / 864e5)} ${next === addDaysISO(today, 1) ? 'dia' : 'dias'}`
                  : ''
              return (
                <div key={b.id} className="h-row" style={pillarStyle(b.pillar)}>
                  <Name b={b} sub={[describeRoutine(b), timeOf(b), status].filter(Boolean).join(' · ')} onClick={() => onEdit(b)} />
                  <b className="text-xs tabular-nums">
                    {doneDays.length}/{routineTargetOf(b)}
                  </b>
                  <DayDots
                    title={b.title}
                    days={flex ? days : fixed}
                    done={done}
                    today={today}
                    isDue={() => true}
                    labelOf={(iso) => `dia ${Number(iso.slice(8))}`}
                    short={(iso) => String(Number(iso.slice(8)))}
                    onToggle={(iso, v) => onToggle(b, iso, v)}
                  />
                </div>
              )
            })}
          </div>
        )}
      </section>
      <p className="m-0 text-xs text-muted">Mensal pode ser em dias fixos do mês ou X vezes no mês, em qualquer dia. A mensal também aparece na visão mensal do Calendário.</p>
    </div>
  )
}
