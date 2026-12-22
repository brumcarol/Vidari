import { useMemo, useRef, useState } from 'react'
import { ArrowUp, Check, FolderInput, Pencil, Trash2, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { LOCALE } from '@/config/locale'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { Button, Card, Checkbox, Dialog, EmptyState, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { Task } from '@/domain/entities'
import { isOpen } from '@/domain/hooks'
import { addDaysISO, todayISO, dateShort } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { InboxChipsContext, PillarChip } from '../common/EditChips'
import { usePeek } from '../item/peek'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ListStyleSwitch, listStyleOf } from '../common/ListStyle'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { onlyTasks } from '@/domain/catalog'
import { splitCapture } from './QuickCapture'
import { OrganizeDialog } from './OrganizeDialog'
import { usePreference } from '../prefs/usePreference'
import { SearchBox } from '../common/SearchBox'
import { capturedOn, DESTINATIONS, destinationLabel, filterInbox, INBOX_FILTERS, isInboxItem, isStale, ORIGIN_KEY, taskPatch, type InboxFilter, type TaskDestination } from './inbox'

const timeFmt = new Intl.DateTimeFormat(LOCALE.language, { hour: '2-digit', minute: '2-digit', hourCycle: LOCALE.hourCycle, timeZone: LOCALE.timeZone })
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

function capturedLabel(t: Task, today: string) {
  const day = capturedOn(t)
  const time = timeFmt.format(new Date(t.createdAt))
  if (day === today) return `Registrado hoje às ${time}`
  if (day === addDaysISO(today, -1)) return `Registrado ontem às ${time}`
  return `Registrado em ${dateShort(day)} às ${time}`
}

const IDS = ['list', 'cards', 'table', 'kanban'] as const
type IView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { list: 'com organizar', cards: 'capturas em cartões', kanban: 'por status' })
const DEFAULTS: IView[] = ['list']

/** Caixa de entrada: tudo o que foi capturado e ainda vai ser organizado. */
export function InboxPage() {
  const page = pageByKey('inbox')!
  const tasks = useCollection('tasks').data
  const update = useUpdate('tasks')
  const peek = usePeek((s) => s.open)
  const today = todayISO()
  const all = useMemo(() => (tasks ?? []).filter(isInboxItem), [tasks])
  const [filter, setFilter] = useState<InboxFilter>('todos')
  const [search, setSearch] = useState('')
  const items = useMemo(() => filterInbox(all, filter, search, today), [all, filter, search, today])
  const views = usePageViews('inbox', 'tasks', OPTIONS, DEFAULTS)
  const notionList = listStyleOf(views.optionsOf('list')) === 'notion'
  const [picked, setPicked] = useState<IView | null>(null)
  const view: IView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')
  // nas outras visualizações, cada captura aparece no dia em que foi registrada (sem sair da Caixa de entrada)
  const viewData = useMemo(() => onlyTasks(items.map((t) => ({ ...t, area: 'pendencias' as const, dueDate: t.dueDate ?? capturedOn(t) })), []), [items])

  const [organizing, setOrganizing] = useState<Task | null>(null)
  const [editing, setEditing] = useState<Task | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [moving, setMoving] = useState(false)

  // a seleção só considera itens que ainda estão na lista visível
  const chosen = items.filter((t) => selected.has(t.id))
  const toggle = (id: string) => setSelected((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set(s).add(id)))
  const stopSelecting = () => {
    setSelecting(false)
    setSelected(new Set())
  }

  const resolve = (list: Task[]) => {
    const at = nowISO()
    list.forEach((t) => update.mutate({ id: t.id, patch: { status: 'concluido', completedAt: at } }))
    toast({
      message: list.length === 1 ? 'Marcado como resolvido.' : `${list.length} itens marcados como resolvidos.`,
      action: { label: 'Desfazer', onClick: () => list.forEach((t) => update.mutate({ id: t.id, patch: { status: t.status, completedAt: null } })) },
    })
  }
  const remove = (list: Task[]) => {
    list.forEach((t) => enqueue('tasks', 'remove', t.id, { ...t }))
    toast({
      message: `${list.length === 1 ? 'Item excluído' : `${list.length} itens excluídos`}. Fica na Lixeira por 30 dias.`,
      action: { label: 'Desfazer', onClick: () => list.forEach((t) => enqueue('tasks', 'restore', t.id, { ...t })) },
    })
  }

  return (
    <>
      <PageHeader page={page}>
        <p className="mb-0 mt-2 text-sm font-semibold text-ink" aria-live="polite">
          {all.length === 0 ? 'Nada esperando para ser organizado.' : all.length === 1 ? '1 item esperando para ser organizado.' : `${all.length} itens esperando para ser organizados.`}
        </p>
      </PageHeader>
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <Composer />

        <div className="page-toolbar">
          {views.enabled.length > 1 && <ViewTabs label="Visualização da Caixa de entrada" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox className="tb-search" label="Buscar na Caixa de entrada" value={search} onChange={setSearch} />
            <ViewsMenu pageLabel="Caixa de entrada" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move}>
              {view === 'list' && <ListStyleSwitch value={notionList ? 'notion' : 'cor'} onChange={(v) => (stopSelecting(), views.setOptions('list', { listStyle: v }))} />}
            </ViewsMenu>
            {all.length > 0 &&
              view === 'list' &&
              !notionList &&
              (selecting ? (
                <Button variant="secondary" size="sm" onClick={stopSelecting}>
                  <X className="h-4 w-4" /> Cancelar seleção
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => setSelecting(true)}>
                  <Check className="h-4 w-4" /> Selecionar
                </Button>
              ))}
          </div>
        </div>

        <div className="count-caps" role="radiogroup" aria-label="Filtrar capturas">
          {INBOX_FILTERS.map((f) => (
            <button key={f.value} type="button" role="radio" aria-checked={filter === f.value} aria-label={f.label} onClick={() => setFilter(f.value)}>
              {f.label} <em aria-hidden>{filterInbox(all, f.value, '', today).length}</em>
            </button>
          ))}
        </div>

        {(view !== 'list' || notionList) &&
          (items.length ? (
            <InboxChipsContext.Provider value={{ ids: new Set(all.map((t) => t.id)), onOrganize: (id) => setOrganizing(all.find((t) => t.id === id) ?? null) }}>
              <ForeignView key={view} id={view} notionList={notionList} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} onOpenTask={(id) => setEditing(all.find((t) => t.id === id) ?? null)} />
            </InboxChipsContext.Provider>
          ) : (
            <Card>
              <EmptyState title={all.length ? 'Nada encontrado' : 'Tudo organizado'} ornament={all.length ? 'stars' : 'fern'}>
                {all.length ? 'Nenhum item com esse filtro ou busca.' : 'Sua Caixa de entrada está vazia.'}
              </EmptyState>
            </Card>
          ))}

        {view === 'list' && !notionList && (
        <Card icon="inbox" title={filter === 'todos' && !search ? 'Para organizar' : `Resultado · ${items.length}`}>
          {items.length === 0 ? (
            all.length === 0 ? (
              <EmptyState title="Tudo organizado" ornament="fern">
                Sua Caixa de entrada está vazia. Quando algo vier à cabeça, escreva acima ou use o botão de pena no Dashboard.
              </EmptyState>
            ) : (
              <EmptyState title="Nada encontrado" ornament="stars">
                Nenhum item com esse filtro ou busca.
              </EmptyState>
            )
          ) : (
            <>
              {selecting && (
                <div className="mb-2 flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={chosen.length === items.length}
                    onChange={(v) => setSelected(v ? new Set(items.map((t) => t.id)) : new Set())}
                    label="Selecionar todos os itens visíveis"
                  />
                  <span className="text-muted">{chosen.length ? `${chosen.length} selecionado${chosen.length > 1 ? 's' : ''}` : 'Selecionar todos'}</span>
                </div>
              )}
              <ul className="inbox-grid" aria-label="Itens da Caixa de entrada">
                {items.map((t) => {
                  const stale = isStale(t, today)
                  return (
                    <li key={t.id} className={cn('item-row inbox-item', selected.has(t.id) && 'is-selected')}>
                      {selecting && <Checkbox checked={selected.has(t.id)} onChange={() => toggle(t.id)} label={`Selecionar: ${t.title}`} />}
                      <div className="min-w-0 flex-1">
                        <button type="button" className="item-title inbox-open" onClick={() => peek({ tipo: 'tarefa', id: t.id })}>
                          {t.title}
                        </button>
                        {t.notes && <p className="m-0 mt-0.5 line-clamp-3 whitespace-pre-line text-[0.8125rem] text-muted">{t.notes}</p>}
                        <p className="m-0 mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                          <span>{capturedLabel(t, today)}</span>
                          {stale && <span className="inbox-stale">parado há {daysBetween(capturedOn(t), today)} dias</span>}
                        </p>
                        {!selecting && (
                          <span className="edit-chips mt-1.5">
                            <button type="button" className="edit-chip is-organize" onClick={() => setOrganizing(t)} aria-label={`Organizar: ${t.title}`}>
                              <FolderInput aria-hidden /> Organizar
                            </button>
                            <PillarChip value={t.pillar} onPick={(p) => update.mutate({ id: t.id, patch: { pillar: p } })} />
                          </span>
                        )}
                      </div>
                      {!selecting && (
                        <div className="inbox-actions">
                          <button type="button" className="icon-btn" onClick={() => resolve([t])} aria-label={`Marcar como resolvido: ${t.title}`} title="Resolvido">
                            <Check className="h-4 w-4" />
                          </button>
                          <button type="button" className="icon-btn pencil-btn" onClick={() => setEditing(t)} aria-label={`Editar: ${t.title}`} title="Editar">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" className="icon-btn" onClick={() => remove([t])} aria-label={`Excluir: ${t.title}`} title="Excluir">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </Card>
        )}
      </div>

      {selecting && chosen.length > 0 && (
        <div className="bulk-bar" role="toolbar" aria-label="Ações para os itens selecionados">
          <span className="text-sm font-semibold">{chosen.length} selecionado{chosen.length > 1 ? 's' : ''}</span>
          <Button size="sm" onClick={() => setMoving(true)}>
            <FolderInput className="h-4 w-4" /> Mover para…
          </Button>
          <Button size="sm" variant="secondary" onClick={() => (resolve(chosen), stopSelecting())}>
            <Check className="h-4 w-4" /> Resolvidos
          </Button>
          <Button size="sm" variant="secondary" onClick={() => (remove(chosen), stopSelecting())}>
            <Trash2 className="h-4 w-4" /> Excluir
          </Button>
        </div>
      )}

      <OrganizeDialog item={organizing} onOpenChange={(o) => !o && setOrganizing(null)} />
      <EditDialog item={editing} onOpenChange={(o) => !o && setEditing(null)} />
      <BulkMoveDialog open={moving} items={chosen} onOpenChange={setMoving} onDone={stopSelecting} />
    </>
  )
}

/** Campo de captura no topo: igual ao chat (1ª linha = título; o resto, descrição). */
function Composer() {
  const insert = useInsert('tasks')
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  const send = () => {
    const parsed = splitCapture(text)
    if (!parsed) return
    insert.mutate({ title: parsed.title, notes: parsed.notes, area: 'inbox', status: 'pendente', position: Date.now() })
    setText('')
    ref.current?.focus()
  }
  return (
    <form
      className="inbox-composer"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <label htmlFor="inbox-captura" className="sr-only">
        Capturar algo novo
      </label>
      <textarea
        id="inbox-captura"
        ref={ref}
        rows={2}
        value={text}
        maxLength={20000}
        placeholder="O que você não quer esquecer?"
        aria-describedby="inbox-captura-dica"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            send()
          }
        }}
        className="chat-input"
      />
      <button type="submit" className="chat-send" aria-label="Adicionar à Caixa de entrada" disabled={!text.trim()}>
        <ArrowUp className="h-4 w-4" />
      </button>
      <p id="inbox-captura-dica" className="m-0 basis-full px-2 text-[0.6875rem] text-muted">
        A 1ª linha vira o título; as outras, a descrição. Enter adiciona · Shift+Enter pula linha.
      </p>
    </form>
  )
}

function EditDialog({ item, onOpenChange }: { item: Task | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!item} onOpenChange={onOpenChange} title="Editar item">
      {item && <EditForm key={item.id} item={item} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function EditForm({ item, onDone }: { item: Task; onDone: () => void }) {
  const update = useUpdate('tasks')
  const [title, setTitle] = useState(item.title)
  const [notes, setNotes] = useState(item.notes ?? '')
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        update.mutate({ id: item.id, patch: { title: title.trim(), notes: notes.trim() || null } })
        onDone()
      }}
    >
      <TextField label="Título" value={title} maxLength={500} onChange={(e) => setTitle(e.target.value)} required autoFocus />
      <TextArea label="Descrição (opcional)" value={notes} maxLength={20000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!title.trim()}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

/** Mover vários itens de uma vez para a mesma página (sem prazo). */
function BulkMoveDialog({ open, items, onOpenChange, onDone }: { open: boolean; items: Task[]; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={`Mover ${items.length} ${items.length === 1 ? 'item' : 'itens'}`} description="Eles viram tarefas da página escolhida. Prazo e outros detalhes podem ser definidos depois, na própria página.">
      {open && (
        <BulkMoveForm
          items={items}
          onDone={() => {
            onOpenChange(false)
            onDone()
          }}
          onCancel={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  )
}

function BulkMoveForm({ items, onDone, onCancel }: { items: Task[]; onDone: () => void; onCancel: () => void }) {
  const update = useUpdate('tasks')
  const origins = usePreference<Record<string, string>>(ORIGIN_KEY, {})
  const projectsData = useCollection('projects').data
  const projects = (projectsData ?? []).filter(isOpen)
  const [destination, setDestination] = useState<TaskDestination>('pendencias')
  const [projectId, setProjectId] = useState('')
  const ok = destination !== 'projetos' || !!projectId
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        const before = items.map((t) => ({ id: t.id, patch: { area: t.area, pillar: t.pillar ?? null, projectId: t.projectId ?? null } }))
        items.forEach((t) => {
          const { area, pillar, projectId: pid } = taskPatch({ destination, title: t.title, notes: t.notes ?? null, pillar: t.pillar ?? null, dueDate: t.dueDate ?? null, dueTime: t.dueTime ?? null, projectId: projectId || null })
          update.mutate({ id: t.id, patch: { area, pillar, projectId: pid } })
        })
        origins.save(Object.fromEntries(items.map((t) => [t.id, todayISO()])))
        toast({ message: `${items.length} ${items.length === 1 ? 'item movido' : 'itens movidos'} para ${destinationLabel(destination)}.`, action: { label: 'Desfazer', onClick: () => before.forEach((b) => update.mutate(b)) } })
        onDone()
      }}
    >
      <SelectField label="Vai para" value={destination} onChange={(e) => setDestination(e.target.value as TaskDestination)} options={DESTINATIONS.map((d) => ({ value: d.value, label: d.label }))} />
      {destination === 'projetos' &&
        (projects.length ? (
          <SelectField label="Projeto" value={projectId} onChange={(e) => setProjectId(e.target.value)} options={[{ value: '', label: 'Escolha o projeto…' }, ...projects.map((x) => ({ value: x.id, label: x.title }))]} />
        ) : (
          <p className="m-0 text-sm text-muted">Você ainda não tem projetos abertos.</p>
        ))}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!ok}>
          Mover
        </Button>
      </div>
    </form>
  )
}
