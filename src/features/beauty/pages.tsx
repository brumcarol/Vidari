import { useState, type CSSProperties } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowLeft, Pencil, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Checkbox, EmptyState, Segmented, SelectField } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { BEAUTY_PRODUCT_STATUS_LABELS, BEAUTY_PRODUCT_STATUSES, PRIORITY_LABELS, type BeautyArea, type BeautyCare, type BeautyProduct, type BeautyProductStatus, type BeautyTask, type RoutineBlock, type Task } from '@/domain/entities'
import { areaLabel, careProductIds, isNearEnd, routineItemsOn, SUGGESTED_AREAS } from '@/domain/beauty'
import { describeWhen, houseItemsOn, monthRange, weekRange } from '@/domain/house'
import { isOpen, useToggleTask } from '@/domain/hooks'
import { effectiveStatus } from '@/domain/statuses'
import { addDaysISO, dateShort, dateWithWeekday, relativeDay, todayISO, weekdayOfISO } from '@/lib/format'
import { matchesItem } from '@/lib/search'
import { cn } from '@/lib/cn'
import { StatusBadge } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { StatStrip } from '../common/StatStrip'
import { HubPanel, PanelBars, PanelEmpty, PanelRow } from '../common/HubPanel'
import { SearchBox } from '../common/SearchBox'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { PeekPencil } from '../calendar/ItemPencil'
import { Photo } from '../explore/PhotoField'
import { useOpenItem } from '../item/useOpenItem'
import { AreaDialog, BeautyRoutineDialog, BeautyTaskDialog, CareDialog, PackDialog, ProductDialog, type TaskDraft } from './dialogs'
import { areaOf, BEAUTY_COLOR, BeautyCheck, BeautyDayList, beautyDay, NearEndRow, ProductCard, productTail } from './parts'
import { useBeauty, type Beauty } from './useBeauty'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
const WEEK_SHORT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** Quantas vezes a Beleza pedia e quantas foram feitas, de `from` até `to` (tarefas e rotinas). */
function countRange(beauty: Beauty, from: string, to: string, areaId?: string | null) {
  let total = 0
  let done = 0
  for (let d = from; d <= to; d = addDaysISO(d, 1)) {
    for (const it of houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, d, false, 'beautyTaskId')) {
      if (areaId !== undefined && (it.task.areaId ?? null) !== areaId) continue
      total++
      if (it.done) done++
    }
    if (areaId === undefined)
      for (const it of routineItemsOn(beauty.routines, beauty.logs, d)) {
        total++
        if (it.done) done++
      }
  }
  return { total, done }
}

const nearEnd = (beauty: Beauty) =>
  beauty.products
    .filter((p) => isNearEnd(p, beauty.stats.get(p.id)!))
    .sort((a, b) => (beauty.stats.get(a.id)!.daysLeft ?? 999) - (beauty.stats.get(b.id)!.daysLeft ?? 999))

/** Tarefas de uma vez só (pendências de Beleza) abertas. */
const openLoose = (beauty: Beauty) => beauty.loose.filter((t) => isOpen(t)).sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9') || a.position - b.position)

function LooseRow({ task, beauty, today, onOpen }: { task: Task; beauty: Beauty; today: string; onOpen: () => void }) {
  const toggle = useToggleTask()
  const area = areaOf(beauty, task.beautyAreaId)
  return (
    <div className={cn('pend-row', !isOpen(task) && 'is-done')} style={{ '--p': area?.color ?? BEAUTY_COLOR } as CSSProperties}>
      <Checkbox checked={!isOpen(task)} onChange={(v) => toggle(task, v)} label={`Concluir: ${task.title}`} />
      <button type="button" className="pend-title flex-1 text-left" onClick={onOpen}>
        {task.title}
      </button>
      <span className="text-xs text-muted">{['uma vez', task.dueDate ? dateShort(task.dueDate) : null, area ? areaLabel(area) : null].filter(Boolean).join(' · ')}</span>
      <StatusBadge status={effectiveStatus(task, today)} />
      <PeekPencil tipo="tarefa" id={task.id} title={task.title} date={task.dueDate} />
    </div>
  )
}

/* ================= Beleza (visão geral) ================= */

export function BeautyHome() {
  const page = pageByKey('beleza')!
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const today = todayISO()
  const [areaNew, setAreaNew] = useState(false)
  const [buying, setBuying] = useState<BeautyProduct | null>(null)
  const day = beautyDay(beauty, today)
  const week = weekRange(today)
  const weekCount = countRange(beauty, week.from, week.to)
  const near = nearEnd(beauty)
  const loose = openLoose(beauty)
  const looseNow = loose.filter((t) => t.dueDate && t.dueDate <= today)
  const openTask = (t: BeautyTask) => openItem('beleza', t.id)
  const openRoutine = (b: RoutineBlock) => openItem('atividade', b.id, today)

  // próximos 7 dias: tarefas e rotinas com dia marcado, e as de uma vez só com data
  const next: { key: string; title: string; date: string; late?: boolean; open: () => void }[] = []
  for (const l of day.late) next.push({ key: `l-${l.block.id}`, title: l.task.title, date: l.date, late: true, open: () => openTask(l.task) })
  for (let i = 1; i <= 7; i++) {
    const d = addDaysISO(today, i)
    for (const it of houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, d, false, 'beautyTaskId')) if (!next.some((n) => n.key === `t-${it.task.id}`)) next.push({ key: `t-${it.task.id}`, title: it.task.title, date: d, open: () => openTask(it.task) })
    for (const r of routineItemsOn(beauty.routines, beauty.logs, d)) if (r.block.frequency !== 'diario' && !next.some((n) => n.key === `r-${r.block.id}`)) next.push({ key: `r-${r.block.id}`, title: r.block.title, date: d, open: () => openRoutine(r.block) })
  }
  for (const t of loose.filter((x) => x.dueDate && x.dueDate > today && x.dueDate <= addDaysISO(today, 30))) next.push({ key: `u-${t.id}`, title: t.title, date: t.dueDate!, open: () => openItem('tarefa', t.id, t.dueDate!) })
  next.sort((a, b) => a.date.localeCompare(b.date))

  const areaRows = beauty.areas.map((a) => ({ a, c: countRange(beauty, week.from, week.to, a.id) }))
  const recent = [
    ...beauty.logs.filter((l) => l.done && l.date <= today && beauty.beautyBlocks.some((b) => b.id === l.routineBlockId)).map((l) => {
      const b = beauty.beautyBlocks.find((x) => x.id === l.routineBlockId)!
      const t = b.beautyTaskId ? beauty.tasks.find((x) => x.id === b.beautyTaskId) : null
      const n = beauty.uses.filter((u) => u.routineBlockId === b.id && u.date === l.date).length
      return { key: l.id, date: l.date, title: t?.title ?? b.title, sub: n ? `${n} ${n === 1 ? 'produto' : 'produtos'}` : null, open: () => (t ? openTask(t) : openRoutine(b)) }
    }),
    ...beauty.careLogs.map((r) => ({ key: r.id, date: r.date, title: beauty.careOf(r.careId)?.title ?? 'Cuidado', sub: r.note ? `“${r.note.slice(0, 60)}”` : 'resultado anotado', open: () => openItem('cuidado', r.careId) })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <SubpageHub
          parent="beleza"
          label="Partes da Beleza"
          info={{
            'beleza-areas': `${beauty.areas.length} ${beauty.areas.length === 1 ? 'área' : 'áreas'}`,
            'beleza-tarefas': `hoje ${day.tasks.filter((i) => i.done).length} de ${day.tasks.length}`,
            'beleza-rotinas': `${beauty.routines.length} ${beauty.routines.length === 1 ? 'rotina' : 'rotinas'}`,
            'beleza-cuidados': `${beauty.cares.length} ${beauty.cares.length === 1 ? 'cuidado' : 'cuidados'}`,
            'beleza-produtos': `${beauty.products.filter((p) => p.status === 'em_uso').length} em uso${near.length ? ` · ${near.length} acabando` : ''}`,
          }}
        />
        <StatStrip
          label="Resumo da beleza"
          items={[
            { label: 'Feitos hoje', value: `${day.done} de ${day.total}`, pct: day.total ? (day.done / day.total) * 100 : 0 },
            { label: 'Feitos na semana', value: `${weekCount.done} de ${weekCount.total}`, pct: weekCount.total ? (weekCount.done / weekCount.total) * 100 : 0 },
            { label: day.late.length === 1 ? 'Atrasado' : 'Atrasados', value: day.late.length, tone: 'late', pct: day.late.length ? 100 : 0 },
            { label: 'Produtos acabando', value: near.length, to: '/pilares/beleza/produtos' },
          ]}
        />
        <HubPanel
          pageKey="beleza"
          pageLabel="Beleza"
          blocks={[
            {
              id: 'hoje',
              title: 'Hoje',
              label: 'Hoje na beleza',
              size: 'p',
              body: (
                <>
                  <BeautyDayList
                    beauty={beauty}
                    iso={today}
                    openTask={openTask}
                    openRoutine={openRoutine}
                    empty={
                      !looseNow.length ? (
                        <PanelEmpty>
                          Nada de beleza para hoje.{' '}
                          {!beauty.tasks.length && !beauty.routines.length ? (
                            <Link to={'/pilares/beleza/tarefas' as never} className="font-semibold text-brand">
                              Crie a primeira tarefa.
                            </Link>
                          ) : null}
                        </PanelEmpty>
                      ) : (
                        <></>
                      )
                    }
                  />
                  {looseNow.map((t) => (
                    <LooseRow key={t.id} task={t} beauty={beauty} today={today} onOpen={() => openItem('tarefa', t.id, t.dueDate ?? today)} />
                  ))}
                </>
              ),
            },
            {
              id: 'proximos',
              title: 'Próximos',
              size: 'p',
              body: next.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Próximos cuidados">
                  {next.slice(0, 8).map((n) => (
                    <li key={n.key} className={cn('pend-row', n.late && 'is-late')} style={{ '--p': n.late ? 'var(--v-status-atrasado)' : BEAUTY_COLOR } as CSSProperties}>
                      <button type="button" className="pend-title flex-1 text-left" onClick={n.open}>
                        {n.title}
                      </button>
                      <span className={cn('text-xs', n.late ? 'font-semibold text-[color:var(--v-status-atrasado)]' : 'text-muted')}>{n.late ? `atrasado · ${relativeDay(n.date, today) ?? dateShort(n.date)}` : (relativeDay(n.date, today) ?? dateWithWeekday(n.date))}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <PanelEmpty>Nada marcado para os próximos dias.</PanelEmpty>
              ),
            },
            {
              id: 'acabando',
              title: 'Perto de acabar',
              size: 'p',
              action: (
                <Link to={'/pilares/beleza/produtos' as never} className="text-brand">
                  produtos ›
                </Link>
              ),
              body: near.length ? (
                <div className="flex flex-col gap-1.5">
                  {near.slice(0, 6).map((p) => (
                    <NearEndRow
                      key={p.id}
                      product={p}
                      stats={beauty.stats.get(p.id)!}
                      onOpen={() => openItem('produto', p.id)}
                      action={
                        <Button size="sm" variant="secondary" onClick={() => setBuying(p)}>
                          Comprei
                        </Button>
                      }
                    />
                  ))}
                </div>
              ) : (
                <PanelEmpty>A previsão vem dos usos que você registrou e das embalagens que já terminaram. Sem dados, o app não chuta.</PanelEmpty>
              ),
            },
            {
              id: 'areas',
              title: 'Áreas',
              size: 'm',
              action: (
                <Link to={'/pilares/beleza/areas' as never} className="text-brand">
                  gerenciar ›
                </Link>
              ),
              body: areaRows.length ? (
                <PanelBars label="A semana por área" rows={areaRows.map(({ a, c }) => ({ key: a.id, label: areaLabel(a), n: c.done, max: c.total, color: a.color ?? undefined, tail: c.total ? `${c.done}/${c.total}` : '—' }))} />
              ) : (
                <PanelEmpty>
                  Nenhuma área ainda.{' '}
                  <button type="button" className="font-semibold text-brand" onClick={() => setAreaNew(true)}>
                    Criar a primeira
                  </button>
                </PanelEmpty>
              ),
            },
            {
              id: 'recentes',
              title: 'Recentes',
              size: 'm',
              body: recent.length ? (
                <div className="flex flex-col">
                  {recent.map((r) => (
                    <PanelRow key={r.key} title={r.title} sub={r.sub} onOpen={r.open} end={<span className="text-xs text-muted">{relativeDay(r.date, today) ?? dateShort(r.date)}</span>} />
                  ))}
                </div>
              ) : (
                <PanelEmpty>O que você fizer (checks e resultados anotados) aparece aqui.</PanelEmpty>
              ),
            },
          ]}
        />
      </div>
      <AreaDialog beauty={beauty} area={null} creating={areaNew} onOpenChange={(o) => !o && setAreaNew(false)} />
      <PackDialog beauty={beauty} product={buying} onOpenChange={(o) => !o && setBuying(null)} />
    </>
  )
}

/* ================= Áreas ================= */

export type AreasSearch = { area?: string }

export function BeautyAreasPage() {
  const page = pageByKey('beleza-areas')!
  const beauty = useBeauty()
  const search = useSearch({ strict: false }) as AreasSearch
  const navigate = useNavigate()
  const insert = useInsert('beauty_areas')
  const [editing, setEditing] = useState<BeautyArea | null>(null)
  const [creating, setCreating] = useState(false)
  const today = todayISO()
  const week = weekRange(today)
  const drag = useDragReorder('beauty_areas', beauty.areas)
  const open = (a: BeautyArea) => navigate({ to: '/pilares/beleza/areas', search: { area: a.id } } as never)
  const current = search.area ? areaOf(beauty, search.area) : null

  if (current)
    return (
      <>
        <PageHeader page={page} />
        <AreaDetail beauty={beauty} area={current} onBack={() => navigate({ to: '/pilares/beleza/areas', search: {} } as never)} />
      </>
    )

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 text-sm text-muted">Nomes, ícones, cores e ordem são seus. Segure ⋮⋮ para mudar a ordem.</p>
          <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
            <Plus /> Nova área
          </Button>
        </div>
        {beauty.areas.length ? (
          <div className="beauty-areas" {...drag.gridProps}>
            {beauty.areas.map((a) => {
              const c = countRange(beauty, week.from, week.to, a.id)
              const nCares = beauty.cares.filter((x) => x.areaId === a.id).length
              const nProducts = beauty.products.filter((x) => x.areaId === a.id).length
              const nTasks = beauty.tasks.filter((x) => x.areaId === a.id).length
              return (
                <div key={a.id} {...drag.rowProps(a.id)} className={cn('beauty-area', drag.rowProps(a.id).className)} style={{ '--c': a.color ?? BEAUTY_COLOR } as CSSProperties}>
                  <DragHandle {...drag.handleProps(a.id, a.name)} className="beauty-area-grip" />
                  <button type="button" className="beauty-area-main" onClick={() => open(a)}>
                    <span className="beauty-area-icon" aria-hidden>
                      {a.icon ?? '✨'}
                    </span>
                    <b>{a.name}</b>
                    <small>
                      {nCares} {nCares === 1 ? 'cuidado' : 'cuidados'} · {nTasks} {nTasks === 1 ? 'tarefa' : 'tarefas'} · {nProducts} {nProducts === 1 ? 'produto' : 'produtos'}
                    </small>
                    <span className="house-bar" role="img" aria-label={`Semana: ${c.done} de ${c.total}`}>
                      <i style={{ width: `${c.total ? Math.round((c.done / c.total) * 100) : 0}%` }} />
                    </span>
                  </button>
                  <button type="button" className="icon-btn beauty-area-edit" aria-label={`Editar ${a.name}`} onClick={() => setEditing(a)}>
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <section className="card">
            <EmptyState title="Nenhuma área ainda">
              <p className="m-0">Comece com uma das sugestões (toque para criar) ou crie a sua.</p>
            </EmptyState>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTED_AREAS.map((s, i) => (
                <button key={s.name} type="button" className="chip" onClick={() => insert.mutate({ name: s.name, icon: s.icon, color: null, position: Date.now() + i })}>
                  {s.icon} {s.name}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      <AreaDialog beauty={beauty} area={editing} creating={creating} onOpenChange={(o) => !o && (setEditing(null), setCreating(false))} />
    </>
  )
}

function AreaDetail({ beauty, area, onBack }: { beauty: Beauty; area: BeautyArea; onBack: () => void }) {
  const openItem = useOpenItem()
  const today = todayISO()
  const [editing, setEditing] = useState(false)
  const [newCare, setNewCare] = useState(false)
  const [newTask, setNewTask] = useState(false)
  const [newProduct, setNewProduct] = useState(false)
  const cares = beauty.cares.filter((c) => c.areaId === area.id)
  const tasks = beauty.tasks.filter((t) => t.areaId === area.id)
  const products = beauty.products.filter((p) => p.areaId === area.id)
  const careIds = cares.map((c) => c.id)
  const routines = beauty.routines.filter((b) => b.steps?.some((s) => s.careId && careIds.includes(s.careId)))
  const loose = openLoose(beauty).filter((t) => t.beautyAreaId === area.id)
  return (
    <div className={WRAP} style={{ '--c': area.color ?? BEAUTY_COLOR } as CSSProperties}>
      <Button size="sm" variant="ghost" className="self-start" onClick={onBack}>
        <ArrowLeft /> Áreas
      </Button>
      <header className="beauty-area-head">
        <span className="beauty-area-icon is-big" aria-hidden>
          {area.icon ?? '✨'}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="m-0">{area.name}</h1>
          <p className="m-0 text-sm text-muted">
            {cares.length} {cares.length === 1 ? 'cuidado' : 'cuidados'} · {tasks.length} {tasks.length === 1 ? 'tarefa' : 'tarefas'} · {routines.length} {routines.length === 1 ? 'rotina' : 'rotinas'} · {products.length} {products.length === 1 ? 'produto' : 'produtos'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Pencil /> Editar área
          </Button>
          <Button size="sm" onClick={() => setNewCare(true)}>
            <Plus /> Novo cuidado
          </Button>
        </div>
      </header>
      <div className="house-cols">
        <section className="card flex flex-col gap-2" aria-label="Tarefas da área">
          <div className="flex items-center gap-2">
            <h2 className="house-h2">Tarefas</h2>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setNewTask(true)}>
              <Plus /> Tarefa
            </Button>
          </div>
          <BeautyDayList beauty={beauty} iso={today} areaId={area.id} openTask={(t) => openItem('beleza', t.id)} openRoutine={() => {}} empty={<></>} />
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {tasks.map((t) => (
              <li key={t.id} className="pend-row" style={{ '--p': area.color ?? BEAUTY_COLOR } as CSSProperties}>
                <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('beleza', t.id)}>
                  {t.title}
                </button>
                <span className="text-xs text-muted">{describeWhen(t)}</span>
                {t.priority && <span className="chip">{PRIORITY_LABELS[t.priority]}</span>}
              </li>
            ))}
          </ul>
          {loose.map((t) => (
            <LooseRow key={t.id} task={t} beauty={beauty} today={today} onOpen={() => openItem('tarefa', t.id, t.dueDate ?? today)} />
          ))}
          {!tasks.length && !loose.length && <p className="m-0 text-sm text-muted">Nenhuma tarefa nesta área.</p>}
        </section>
        <section className="card flex flex-col gap-2" aria-label="Rotinas e cuidados da área">
          <h2 className="house-h2">Rotinas</h2>
          {routines.length ? (
            routines.map((b) => (
              <button key={b.id} type="button" className="beauty-pick-row" onClick={() => openItem('atividade', b.id, today)}>
                <b>{b.title}</b>
                <small>{(b.steps ?? []).map((s) => s.title).join(' · ')}</small>
              </button>
            ))
          ) : (
            <p className="m-0 text-sm text-muted">Nenhuma rotina usa os cuidados desta área.</p>
          )}
          <h2 className="house-h2 mt-2">Cuidados do catálogo</h2>
          {cares.length ? <CareList beauty={beauty} cares={cares} /> : <p className="m-0 text-sm text-muted">Nenhum cuidado nesta área.</p>}
        </section>
        <section className="card flex flex-col gap-2" aria-label="Produtos da área">
          <div className="flex items-center gap-2">
            <h2 className="house-h2">Produtos</h2>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setNewProduct(true)}>
              <Plus /> Produto
            </Button>
          </div>
          {products.length ? products.map((p) => <ProductCard key={p.id} product={p} stats={beauty.stats.get(p.id)} area={area} onOpen={() => openItem('produto', p.id)} />) : <p className="m-0 text-sm text-muted">Nenhum produto nesta área.</p>}
        </section>
      </div>
      <AreaDialog beauty={beauty} area={editing ? area : null} creating={false} onOpenChange={(o) => !o && setEditing(false)} />
      <CareDialog beauty={beauty} care={null} draft={newCare ? { areaId: area.id } : null} onOpenChange={(o) => !o && setNewCare(false)} />
      <BeautyTaskDialog beauty={beauty} task={null} loose={null} draft={newTask ? { areaId: area.id } : null} onOpenChange={(o) => !o && setNewTask(false)} />
      <ProductDialog beauty={beauty} product={null} draft={newProduct ? { areaId: area.id } : null} onOpenChange={(o) => !o && setNewProduct(false)} />
    </div>
  )
}

/* ================= Tarefas ================= */

type TaskView = 'hoje' | 'semana' | 'mes' | 'todas'

export function BeautyTasksPage() {
  const page = pageByKey('beleza-tarefas')!
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const today = todayISO()
  const [view, setView] = useState<TaskView>('hoje')
  const [areaId, setAreaId] = useState<string>('todas')
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const area = areaId === 'todas' ? undefined : areaId === 'sem' ? null : areaId
  const inArea = (id: string | null | undefined) => area === undefined || (id ?? null) === area
  const loose = openLoose(beauty).filter((t) => inArea(t.beautyAreaId))
  const tasks = beauty.tasks.filter((t) => inArea(t.areaId))
  const drag = useDragReorder('beauty_tasks', tasks)
  const openTask = (t: BeautyTask) => openItem('beleza', t.id)
  const openRoutine = (b: RoutineBlock) => openItem('atividade', b.id, today)
  const week = weekRange(today)
  const month = monthRange(today)

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<TaskView>
            label="Ver tarefas"
            value={view}
            onChange={setView}
            options={[
              { value: 'hoje', label: 'Hoje' },
              { value: 'semana', label: 'Semana' },
              { value: 'mes', label: 'Mês' },
              { value: 'todas', label: 'Todas' },
            ]}
          />
          <div className="w-44">
            <SelectField label="Área" value={areaId} onChange={(e) => setAreaId(e.target.value)} options={[{ value: 'todas', label: 'Todas as áreas' }, ...beauty.areas.map((a) => ({ value: a.id, label: areaLabel(a) })), { value: 'sem', label: 'Sem área' }]} />
          </div>
          <Button size="sm" className="ml-auto" onClick={() => setDraft({ areaId: area ?? null })}>
            <Plus /> Nova tarefa
          </Button>
        </div>

        {view === 'hoje' && (
          <section className="card flex flex-col gap-2" aria-label="Tarefas de hoje">
            <h2 className="house-h2">Hoje</h2>
            <BeautyDayList beauty={beauty} iso={today} areaId={area} openTask={openTask} openRoutine={openRoutine} empty={loose.some((t) => t.dueDate && t.dueDate <= today) ? <></> : undefined} />
            {loose
              .filter((t) => t.dueDate && t.dueDate <= today)
              .map((t) => (
                <LooseRow key={t.id} task={t} beauty={beauty} today={today} onOpen={() => openItem('tarefa', t.id, t.dueDate ?? today)} />
              ))}
          </section>
        )}

        {view === 'semana' && (
          <div className="beauty-week">
            {Array.from({ length: 7 }, (_, i) => addDaysISO(week.from, i)).map((d) => {
              const its = houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, d, false, 'beautyTaskId').filter((it) => inArea(it.task.areaId))
              const rs = area === undefined ? routineItemsOn(beauty.routines, beauty.logs, d) : []
              const ls = loose.filter((t) => t.dueDate === d)
              const future = d > today
              return (
                <section key={d} className={cn('card beauty-week-day', d === today && 'is-today')} aria-label={dateWithWeekday(d)}>
                  <h3 className="m-0 text-sm">
                    {WEEK_SHORT[weekdayOfISO(d)]} · {dateShort(d)}
                    {d === today && <span className="text-brand"> · hoje</span>}
                  </h3>
                  {rs.map((r) => (future ? <FutureRow key={r.block.id} title={r.block.title} onOpen={() => openRoutine(r.block)} /> : <BeautyCheck key={r.block.id} title={r.block.title} done={r.done} onToggle={(v) => beauty.toggle(r.block.id, d, r.logId, v)} onOpen={() => openRoutine(r.block)} meta="rotina" />))}
                  {its.map((it) => (future ? <FutureRow key={it.block.id} title={it.task.title} onOpen={() => openTask(it.task)} /> : <BeautyCheck key={it.block.id} title={it.task.title} done={it.done} color={areaOf(beauty, it.task.areaId)?.color} onToggle={(v) => beauty.toggle(it.block.id, d, it.logId, v)} onOpen={() => openTask(it.task)} />))}
                  {ls.map((t) => (
                    <LooseRow key={t.id} task={t} beauty={beauty} today={today} onOpen={() => openItem('tarefa', t.id, d)} />
                  ))}
                  {!rs.length && !its.length && !ls.length && <p className="m-0 text-xs text-muted">—</p>}
                </section>
              )
            })}
          </div>
        )}

        {view === 'mes' && (
          <section className="card flex flex-col gap-2" aria-label="Tarefas do mês">
            <h2 className="house-h2">Este mês</h2>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {tasks
                .filter((t) => t.frequency === 'mensal')
                .map((t) => {
                  const c = beauty.blockOf(t) ? taskCount(beauty, t, month.from, month.to) : null
                  return (
                    <li key={t.id} className="pend-row" style={{ '--p': areaOf(beauty, t.areaId)?.color ?? BEAUTY_COLOR } as CSSProperties}>
                      <button type="button" className="pend-title flex-1 text-left" onClick={() => openTask(t)}>
                        {t.title}
                      </button>
                      <span className="text-xs text-muted">{describeWhen(t)}</span>
                      {c && <span className="text-xs tabular-nums text-muted">{`${c.done}/${c.total}`}</span>}
                    </li>
                  )
                })}
              {loose
                .filter((t) => t.dueDate && t.dueDate >= month.from && t.dueDate <= month.to)
                .map((t) => (
                  <li key={t.id}>
                    <LooseRow task={t} beauty={beauty} today={today} onOpen={() => openItem('tarefa', t.id, t.dueDate!)} />
                  </li>
                ))}
            </ul>
            {!tasks.some((t) => t.frequency === 'mensal') && !loose.some((t) => t.dueDate && t.dueDate >= month.from && t.dueDate <= month.to) && <p className="m-0 text-sm text-muted">Nada mensal ou com data neste mês.</p>}
            <p className="m-0 text-xs text-muted">O que se repete vira atividade da Rotina e aparece no Calendário, como na Casa. Uma vez só vira pendência de Beleza (aparece em Pendências).</p>
          </section>
        )}

        {view === 'todas' && (
          <section className="card flex flex-col gap-2" aria-label="Todas as tarefas de beleza">
            <h2 className="house-h2">Que se repetem</h2>
            {tasks.length ? (
              <ul className="m-0 flex list-none flex-col gap-1 p-0" {...drag.listProps}>
                {tasks.map((t) => {
                  const a = areaOf(beauty, t.areaId)
                  const row = drag.rowProps(t.id)
                  return (
                    <li key={t.id} {...row} className={cn('pend-row', row.className)} style={{ '--p': a?.color ?? BEAUTY_COLOR } as CSSProperties}>
                      <DragHandle {...drag.handleProps(t.id, t.title)} />
                      <button type="button" className="pend-title flex-1 text-left" onClick={() => openTask(t)}>
                        {t.title}
                      </button>
                      <span className="text-xs text-muted">{[describeWhen(t), t.minutes ? `${t.minutes} min` : null, a ? areaLabel(a) : null].filter(Boolean).join(' · ')}</span>
                      {t.priority && <span className="chip">{PRIORITY_LABELS[t.priority]}</span>}
                      {!beauty.inRoutine(t) && <span className="chip">fora da rotina</span>}
                      <PeekPencil tipo="beleza" id={t.id} title={t.title} />
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="m-0 text-sm text-muted">Nenhuma tarefa que se repete.</p>
            )}
            <h2 className="house-h2 mt-3">Uma vez só</h2>
            {loose.length ? loose.map((t) => <LooseRow key={t.id} task={t} beauty={beauty} today={today} onOpen={() => openItem('tarefa', t.id, t.dueDate ?? today)} />) : <p className="m-0 text-sm text-muted">Nenhuma pendência de beleza aberta.</p>}
          </section>
        )}
      </div>
      <BeautyTaskDialog beauty={beauty} task={null} loose={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} />
    </>
  )
}

/** Quantas vezes uma tarefa pedia e foi feita no período. */
function taskCount(beauty: Beauty, t: BeautyTask, from: string, to: string) {
  let total = 0
  let done = 0
  for (let d = from; d <= to; d = addDaysISO(d, 1))
    for (const it of houseItemsOn([t], beauty.blocks, beauty.logs, d, false, 'beautyTaskId')) {
      total++
      if (it.done) done++
    }
  return { total, done }
}

function FutureRow({ title, onOpen }: { title: string; onOpen: () => void }) {
  return (
    <button type="button" className="beauty-future" onClick={onOpen}>
      {title}
    </button>
  )
}

/* ================= Rotinas ================= */

export function BeautyRoutinesPage() {
  const page = pageByKey('beleza-rotinas')!
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const today = todayISO()
  const [editing, setEditing] = useState<RoutineBlock | null>(null)
  const [creating, setCreating] = useState(false)
  const items = routineItemsOn(beauty.routines, beauty.logs, today, true)
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 text-sm text-muted">Cada etapa é um cuidado do catálogo (com os produtos dele) ou um passo solto. As etapas se marcam uma a uma.</p>
          <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
            <Plus /> Nova rotina
          </Button>
        </div>
        {beauty.routines.length ? (
          <div className="house-cols">
            {beauty.routines.map((b) => {
              const it = items.find((i) => i.block.id === b.id)
              const steps = b.steps ?? []
              const done = new Set(it?.done ? steps.map((s) => s.id) : (it?.stepsDone ?? []))
              return (
                <section key={b.id} className="card room-block" aria-label={b.title} style={{ '--c': BEAUTY_COLOR } as CSSProperties}>
                  <div className="room-block-head">
                    <h2 className="m-0">{b.title}</h2>
                    <span className="room-block-n ml-auto">{[describeWhen({ frequency: b.frequency ?? 'diario', weekdays: b.weekdays, monthDays: b.monthDays ?? [], timeOfDay: b.startTime ?? null, period: null }), `${steps.length} ${steps.length === 1 ? 'etapa' : 'etapas'}`].join(' · ')}</span>
                    <button type="button" className="icon-btn" aria-label={`Editar ${b.title}`} onClick={() => setEditing(b)}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="room-block-body">
                    {it && <BeautyCheck title={it.done ? 'Feita hoje' : 'Marcar como feita hoje'} done={it.done} onToggle={(v) => beauty.toggle(b.id, today, it.logId, v)} onOpen={() => openItem('atividade', b.id, today)} meta={steps.length ? `${done.size} de ${steps.length} etapas` : undefined} />}
                    {!it && <p className="m-0 text-xs text-muted">Hoje não é dia desta rotina.</p>}
                    <ol className="beauty-steps is-compact">
                      {steps.map((s) => (
                        <li key={s.id} className={cn(done.has(s.id) && 'is-done')}>
                          {s.careId ? (
                            <button type="button" className="pend-title text-left" onClick={() => openItem('cuidado', s.careId!)}>
                              {s.title}
                            </button>
                          ) : s.miniId ? (
                            <button type="button" className="pend-title text-left" onClick={() => openItem('mini', s.miniId!)}>
                              {s.title || 'Mini rotina'}
                            </button>
                          ) : (
                            <span>{s.title}</span>
                          )}
                          {s.product && <small className="text-muted"> · {s.product}</small>}
                        </li>
                      ))}
                    </ol>
                    {steps.some((s) => s.miniId) && <p className="m-0 text-xs text-muted">Tem mini rotina: aparece também na Rotina.</p>}
                    <Button size="sm" variant="ghost" className="self-start" onClick={() => openItem('atividade', b.id, today)}>
                      Abrir com as etapas ›
                    </Button>
                  </div>
                </section>
              )
            })}
          </div>
        ) : (
          <section className="card">
            <EmptyState title="Nenhuma rotina de beleza ainda">
              <p className="m-0">Crie uma rotina (ex.: Skincare da noite) e ponha os cuidados do catálogo em ordem. As atividades da Rotina com o pilar Beleza também aparecem aqui.</p>
            </EmptyState>
          </section>
        )}
        {beauty.minis.length > 0 && (
          <section className="card flex flex-col gap-2" aria-label="Mini rotinas de beleza">
            <h2 className="house-h2">Mini rotinas de beleza</h2>
            <p className="m-0 text-xs text-muted">As mini rotinas com o pilar Beleza (elas continuam na Rotina, do jeito que estão).</p>
            {beauty.minis.map((m) => (
              <button key={m.id} type="button" className="beauty-pick-row" onClick={() => openItem('mini', m.id)}>
                <b>{m.title}</b>
                <small>{m.steps.map((s) => s.title).filter(Boolean).join(' · ') || 'sem passos'}</small>
              </button>
            ))}
          </section>
        )}
      </div>
      <BeautyRoutineDialog beauty={beauty} routine={editing} draft={creating ? {} : null} onOpenChange={(o) => !o && (setEditing(null), setCreating(false))} />
    </>
  )
}

/* ================= Catálogo de cuidados ================= */

function CareList({ beauty, cares }: { beauty: Beauty; cares: BeautyCare[] }) {
  const openItem = useOpenItem()
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {cares.map((c) => {
        const area = areaOf(beauty, c.areaId)
        const n = careProductIds(c).length
        return (
          <li key={c.id} className="beauty-care" style={{ '--c': area?.color ?? BEAUTY_COLOR } as CSSProperties}>
            <button type="button" className="beauty-care-main" onClick={() => openItem('cuidado', c.id)}>
              {c.photos[0] ? <Photo src={c.photos[0]} alt="" className="beauty-care-photo" /> : <span className="beauty-care-photo" aria-hidden>{area?.icon ?? '✨'}</span>}
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate">{c.title}</b>
                <small className="truncate text-muted">{[`${c.steps.length} ${c.steps.length === 1 ? 'etapa' : 'etapas'}`, c.minutes ? `${c.minutes} min` : null, n ? `${n} ${n === 1 ? 'produto' : 'produtos'}` : null, c.frequency].filter(Boolean).join(' · ')}</small>
              </span>
              {c.category && <span className="chip">{c.category}</span>}
            </button>
            <PeekPencil tipo="cuidado" id={c.id} title={c.title} />
          </li>
        )
      })}
    </ul>
  )
}

export function BeautyCaresPage() {
  const page = pageByKey('beleza-cuidados')!
  const beauty = useBeauty()
  const [find, setFind] = useState('')
  const [areaId, setAreaId] = useState('todas')
  const [creating, setCreating] = useState(false)
  const list = beauty.cares.filter((c) => matchesItem(c, find) && (areaId === 'todas' || (areaId === 'sem' ? !c.areaId : c.areaId === areaId)))
  const groups = [...beauty.areas.map((a) => ({ id: a.id as string | null, label: areaLabel(a) })), { id: null, label: 'Sem área' }]
    .map((g) => ({ ...g, cares: list.filter((c) => (beauty.areas.some((a) => a.id === c.areaId) ? c.areaId : null) === g.id) }))
    .filter((g) => g.cares.length)
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="filter-bar flex flex-wrap items-end gap-2">
          <SearchBox label="Buscar cuidados" value={find} onChange={setFind} />
          <div className="w-44">
            <SelectField label="Área" value={areaId} onChange={(e) => setAreaId(e.target.value)} options={[{ value: 'todas', label: 'Todas as áreas' }, ...beauty.areas.map((a) => ({ value: a.id, label: areaLabel(a) })), { value: 'sem', label: 'Sem área' }]} />
          </div>
          <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
            <Plus /> Novo cuidado
          </Button>
        </div>
        {groups.length ? (
          <div className="house-cols">
            {groups.map((g) => (
              <section key={g.id ?? 'sem'} className="card flex flex-col gap-2" aria-label={g.label}>
                <h2 className="house-h2">{g.label}</h2>
                <CareList beauty={beauty} cares={g.cares} />
              </section>
            ))}
          </div>
        ) : (
          <section className="card">
            <EmptyState title={beauty.cares.length ? 'Nada encontrado' : 'Nenhum cuidado ainda'}>
              <p className="m-0">Cada cuidado guarda o passo a passo, os produtos (escolhidos em Produtos), o tempo e os resultados. Ele pode virar tarefa ou entrar numa rotina sem copiar nada.</p>
            </EmptyState>
          </section>
        )}
      </div>
      <CareDialog beauty={beauty} care={null} draft={creating ? { areaId: areaId !== 'todas' && areaId !== 'sem' ? areaId : null } : null} onOpenChange={(o) => !o && setCreating(false)} />
    </>
  )
}

/* ================= Produtos ================= */

type ProdSort = 'acabando' | 'nome' | 'usos'

export function BeautyProductsPage() {
  const page = pageByKey('beleza-produtos')!
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const [status, setStatus] = useState<BeautyProductStatus | 'todos'>('em_uso')
  const [areaId, setAreaId] = useState('todas')
  const [sort, setSort] = useState<ProdSort>('acabando')
  const [find, setFind] = useState('')
  const [creating, setCreating] = useState(false)
  const counts = Object.fromEntries(BEAUTY_PRODUCT_STATUSES.map((k) => [k, beauty.products.filter((p) => p.status === k).length])) as Record<BeautyProductStatus, number>
  const list = beauty.products
    .filter((p) => (status === 'todos' || p.status === status) && (areaId === 'todas' || (areaId === 'sem' ? !p.areaId : p.areaId === areaId)) && matchesItem(p, find))
    .sort((a, b) => {
      const sa = beauty.stats.get(a.id)!
      const sb = beauty.stats.get(b.id)!
      if (sort === 'nome') return a.name.localeCompare(b.name, 'pt-BR')
      if (sort === 'usos') return sb.uses - sa.uses
      return (sa.daysLeft ?? 9999) - (sb.daysLeft ?? 9999) || a.position - b.position
    })
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status dos produtos">
          {(['em_uso', 'quero', 'pausado', 'finalizado', 'descartado'] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={status === k} onClick={() => setStatus(k)}>
              {BEAUTY_PRODUCT_STATUS_LABELS[k]} {counts[k]}
            </button>
          ))}
          <button type="button" className="chip" aria-pressed={status === 'todos'} onClick={() => setStatus('todos')}>
            Todos {beauty.products.length}
          </button>
        </div>
        <div className="filter-bar flex flex-wrap items-end gap-2">
          <SearchBox label="Buscar produtos" value={find} onChange={setFind} />
          <div className="w-44">
            <SelectField label="Área" value={areaId} onChange={(e) => setAreaId(e.target.value)} options={[{ value: 'todas', label: 'Todas as áreas' }, ...beauty.areas.map((a) => ({ value: a.id, label: areaLabel(a) })), { value: 'sem', label: 'Sem área' }]} />
          </div>
          <div className="w-44">
            <SelectField
              label="Ordem"
              value={sort}
              onChange={(e) => setSort(e.target.value as ProdSort)}
              options={[
                { value: 'acabando', label: 'Acaba antes' },
                { value: 'nome', label: 'Nome' },
                { value: 'usos', label: 'Mais usados' },
              ]}
            />
          </div>
          <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
            <Plus /> Produto
          </Button>
        </div>
        {list.length ? (
          <div className="beauty-prods">
            {list.map((p) => (
              <ProductCard key={p.id} product={p} stats={beauty.stats.get(p.id)} area={areaOf(beauty, p.areaId)} onOpen={() => openItem('produto', p.id)} />
            ))}
          </div>
        ) : (
          <section className="card">
            <EmptyState title={beauty.products.length ? 'Nenhum produto aqui' : 'Nenhum produto ainda'}>
              <p className="m-0">{status === 'quero' ? 'Os produtos “Quero comprar” aparecem também na Wishlist (Beleza).' : 'Cadastre os seus produtos uma vez: os cuidados escolhem daqui, e cada uso e embalagem fica guardado.'}</p>
            </EmptyState>
          </section>
        )}
        {status === 'em_uso' && list.length > 0 && <p className="m-0 text-xs text-muted">{list.filter((p) => productTail(p, beauty.stats.get(p.id)) === 'sem previsão ainda').length ? '“Sem previsão ainda”: registre os usos e, quando uma embalagem acabar, a conta aparece (ou diga quanto ela rende).' : ''}</p>}
      </div>
      <ProductDialog beauty={beauty} product={null} draft={creating ? { areaId: areaId !== 'todas' && areaId !== 'sem' ? areaId : null, status: status === 'todos' ? 'em_uso' : status } : null} onOpenChange={(o) => !o && setCreating(false)} />
    </>
  )
}

