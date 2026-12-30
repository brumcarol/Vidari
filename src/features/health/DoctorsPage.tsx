import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { SearchBox } from '../common/SearchBox'
import { checkups, type CheckupStatus } from '@/domain/health-progress'
import { Clock, Eye, Pencil, Phone, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, EmptyState } from '@/design-system/components'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { HealthItem, HealthPro, HealthStatus } from '@/domain/entities'
import { calendarAppointments, healthGroup, HEALTH_KIND_LABELS, HEALTH_STATUS_LABELS, isOverdue, nextAppointments, sortHealthItems, totalPaid, type HealthGroup, type Specialty } from '@/domain/health'
import { HEALTH_STATUSES } from '@/domain/entities'
import { dateShort, dateWithWeekday, formatCurrency, relativeDay, todayISO, formatHM } from '@/lib/format'
import { fold } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { SubpageHub } from '../common/SubpageHub'
import { CountChips, ToolbarTop } from '../common/Toolbar'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { DocCards, DocKanban, DocMonth, DocTable, DOC_VIEW_IDS, DOC_VIEW_OPTIONS, type DocView } from './DoctorViews'
import { useOpenItem } from '../item/useOpenItem'
import { afterDone, HealthItemDialog, ProDialog, SpecialtyDialog, type HealthItemDraft } from './dialogs'
import { MediaView, StatusPill, useHealthData, type HealthData } from './parts'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
const GROUPS: { id: HealthGroup; label: string }[] = [
  { id: 'afazer', label: 'A fazer' },
  { id: 'agendados', label: 'Agendados' },
  { id: 'historico', label: 'Realizados' },
]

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

type Dlg = { item: HealthItem | null; draft: HealthItemDraft | null } | null

/** A fazer, Agendados e Realizados, de todos ou de uma especialidade, nas visualizações do olho. */
function Items({ data, items, spec, extra }: { data: HealthData; items: HealthItem[]; spec?: Specialty; extra?: ReactNode }) {
  const views = usePageViews<DocView>('saude-medicos', 'health_items', DOC_VIEW_OPTIONS, [...DOC_VIEW_IDS])
  const [picked, setPicked] = useState<DocView | null>(null)
  const view: DocView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')
  const openItem = useOpenItem()
  const today = todayISO()
  const events = useCollection('events').data
  // o compromisso do tipo Consulta marcado direto no Calendário também aparece aqui (30/12)
  const cal = spec ? [] : calendarAppointments(events ?? [], today)
  const n = (g: HealthGroup) => items.filter((i) => healthGroup(i.status) === g).length + (g === 'agendados' ? cal.length : 0)
  const [own, setTab] = useState<HealthGroup | null>(null)
  // abre já na parte que tem alguma coisa e fica nela (marcar como feito não troca de parte sozinho)
  const tab = own ?? (n('agendados') && !spec ? 'agendados' : n('afazer') ? 'afazer' : n('agendados') ? 'agendados' : n('historico') ? 'historico' : 'afazer')
  if (!own && (items.length || cal.length)) setTab(tab)
  const [q, setQ] = useState('')
  const [dlg, setDlg] = useState<Dlg>(null)
  const all = view === 'kanban' || view === 'month'
  const fq = fold(q.trim())
  const match = (i: HealthItem) => !fq || fold(`${i.name} ${i.description ?? ''} ${i.reason ?? ''} ${i.result ?? ''} ${i.notes ?? ''} ${data.pros.find((p) => p.id === i.proId)?.name ?? ''} ${data.specialties.find((s) => s.key === i.specialty)?.name ?? ''}`).includes(fq)
  const shown = sortHealthItems(items.filter((i) => (all || healthGroup(i.status) === tab) && match(i)), tab)
  const add = (kind?: HealthItem['kind']) => setDlg({ item: null, draft: { specialty: spec?.key ?? null, kind } })
  return (
    <>
      <ToolbarTop tabs={<ViewTabs label="Visualização de Médicos" options={DOC_VIEW_OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />}>
        <SearchBox className="tb-search" label="Buscar em Médicos" value={q} onChange={setQ} />
        <ViewsMenu pageLabel="Médicos" options={DOC_VIEW_OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
        {extra}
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
      {all ? (
        <p className="m-0 text-sm text-muted">{view === 'kanban' ? 'O Quadro mostra todas as situações juntas. Arraste um cartão para outra coluna para mudar a situação.' : 'O Calendário mostra tudo no dia marcado (ou no prazo).'}</p>
      ) : (
        <CountChips label="Partes de Médicos" value={tab} onChange={setTab} options={GROUPS.map((g) => ({ value: g.id, label: g.label, n: n(g.id) }))} />
      )}
      {!all && tab === 'agendados' && cal.length > 0 && (
        <section className="card flex flex-col gap-1" aria-label="Marcadas no Calendário">
          <h2 className="m-0 mb-1 font-display text-lg">Marcadas no Calendário</h2>
          {cal.filter(({ event: e }) => !fq || fold(`${e.title} ${e.location ?? ''}`).includes(fq)).map(({ event: e, date }) => (
            <button key={e.id} type="button" className="flex items-center justify-between gap-3 py-1.5 text-left" onClick={() => openItem('compromisso', e.id)}>
              <span className="font-semibold">{e.title}</span>
              <span className="text-sm text-muted">
                {relativeDay(date, today) ?? dateWithWeekday(date)}
                {e.startTime ? ` ${formatHM(e.startTime)}` : ''}
              </span>
            </button>
          ))}
        </section>
      )}
      {!all && tab === 'agendados' && cal.length > 0 && !shown.length ? null : view === 'list' || (!shown.length && !all) ? (
        <ItemsList data={data} group={tab} items={shown} showSpec={!spec} onEdit={(i) => setDlg({ item: i, draft: null })} />
      ) : (
        <>
          {view === 'cards' && <DocCards data={data} items={shown} showSpec={!spec} />}
          {view === 'table' && <DocTable data={data} items={shown} showSpec={!spec} />}
          {view === 'kanban' && <DocKanban data={data} items={shown} showSpec={!spec} />}
          {view === 'month' && <DocMonth data={data} items={shown} />}
        </>
      )}
      {dlg && <HealthItemDialog data={data} item={dlg.item} draft={dlg.draft} onOpenChange={(o) => !o && setDlg(null)} />}
    </>
  )
}

/** Médicos (28/12): tudo o que falta marcar, o que está marcado e o que já foi, de todas as especialidades. */
export function DoctorsPage() {
  const data = useHealthData()
  const specs = data.specialties.filter((s) => !s.hidden).length
  return (
    <>
      <PageHeader page={pageByKey('saude-medicos')!} />
      <div className={WRAP}>
        <SubpageHub parent="saude-medicos" label="Partes de Médicos" info={{ 'saude-profissionais': `${data.pros.length} ${data.pros.length === 1 ? 'salvo' : 'salvos'}`, 'saude-especialidades': `${specs} ${specs === 1 ? 'especialidade' : 'especialidades'}` }} />
        <Items data={data} items={data.items} />
      </div>
    </>
  )
}

export const validateSpecSearch = (s: Record<string, unknown>): { esp?: string } => (typeof s.esp === 'string' ? { esp: s.esp } : {})

/** Médicos › Especialidades: todas em cartões; tocar numa filtra ali mesmo (?esp=), com os profissionais e as consultas dela embaixo. */
export function SpecialtiesPage() {
  const page = pageByKey('saude-especialidades')!
  const data = useHealthData()
  const navigate = useNavigate()
  const { esp } = useSearch({ strict: false }) as { esp?: string }
  const go = (k?: string) => void navigate({ to: page.path, search: k && k !== esp ? { esp: k } : {}, replace: true, resetScroll: false } as never)
  const visible = data.specialties.filter((s) => !s.hidden)
  const hidden = data.specialties.filter((s) => s.hidden)
  const spec = data.specialties.find((s) => s.key === esp)
  const [q, setQ] = useState('')
  const [specDlg, setSpecDlg] = useState<{ spec: Specialty | null } | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const fq = fold(q.trim())
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
            <ToolbarTop tabs={<small className="text-muted">{visible.length} {visible.length === 1 ? 'especialidade' : 'especialidades'}</small>}>
              <SearchBox className="tb-search" label="Buscar nas especialidades" value={q} onChange={setQ} />
              <Button size="sm" onClick={() => setSpecDlg({ spec: null })}>
                <Plus /> Especialidade
              </Button>
            </ToolbarTop>
            <SpecGallery data={data} list={visible.filter((s) => !fq || fold(s.name).includes(fq))} onOpen={go} on={esp} />
            {spec && <SpecDetail key={spec.key} data={data} spec={spec} onEdit={() => setSpecDlg({ spec })} />}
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
      <SpecialtyDialog spec={specDlg?.spec ?? null} open={!!specDlg} onOpenChange={(o) => !o && setSpecDlg(null)} onCreated={go} />
    </>
  )
}

/** Uma especialidade, embaixo dos cartões: os números, os profissionais e as consultas só dela. */
function SpecDetail({ data, spec, onEdit }: { data: HealthData; spec: Specialty; onEdit: () => void }) {
  const today = todayISO()
  const items = data.items.filter((i) => i.specialty === spec.key)
  const pros = data.pros.filter((p) => data.specsOf(p).includes(spec.key))
  const next = nextAppointments(items, today)[0]
  const last = items.filter((i) => i.status === 'realizado' && i.date).sort((a, b) => b.date!.localeCompare(a.date!))[0]
  const todo = items.filter((i) => healthGroup(i.status) === 'afazer')
  const late = todo.filter((i) => isOverdue(i, today))
  const [adding, setAdding] = useState(false)
  // no celular os cartões ocupam a tela: a página desce até o que ela abriu
  const ref = useRef<HTMLElement>(null)
  useEffect(() => void ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), [])
  return (
    <section ref={ref} className="spec-in" aria-label={spec.name}>
      <div className="spec-head" style={{ '--sc': spec.color } as CSSProperties}>
        <span className="spec-head-icon" aria-hidden>
          {spec.icon}
        </span>
        <h2>{spec.name}</h2>
        <button type="button" className="icon-btn" aria-label={`Editar a especialidade ${spec.name}`} onClick={onEdit}>
          <Pencil className="h-4 w-4" />
        </button>
      </div>
      <StatStrip
        label={`Resumo: ${spec.name}`}
        items={[
          { label: 'Próxima consulta', value: next ? `${dateShort(next.date!)}${next.time ? ` ${formatHM(next.time)}` : ''}` : '—' },
          { label: 'A fazer', value: todo.length },
          { label: late.length === 1 ? 'Prazo vencido' : 'Prazos vencidos', value: late.length, tone: 'late', pct: late.length ? 100 : 0 },
          { label: 'Última realizada', value: last ? since(last.date!, today) : '—' },
          { label: 'Total pago', value: formatCurrency(totalPaid(items)) },
        ]}
      />
      {pros.length > 0 && <ProsList data={data} pros={pros} />}
      <Items
        data={data}
        items={items}
        spec={spec}
        extra={
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
            <Plus /> Profissional
          </Button>
        }
      />
      {adding && <ProDialog data={data} pro={null} draft={{ specialty: spec.key }} onOpenChange={(o) => !o && setAdding(false)} />}
    </section>
  )
}

/** Médicos › Profissionais: o catálogo, cada um ligado às especialidades dele. */
export function ProsPage() {
  const data = useHealthData()
  const [q, setQ] = useState('')
  const [spec, setSpec] = useState('')
  const [adding, setAdding] = useState(false)
  const fq = fold(q.trim())
  const used = data.specialties.filter((s) => data.pros.some((p) => data.specsOf(p).includes(s.key)))
  const shown = data.pros.filter((p) => (!spec || data.specsOf(p).includes(spec)) && (!fq || fold(`${p.name} ${p.address ?? ''} ${p.notes ?? ''} ${data.specsOf(p).map((k) => data.specialties.find((s) => s.key === k)?.name ?? '').join(' ')}`).includes(fq)))
  return (
    <>
      <PageHeader page={pageByKey('saude-profissionais')!} />
      <div className={WRAP}>
        <ToolbarTop tabs={<CountChips label="Especialidade" value={spec} onChange={setSpec} options={[{ value: '', label: 'Todos', n: data.pros.length }, ...used.map((s) => ({ value: s.key, label: s.name, n: data.pros.filter((p) => data.specsOf(p).includes(s.key)).length }))]} />}>
          <SearchBox className="tb-search" label="Buscar nos profissionais" value={q} onChange={setQ} />
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus /> Profissional
          </Button>
        </ToolbarTop>
        <ProsList data={data} pros={shown} showSpec onNew={() => setAdding(true)} />
      </div>
      {adding && <ProDialog data={data} pro={null} draft={{ specialty: spec || null }} onOpenChange={(o) => !o && setAdding(false)} />}
    </>
  )
}

const CHECK_TONE: Record<CheckupStatus, string> = { em_dia: 'ok', agendado: 'info', vence_logo: 'late', atrasado: 'late', sem_prazo: 'ok', sem_registro: 'none' }
const CHECK_TEXT: Record<CheckupStatus, string> = { em_dia: 'em dia', agendado: 'agendada', vence_logo: 'agendar', atrasado: 'agendar', sem_prazo: 'feita', sem_registro: 'nada ainda' }

/** As especialidades em cartões (prévia de 28/12): o símbolo, o nome e a próxima ou a última vez. */
function SpecGallery({ data, list, onOpen, on }: { data: HealthData; list: Specialty[]; onOpen: (k: string) => void; /** a especialidade aberta (tocar de novo fecha) */ on?: string }) {
  const today = todayISO()
  const ups = checkups(data.items, list, today)
  return (
    <div className="ds-grid is-specs" role="group" aria-label="Especialidades">
      {list.map((s) => {
        const r = specSummary(data, s.key, today)
        const st = ups.find((x) => x.specialty.key === s.key)?.status ?? 'sem_registro'
        const todo = st !== 'agendado' && st !== 'atrasado' && st !== 'vence_logo' && r.todo > 0
        return (
          <button key={s.key} type="button" className="ds" aria-pressed={on === s.key} style={{ '--sc': s.color } as CSSProperties} onClick={() => onOpen(s.key)}>
            <span className="ds-av" aria-hidden>
              {s.icon}
            </span>
            <span className="ds-tx">
              <b>{s.name}</b>
              <small>{r.next ? `${dateShort(r.next.date!)}${r.next.time ? `, ${formatHM(r.next.time)}` : ''}` : r.last ? `última ${since(r.last.date!, today)}` : 'nada marcado'}</small>
            </span>
            {(todo || CHECK_TONE[st] === 'late') && <i className="hp-st is-late">{todo ? `${r.todo} a fazer` : CHECK_TEXT[st]}</i>}
          </button>
        )
      })}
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

const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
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
        const when = i.date ? `${dateWithWeekday(i.date)}${i.time ? ` · ${formatHM(i.time)}` : ''}${i.date >= today ? ` (${relativeDay(i.date, today) ?? since(today, i.date).replace('há', 'em')})` : ''}` : null
        return (
          <li key={i.id} className={cn('health-row', late && 'is-late')} style={{ '--sc': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
            <button type="button" className="health-row-main" onClick={() => openItem('consulta', i.id)}>
              <span className="health-day" aria-hidden>
                <b>{i.date ? Number(i.date.slice(8)) : '?'}</b>
                {i.date && MON[Number(i.date.slice(5, 7)) - 1]}
              </span>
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
    <div className="ds-grid is-specs" role="group" aria-label="Profissionais">
      {pros.map((p) => {
        const specs = data.specsOf(p).map((k) => data.specialties.find((s) => s.key === k)).filter((x): x is Specialty => !!x)
        const mine = data.items.filter((i) => i.proId === p.id)
        const last = mine.filter((i) => i.status === 'realizado' && i.date).sort((a, b) => b.date!.localeCompare(a.date!))[0]
        const next = nextAppointments(mine, today)[0]
        const photo = p.files.find((f) => !/\.pdf$/i.test(f) && !f.startsWith('data:application/pdf'))
        const tel = p.phone?.replace(/[^\d+]/g, '')
        return (
          <div key={p.id} className="ds" style={{ '--sc': specs[0]?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
            <button type="button" className="ds-open" onClick={() => openItem('profissional', p.id)}>
              <span className="ds-av" aria-hidden>
                {photo ? <MediaView media={{ ref: photo, type: 'imagem' }} /> : p.name.replace(/^(dra?|sra?)\.?\s+/i, '').charAt(0).toUpperCase()}
              </span>
              <span className="ds-tx">
                <b>{p.name}</b>
                <small>{[showSpec && specs.length ? specs.map((s) => s.name).join(', ') : null, p.kind === 'clinica' ? 'Clínica' : null, next ? `próxima ${dateShort(next.date!)}` : last ? `última ${since(last.date!, today)}` : null].filter(Boolean).join(' · ') || 'sem especialidade'}</small>
                {p.rating ? <small className="pro-stars">{'★'.repeat(p.rating)}</small> : null}
              </span>
            </button>
            {tel && (
              <a className="icon-btn" href={`tel:${tel}`} aria-label={`Ligar para ${p.name}`}>
                <Phone aria-hidden className="h-4 w-4" />
              </a>
            )}
          </div>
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
