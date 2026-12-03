import { useMemo, useState } from 'react'
import { CalendarDays, Columns3, GalleryHorizontalEnd, Image, LayoutGrid, List, Plus, Shapes, SquareKanban, Table } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button, Card } from '@/design-system/components'
import { useToggleTaskOn } from '@/domain/calendar-hooks'
import type { Task, TaskArea } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS } from '@/domain/pillars'
import { AREA_LABELS, PENDING_SCOPES, pendingGroups, type PendingScope } from '@/domain/tasks'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { DESTINATIONS } from '../inbox/inbox'
import { TaskDialog, type TaskDraft } from './TaskDialog'
import { BoardView, CalendarGridView, CardsView, GalleryView, KanbanView, ListView, MoodboardView, PostersView, TableView, type PendingViewProps } from './views'

type PView = 'list' | 'table' | 'kanban' | 'cards' | 'calendar' | 'gallery' | 'moodboard' | 'posters' | 'board'
const OPTIONS: ViewOption<PView>[] = [
  { id: 'list', label: 'Lista', icon: List },
  { id: 'table', label: 'Tabela', icon: Table },
  { id: 'kanban', label: 'Kanban', icon: SquareKanban, hint: 'por status' },
  { id: 'cards', label: 'Cards', icon: LayoutGrid },
  { id: 'calendar', label: 'Calendário', icon: CalendarDays, hint: 'por prazo' },
  { id: 'gallery', label: 'Galeria', icon: GalleryHorizontalEnd },
  { id: 'moodboard', label: 'Moodboard', icon: Shapes },
  { id: 'posters', label: 'Pôsteres', icon: Image },
  { id: 'board', label: 'Board', icon: Columns3, hint: 'por página' },
]
const DEFAULTS: PView[] = ['list', 'table', 'kanban']
const VIEWS: Record<PView, (p: PendingViewProps) => React.JSX.Element> = {
  list: ListView,
  table: TableView,
  kanban: KanbanView,
  cards: CardsView,
  calendar: CalendarGridView,
  gallery: GalleryView,
  moodboard: MoodboardView,
  posters: PostersView,
  board: BoardView,
}
/** A lista abre no dia; as outras visualizações mostram tudo. */
const DEFAULT_SCOPE: Record<PView, PendingScope> = { list: 'hoje', table: 'todas', kanban: 'todas', cards: 'todas', calendar: 'todas', gallery: 'todas', moodboard: 'todas', posters: 'todas', board: 'todas' }
const AREAS = DESTINATIONS.map((d) => d.value)

/** Pendências: tudo o que precisa ser feito, de todas as páginas. */
export function PendingPage() {
  const page = pageByKey('pendencias')!
  const today = todayISO()
  const tasksQ = useCollection('tasks')
  const logsData = useCollection('task_logs').data
  const logs = useMemo(() => logsData ?? [], [logsData])
  const update = useUpdate('tasks')
  const toggleOn = useToggleTaskOn()
  const views = usePageViews('pendencias', 'tasks', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<PView | null>(null)
  const view: PView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')
  const [scope, setScope] = useState<PendingScope | null>(null)
  const activeScope = scope ?? DEFAULT_SCOPE[view]
  const [areas, setAreas] = useState<TaskArea[]>([])
  const [pillar, setPillar] = useState('')
  const [editing, setEditing] = useState<Task | null>(null)
  const [draft, setDraft] = useState<TaskDraft | null>(null)

  const tasks = useMemo(
    () => (tasksQ.data ?? []).filter((t) => t.area !== 'inbox' && (!areas.length || areas.includes(t.area)) && (!pillar || (pillar === 'none' ? !t.pillar : t.pillar === pillar))),
    [tasksQ.data, areas, pillar],
  )
  const groups = useMemo(() => pendingGroups(tasks, logs, activeScope, today), [tasks, logs, activeScope, today])
  const counts = useMemo(() => {
    const all = (tasksQ.data ?? []).filter((t) => t.area !== 'inbox')
    const g = pendingGroups(all, logs, 'hoje', today)
    return { late: g.find((x) => x.key === 'late')?.entries.length ?? 0, today: g.find((x) => x.key === today)?.entries.filter((e) => !e.done).length ?? 0 }
  }, [tasksQ.data, logs, today])

  const View = VIEWS[view]
  const props: PendingViewProps = {
    groups,
    tasks,
    logs,
    today,
    onToggle: toggleOn,
    onOpen: setEditing,
    onPatch: (t, patch) => update.mutate({ id: t.id, patch }),
    onNew: (d) => setDraft({ ...d, area: d.area && d.area !== 'inbox' ? d.area : undefined }),
  }
  const toggleArea = (a: TaskArea) => setAreas((list) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]))

  return (
    <>
      <PageHeader page={page}>
        <p className="mb-0 mt-2 text-sm font-semibold text-ink" aria-live="polite">
          {counts.today === 0 ? 'Nada pendente para hoje.' : `${counts.today} para hoje.`}
          {counts.late > 0 && <span className="text-[color:var(--v-status-atrasado)]"> {counts.late === 1 ? '1 atrasada.' : `${counts.late} atrasadas.`}</span>}
        </p>
      </PageHeader>
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-32 pt-6 tablet:px-8 tablet:pb-24">
        <div className="page-toolbar">
          <ViewTabs
            label="Visualização"
            options={OPTIONS}
            enabled={views.enabled}
            value={view}
            onChange={(v) => {
              setPicked(v)
              setScope(null)
            }}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Pendências" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
            <Button size="sm" onClick={() => setDraft({ dueDate: activeScope === 'hoje' ? today : undefined })}>
              <Plus /> Nova pendência
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {view !== 'calendar' && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Período">
              {PENDING_SCOPES.map((s) => (
                <button key={s.value} type="button" className="chip" aria-pressed={activeScope === s.value} onClick={() => setScope(s.value)}>
                  {s.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Páginas">
            <span className="mr-1 text-xs font-semibold text-muted">Páginas</span>
            <button type="button" className="chip" aria-pressed={!areas.length} onClick={() => setAreas([])}>
              Todas
            </button>
            {AREAS.map((a) => (
              <button key={a} type="button" className="chip" aria-pressed={areas.includes(a)} onClick={() => toggleArea(a)}>
                {AREA_LABELS[a]}
              </button>
            ))}
            <select className="select-sm ml-1" aria-label="Filtrar por pilar" value={pillar} onChange={(e) => setPillar(e.target.value)}>
              <option value="">Todos os pilares</option>
              {PILLAR_KEYS.map((k) => (
                <option key={k} value={k}>
                  {PILLARS[k].name}
                </option>
              ))}
              <option value="none">Sem pilar</option>
            </select>
          </div>
        </div>

        <Card>
          {tasksQ.isLoading ? <p className="m-0 text-sm text-muted">Carregando…</p> : <View {...props} />}
        </Card>
        <p className="m-0 text-xs text-muted">A faixa colorida é a cor do pilar (sem pilar fica cinza-lavanda). Prioridade com seta: ↑ Alta, = Média, ↓ Baixa. Itens da Caixa de entrada só aparecem aqui depois de organizados.</p>
      </div>
      <TaskDialog
        task={editing}
        draft={draft}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        }}
      />
    </>
  )
}
