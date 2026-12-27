import { useState, type CSSProperties } from 'react'
import { SearchBox } from '../common/SearchBox'
import { checkups, type CheckupStatus } from '@/domain/health-progress'
import { ChevronLeft, LayoutGrid, CalendarCheck, Clock, Eye, History, ListTodo, Pencil, Plus, Users } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, EmptyState } from '@/design-system/components'
import { useInsert, useUpdate } from '@/data/hooks'
import type { HealthItem, HealthPro, HealthStatus } from '@/domain/entities'
import { healthGroup, HEALTH_KIND_LABELS, HEALTH_STATUS_LABELS, isOverdue, nextAppointments, sortHealthItems, totalPaid, type HealthGroup, type Specialty } from '@/domain/health'
import { HEALTH_STATUSES } from '@/domain/entities'
import { dateShort, dateWithWeekday, formatCurrency, relativeDay, todayISO, formatHM } from '@/lib/format'
import { fold } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ToolbarTop } from '../common/Toolbar'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { DocCards, DocKanban, DocMonth, DocTable, DOC_VIEW_IDS, DOC_VIEW_OPTIONS, type DocView } from './DoctorViews'
import { useOpenItem } from '../item/useOpenItem'
import { afterDone, HealthItemDialog, ProDialog, SpecialtyDialog, type HealthItemDraft } from './dialogs'
import { MediaView, StatusPill, useHealthData, type HealthData } from './parts'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
type Tab = HealthGroup | 'profissionais' | 'especialidades'
const TABS = [
  { id: 'especialidades', label: 'Especialidades', icon: LayoutGrid },
  { id: 'afazer', label: 'A fazer', icon: ListTodo },
  { id: 'agendados', label: 'Agendados', icon: CalendarCheck },
  { id: 'historico', label: 'Realizados', icon: History },
  { id: 'profissionais', label: 'Profissionais', icon: Users },
] as const
const TAB_IDS = TABS.map((t) => t.id) as Tab[]

/** Quanto tempo desde uma data (“há 8 meses”). */
export function since(iso: string, today: string) {
  const days = Math.round((Date.parse(today) - Date.parse(iso)) / 86400000)
  if (days < 1) return 'hoje'
  if (days < 45) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
  const months = Math.round(days / 30.4)
  if (months < 18) return `há ${months} ${months === 1 ? 'mês' : 'meses'}`
  const y = Math.round((months / 12) * 10) / 10
  return `há ${String(y).replace('.', ',')} anos`
}

/** Médicos: cada especialidade com os profissionais, as consultas, exames e procedimentos e o histórico. */
export function DoctorsPage() {
  const page = pageByKey('saude-medicos')!
  const data = useHealthData()
  const today = todayISO()
  const [specKey, setSpecKey] = useState<string | null>(null)
  const visible = data.specialties.filter((s) => !s.hidden)
  const spec = visible.find((s) => s.key === specKey) ?? null
  const [tab, setTab] = useState<Tab>('especialidades')
  // tocar na especialidade abre a página dela, já na parte que tem alguma coisa
  const openSpec = (k: string) => {
    const r = specSummary(data, k, today)
    setSpecKey(k)
    setTab(r.todo ? 'afazer' : r.next ? 'agendados' : r.last ? 'historico' : 'afazer')
  }
  const add = (kind?: HealthItem['kind']) => setItemDlg({ item: null, draft: { specialty: spec?.key ?? null, kind } })
  const views = usePageViews<DocView>('saude-medicos', 'health_items', DOC_VIEW_OPTIONS, [...DOC_VIEW_IDS])
  const [picked, setPicked] = useState<DocView | null>(null)
  const view: DocView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')
  const allStatuses = view === 'kanban' || view === 'month'
  const [q, setQ] = useState('')
  const [itemDlg, setItemDlg] = useState<{ item: HealthItem | null; draft: HealthItemDraft | null } | null>(null)
  const [proDlg, setProDlg] = useState<{ pro: HealthPro | null; draft: { specialty?: string | null } | null } | null>(null)
  const [specDlg, setSpecDlg] = useState<{ spec: Specialty | null } | null>(null)
  const [showHidden, setShowHidden] = useState(false)

  const inSpec = <T extends { specialty?: string | null }>(xs: T[]) => (spec ? xs.filter((x) => x.specialty === spec.key) : xs)
  const items = inSpec(data.items)
  const pros = inSpec(data.pros)
  const next = nextAppointments(items, today)[0]
  const last = items.filter((i) => i.status === 'realizado' && i.date).sort((a, b) => b.date!.localeCompare(a.date!))[0]
  const todo = items.filter((i) => healthGroup(i.status) === 'afazer')
  const late = todo.filter((i) => isOverdue(i, today))
  const fq = fold(q.trim())
  const match = (i: HealthItem) => !fq || fold(`${i.name} ${i.description ?? ''} ${i.reason ?? ''} ${i.result ?? ''} ${i.notes ?? ''} ${data.pros.find((p) => p.id === i.proId)?.name ?? ''}`).includes(fq)
  const hidden = data.specialties.filter((s) => s.hidden)

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        {spec && (
          <button type="button" className="fd-back self-start" onClick={() => (setSpecKey(null), setTab('especialidades'))}>
            <ChevronLeft aria-hidden className="h-4 w-4" /> Todas as especialidades
          </button>
        )}
        {spec && (
          <div className="spec-head" style={{ '--sc': spec.color } as CSSProperties}>
            <span className="spec-head-icon" aria-hidden>
              {spec.icon}
            </span>
            <h2>{spec.name}</h2>
            <button type="button" className="icon-btn" aria-label={`Editar a especialidade ${spec.name}`} onClick={() => setSpecDlg({ spec })}>
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        )}

        {spec && (
          <StatStrip
            label={`Resumo${spec ? `: ${spec.name}` : ''}`}
            items={[
              { label: 'Próxima consulta', value: next ? `${dateShort(next.date!)}${next.time ? ` ${formatHM(next.time)}` : ''}` : '—' },
              { label: 'A fazer', value: todo.length },
              { label: late.length === 1 ? 'Prazo vencido' : 'Prazos vencidos', value: late.length, tone: 'late', pct: late.length ? 100 : 0 },
              { label: 'Última realizada', value: last ? since(last.date!, today) : '—' },
              { label: 'Total pago', value: formatCurrency(totalPaid(items)) },
            ]}
          />
        )}

        <ToolbarTop tabs={<ViewTabs label="Partes de Médicos" options={TABS as never} enabled={spec ? TAB_IDS.filter((t) => t !== 'especialidades') : TAB_IDS} value={tab} onChange={setTab} />}>
          <SearchBox className="tb-search" label="Buscar em Médicos" value={q} onChange={setQ} />
          {tab !== 'profissionais' && tab !== 'especialidades' && <ViewsMenu pageLabel="Médicos" options={DOC_VIEW_OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />}
          <Button size="sm" variant="secondary" onClick={() => setProDlg({ pro: null, draft: { specialty: spec?.key ?? null } })}>
            <Plus /> Profissional
          </Button>
          {spec ? (
            (['procedimento', 'exame', 'consulta'] as const).map((k) => (
              <Button key={k} size="sm" variant={k === 'consulta' ? 'primary' : 'secondary'} onClick={() => add(k)}>
                <Plus /> {HEALTH_KIND_LABELS[k]}
              </Button>
            ))
          ) : (
            <Button size="sm" aria-label="Consulta, exame ou procedimento" onClick={() => add()}>
              <Plus /> Consulta
            </Button>
          )}
        </ToolbarTop>
        {tab !== 'profissionais' && tab !== 'especialidades' && <ViewTabs label="Visualização de Médicos" options={DOC_VIEW_OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />}

        {tab === 'especialidades' ? (
          <SpecGallery data={data} list={visible.filter((s) => !fq || fold(s.name).includes(fq))} onOpen={openSpec} onNew={() => setSpecDlg({ spec: null })} />
        ) : tab === 'profissionais' ? (
          <ProsList data={data} pros={pros.filter((p) => !fq || fold(`${p.name} ${p.address ?? ''} ${p.notes ?? ''}`).includes(fq))} showSpec={!spec} onNew={() => setProDlg({ pro: null, draft: { specialty: spec?.key ?? null } })} />
        ) : (
          (() => {
            const shown = sortHealthItems(items.filter((i) => (allStatuses || healthGroup(i.status) === tab) && match(i)), tab)
            if (view === 'list') return <ItemsList data={data} group={tab} items={shown} showSpec={!spec} onEdit={(i) => setItemDlg({ item: i, draft: null })} />
            if (!shown.length && !allStatuses) return <ItemsList data={data} group={tab} items={[]} />
            return (
              <>
                {allStatuses && <p className="m-0 -mt-2 text-xs text-muted">{view === 'kanban' ? 'O Quadro mostra todas as situações juntas. Arraste um cartão para outra coluna para mudar a situação.' : 'O Calendário mostra todas as situações: cada coisa no dia marcado, ou no prazo se ainda não tem dia.'}</p>}
                {view === 'cards' && <DocCards data={data} items={shown} showSpec={!spec} />}
                {view === 'table' && <DocTable data={data} items={shown} showSpec={!spec} />}
                {view === 'kanban' && <DocKanban data={data} items={shown} showSpec={!spec} />}
                {view === 'month' && <DocMonth data={data} items={shown} />}
              </>
            )
          })()
        )}

        {hidden.length > 0 && (
          <div className="text-sm text-muted">
            <button type="button" className="inline-flex items-center gap-1 underline" onClick={() => setShowHidden(!showHidden)}>
              <Eye className="h-3.5 w-3.5" aria-hidden /> Especialidades escondidas ({hidden.length})
            </button>
            {showHidden && (
              <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
                {hidden.map((s) => (
                  <li key={s.key}>
                    <UnhideButton spec={s} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {itemDlg && <HealthItemDialog data={data} item={itemDlg.item} draft={itemDlg.draft} onOpenChange={(o) => !o && setItemDlg(null)} />}
      {proDlg && <ProDialog data={data} pro={proDlg.pro} draft={proDlg.draft} onOpenChange={(o) => !o && setProDlg(null)} />}
      <SpecialtyDialog spec={specDlg?.spec ?? null} open={!!specDlg} onOpenChange={(o) => !o && setSpecDlg(null)} onCreated={openSpec} />
    </>
  )
}

const CHECK_TONE: Record<CheckupStatus, string> = { em_dia: 'ok', agendado: 'info', vence_logo: 'late', atrasado: 'late', sem_prazo: 'ok', sem_registro: 'none' }
const CHECK_TEXT: Record<CheckupStatus, string> = { em_dia: 'em dia', agendado: 'agendada', vence_logo: 'agendar', atrasado: 'agendar', sem_prazo: 'feita', sem_registro: 'nada ainda' }

/** As especialidades em cartões: a última ou a próxima vez e como está. Tocar abre a página dela. */
function SpecGallery({ data, list, onOpen, onNew }: { data: HealthData; list: Specialty[]; onOpen: (k: string) => void; onNew: () => void }) {
  const today = todayISO()
  const ups = checkups(data.items, list, today)
  return (
    <div className="spec-gal" role="group" aria-label="Especialidades">
      {list.map((s) => {
        const r = specSummary(data, s.key, today)
        const c = ups.find((x) => x.specialty.key === s.key)
        const st = c?.status ?? 'sem_registro'
        const todo = st !== 'agendado' && st !== 'atrasado' && st !== 'vence_logo' && r.todo > 0
        return (
          <button key={s.key} type="button" className="card" style={{ '--sc': s.color } as CSSProperties} onClick={() => onOpen(s.key)}>
            <span aria-hidden>{s.icon}</span>
            <b>{s.name}</b>
            <small>{r.next ? `${dateShort(r.next.date!)}${r.next.time ? `, ${formatHM(r.next.time)}` : ''}` : r.last ? `última ${since(r.last.date!, today)}` : 'nenhuma registrada'}</small>
            <i className={`hp-st is-${todo ? 'late' : CHECK_TONE[st]}`}>{todo ? `${r.todo} a fazer` : CHECK_TEXT[st]}</i>
          </button>
        )
      })}
      <button type="button" className="card is-add" onClick={onNew}>
        <Plus aria-hidden /> Especialidade
      </button>
    </div>
  )
}

function UnhideButton({ spec }: { spec: Specialty }) {
  const update = useUpdate('health_specialties')
  return (
    <Button size="sm" variant="secondary" onClick={() => spec.rowId && update.mutate({ id: spec.rowId, patch: { hidden: false } })}>
      {spec.icon} Mostrar {spec.name}
    </Button>
  )
}

const EMPTY_TEXT: Record<HealthGroup, string> = {
  afazer: 'Nada a fazer aqui. Use “+ Consulta, exame ou procedimento” para anotar o que precisa pesquisar ou agendar.',
  agendados: 'Nenhuma consulta agendada. Quando marcar, mude a situação para “Agendado” e coloque a data.',
  historico: 'O histórico mostra as consultas, exames e procedimentos realizados (e os cancelados), com os valores pagos e os documentos.',
}

/** A lista de consultas, exames e procedimentos de um grupo, com a situação para trocar ali mesmo. */
export function ItemsList({ data, group, items, showSpec, onEdit }: { data: HealthData; group: HealthGroup; items: HealthItem[]; showSpec?: boolean; onEdit?: (i: HealthItem) => void }) {
  const openItem = useOpenItem()
  const update = useUpdate('health_items')
  const insert = useInsert('health_items').mutate
  const today = todayISO()
  if (!items.length) return <EmptyState title={group === 'historico' ? 'Nada realizado ainda' : 'Nada por aqui'}>{EMPTY_TEXT[group]}</EmptyState>
  const setStatus = (i: HealthItem, status: HealthStatus) => {
    const date = status === 'realizado' && !i.date ? today : i.date
    update.mutate({ id: i.id, patch: { status, date } })
    if (status === 'realizado' && i.status !== 'realizado') afterDone({ ...i, status, date }, data, insert)
  }
  return (
    <ul className="health-list" aria-label="Consultas, exames e procedimentos">
      {items.map((i) => {
        const pro = data.pros.find((p) => p.id === i.proId)
        const spec = data.specialties.find((s) => s.key === i.specialty)
        const late = isOverdue(i, today)
        const when = i.date ? `${dateWithWeekday(i.date)}${i.time ? ` · ${formatHM(i.time)}` : ''}${i.date >= today ? ` (${relativeDay(i.date, today) ?? since(i.date, today).replace('há', 'em')})` : ''}` : null
        return (
          <li key={i.id} className={cn('health-row', late && 'is-late')} style={{ '--sc': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
            <button type="button" className="health-row-main" onClick={() => openItem('consulta', i.id)}>
              <span className="health-kind">{HEALTH_KIND_LABELS[i.kind]}</span>
              <b>{i.name}</b>
              <small className="text-muted">
                {[showSpec && spec ? `${spec.icon} ${spec.name}` : null, pro?.name, group === 'afazer' ? (i.deadline ? `${late ? 'prazo vencido' : 'até'} ${dateShort(i.deadline)}` : null) : when, i.place, group === 'historico' ? (i.paid ? `pago ${formatCurrency(i.paid)}` : null) : i.estimated ? `~${formatCurrency(i.estimated)}` : null, i.files.length ? `${i.files.length} ${i.files.length === 1 ? 'arquivo' : 'arquivos'}` : null].filter(Boolean).join(' · ')}
              </small>
              {i.returnOn && group !== 'afazer' && (
                <small className="health-return">
                  <Clock className="h-3 w-3" aria-hidden /> retorno {dateShort(i.returnOn)}
                </small>
              )}
            </button>
            <div className="health-row-end">
              <label className="health-status-select" style={{ '--s': 'currentColor' } as CSSProperties}>
                <span className="sr-only">Situação de {i.name}</span>
                <StatusPill status={i.status} />
                <select value={i.status} onChange={(e) => setStatus(i, e.target.value as HealthStatus)} aria-label={`Situação de ${i.name}`}>
                  {HEALTH_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {HEALTH_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              {onEdit && (
                <button type="button" className="icon-btn" aria-label={`Editar ${i.name}`} onClick={() => onEdit(i)}>
                  <Pencil className="h-4 w-4" />
                </button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Os profissionais e clínicas em cartões. */
export function ProsList({ data, pros, showSpec, onNew }: { data: HealthData; pros: HealthPro[]; showSpec?: boolean; onNew?: () => void }) {
  const openItem = useOpenItem()
  const today = todayISO()
  if (!pros.length)
    return (
      <EmptyState title="Nenhum profissional cadastrado">
        Cadastre médicos, dentistas e clínicas com endereço, contato, convênio e valor.{' '}
        {onNew && (
          <button type="button" className="font-semibold text-brand" onClick={onNew}>
            Cadastrar
          </button>
        )}
      </EmptyState>
    )
  return (
    <div className="pro-grid">
      {pros.map((p) => {
        const spec = data.specialties.find((s) => s.key === p.specialty)
        const mine = data.items.filter((i) => i.proId === p.id)
        const last = mine.filter((i) => i.status === 'realizado' && i.date).sort((a, b) => b.date!.localeCompare(a.date!))[0]
        const next = nextAppointments(mine, today)[0]
        const photo = p.files.find((f) => !/\.pdf$/i.test(f) && !f.startsWith('data:application/pdf'))
        return (
          <button key={p.id} type="button" className="pro-card" style={{ '--sc': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties} onClick={() => openItem('profissional', p.id)}>
            <span className="pro-card-photo">{photo ? <MediaView media={{ ref: photo, type: 'imagem' }} /> : <span aria-hidden>{spec?.icon ?? '🩺'}</span>}</span>
            <span className="min-w-0 flex-1 text-left">
              <b className="block truncate">{p.name}</b>
              <small className="block text-muted">{[showSpec && spec ? spec.name : null, p.kind === 'clinica' ? 'Clínica' : null, p.coverage === 'convenio' ? `Convênio${p.planName ? ` ${p.planName}` : ''}` : p.coverage === 'particular' ? 'Particular' : p.coverage === 'ambos' ? 'Convênio e particular' : null, p.price != null ? formatCurrency(p.price) : null].filter(Boolean).join(' · ')}</small>
              <small className="block text-muted">{[next ? `próxima ${dateShort(next.date!)}` : null, last ? `última ${since(last.date!, today)}` : null, mine.length ? `${mine.length} ${mine.length === 1 ? 'registro' : 'registros'}` : null].filter(Boolean).join(' · ')}</small>
              {p.rating ? <small className="pro-stars">{'★'.repeat(p.rating)}</small> : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// o resumo por especialidade usado na visão geral da Saúde
export function specSummary(data: HealthData, key: string, today: string) {
  const xs = data.items.filter((i) => i.specialty === key)
  const last = xs.filter((i) => i.status === 'realizado' && i.date).sort((a, b) => b.date!.localeCompare(a.date!))[0]
  return { next: nextAppointments(xs, today)[0] ?? null, last: last ?? null, todo: xs.filter((i) => healthGroup(i.status) === 'afazer').length }
}
