import { useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useInsert, useUpdate } from '@/data/hooks'
import type { HealthItem, HealthStatus } from '@/domain/entities'
import { HEALTH_STATUSES } from '@/domain/entities'
import { HEALTH_KIND_LABELS, HEALTH_STATUS_COLORS, HEALTH_STATUS_LABELS, isOverdue } from '@/domain/health'
import { addDaysISO, dateShort, formatCurrency, inWeekOrder, startOfWeekISO, todayISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { catalogOptions } from '../catalog/options'
import { useOpenItem } from '../item/useOpenItem'
import { GroupByMenu, GroupedBodies, monthGroup, useTableGroups } from '../common/TableGroups'
import { afterDone } from './dialogs'
import { StatusPill, type HealthData } from './parts'

/** As visualizações de Médicos (o olho): todas ligadas, a Lista primeiro. */
export const DOC_VIEW_IDS = ['list', 'cards', 'table', 'kanban', 'month'] as const
export type DocView = (typeof DOC_VIEW_IDS)[number]
export const DOC_VIEW_OPTIONS = catalogOptions<DocView>(
  DOC_VIEW_IDS,
  { list: 'uma linha por consulta, exame ou procedimento', cards: 'cartões com o essencial', table: 'tipo, nome, profissional, situação, data e valor', kanban: 'uma coluna por situação; arraste para mudar', month: 'o que tem data, no mês' },
  { list: 'Lista', cards: 'Cartões', table: 'Tabela', kanban: 'Quadro', month: 'Calendário' },
)

/** Trocar a situação (realizado pergunta o valor e oferece lançar o gasto, como na lista). */
function useSetStatus(data: HealthData) {
  const update = useUpdate('health_items')
  const insert = useInsert('health_items').mutate
  const today = todayISO()
  return (i: HealthItem, status: HealthStatus) => {
    if (status === i.status) return
    const date = status === 'realizado' && !i.date ? today : i.date
    update.mutate({ id: i.id, patch: { status, date } })
    if (status === 'realizado') afterDone({ ...i, status, date }, data, insert)
  }
}

const whenOf = (i: HealthItem) => (i.date ? `${dateShort(i.date)}${i.time ? ` ${formatHM(i.time)}` : ''}` : null)
const moneyOf = (i: HealthItem) => (i.status === 'realizado' && i.paid ? formatCurrency(i.paid) : i.estimated ? `~${formatCurrency(i.estimated)}` : null)

function StatusSelect({ item, onChange }: { item: HealthItem; onChange: (s: HealthStatus) => void }) {
  return (
    <label className="health-status-select">
      <StatusPill status={item.status} />
      <select value={item.status} onChange={(e) => onChange(e.target.value as HealthStatus)} aria-label={`Situação de ${item.name}`}>
        {HEALTH_STATUSES.map((s) => (
          <option key={s} value={s}>
            {HEALTH_STATUS_LABELS[s]}
          </option>
        ))}
      </select>
    </label>
  )
}

export function DocCards({ data, items, showSpec }: { data: HealthData; items: HealthItem[]; showSpec: boolean }) {
  const openItem = useOpenItem()
  const setStatus = useSetStatus(data)
  const today = todayISO()
  return (
    <div className="doc-cards">
      {items.map((i) => {
        const pro = data.pros.find((p) => p.id === i.proId)
        const spec = data.specialties.find((s) => s.key === i.specialty)
        return (
          <article key={i.id} className={cn('doc-card', isOverdue(i, today) && 'is-late')} style={{ '--sc': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
            <button type="button" className="doc-card-main" onClick={() => openItem('consulta', i.id)}>
              <span className="health-kind">{[HEALTH_KIND_LABELS[i.kind], showSpec && spec ? `${spec.icon} ${spec.name}` : null].filter(Boolean).join(' · ')}</span>
              <b className="doc-card-name">{i.name}</b>
              {pro && <small className="text-muted">{pro.name}</small>}
              <small className="text-muted">{[whenOf(i), i.deadline && !i.date ? `até ${dateShort(i.deadline)}` : null, i.place, moneyOf(i)].filter(Boolean).join(' · ') || ' '}</small>
            </button>
            <div className="doc-card-foot">
              <StatusSelect item={i} onChange={(s) => setStatus(i, s)} />
            </div>
          </article>
        )
      })}
    </div>
  )
}

export function DocTable({ data, items, showSpec }: { data: HealthData; items: HealthItem[]; showSpec: boolean }) {
  const openItem = useOpenItem()
  const setStatus = useSetStatus(data)
  const tg = useTableGroups('saude-medicos', items, [
    { key: 'situacao', label: 'Situação', get: (i) => ({ key: i.status, label: HEALTH_STATUS_LABELS[i.status], order: HEALTH_STATUSES.indexOf(i.status) }) },
    { key: 'tipo', label: 'Tipo', get: (i) => HEALTH_KIND_LABELS[i.kind] },
    { key: 'especialidade', label: 'Especialidade', get: (i) => data.specialties.find((s) => s.key === i.specialty)?.name },
    { key: 'profissional', label: 'Profissional', get: (i) => data.pros.find((p) => p.id === i.proId)?.name },
    { key: 'mes', label: 'Mês', get: (i) => monthGroup(i.date ?? i.deadline) },
  ])
  return (
    <div className="doc-table-wrap">
      <div className="tg-bar">
        <GroupByMenu g={tg} />
      </div>
      <table className="doc-table">
        <thead>
          <tr>
            <th>Tipo</th>
            <th>Nome</th>
            {showSpec && <th>Especialidade</th>}
            <th>Profissional</th>
            <th>Situação</th>
            <th>Data</th>
            <th>Prazo</th>
            <th className="text-right">Valor</th>
          </tr>
        </thead>
        <GroupedBodies
          g={tg}
          span={showSpec ? 8 : 7}
          render={(i) => {
            const spec = data.specialties.find((s) => s.key === i.specialty)
            return (
              <tr key={i.id}>
                <td>{HEALTH_KIND_LABELS[i.kind]}</td>
                <td>
                  <button type="button" className="doc-link" onClick={() => openItem('consulta', i.id)}>
                    {i.name}
                  </button>
                </td>
                {showSpec && <td>{spec ? `${spec.icon} ${spec.name}` : '—'}</td>}
                <td>{data.pros.find((p) => p.id === i.proId)?.name ?? '—'}</td>
                <td>
                  <StatusSelect item={i} onChange={(s) => setStatus(i, s)} />
                </td>
                <td>{whenOf(i) ?? '—'}</td>
                <td>{i.deadline ? dateShort(i.deadline) : '—'}</td>
                <td className="text-right">{moneyOf(i) ?? '—'}</td>
              </tr>
            )
          }}
        />
      </table>
    </div>
  )
}

/** Quadro: uma coluna por situação. Arrastar o cartão (ou trocar no seletor) muda a situação. */
export function DocKanban({ data, items, showSpec }: { data: HealthData; items: HealthItem[]; showSpec: boolean }) {
  const openItem = useOpenItem()
  const setStatus = useSetStatus(data)
  const [over, setOver] = useState<HealthStatus | null>(null)
  const drop = (status: HealthStatus, id: string) => {
    const i = items.find((x) => x.id === id)
    if (i) setStatus(i, status)
    setOver(null)
  }
  return (
    <div className="doc-board" aria-label="Quadro por situação">
      {HEALTH_STATUSES.map((st) => {
        const col = items.filter((i) => i.status === st)
        return (
          <section
            key={st}
            className={cn('doc-col', over === st && 'is-over')}
            aria-label={HEALTH_STATUS_LABELS[st]}
            style={{ '--s': HEALTH_STATUS_COLORS[st] } as CSSProperties}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(st)
            }}
            onDragLeave={() => setOver((o) => (o === st ? null : o))}
            onDrop={(e) => {
              e.preventDefault()
              drop(st, e.dataTransfer.getData('text/plain'))
            }}
          >
            <header className="doc-col-head">
              <b>{HEALTH_STATUS_LABELS[st]}</b> <small className="text-muted">{col.length}</small>
            </header>
            {col.map((i) => {
              const spec = data.specialties.find((s) => s.key === i.specialty)
              return (
                <article key={i.id} className="doc-kcard" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', i.id)} style={{ '--sc': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
                  <button type="button" className="doc-kcard-main" onClick={() => openItem('consulta', i.id)}>
                    <span className="health-kind">{[HEALTH_KIND_LABELS[i.kind], showSpec && spec ? spec.name : null].filter(Boolean).join(' · ')}</span>
                    <b>{i.name}</b>
                    <small className="text-muted">{[whenOf(i), i.deadline && !i.date ? `até ${dateShort(i.deadline)}` : null].filter(Boolean).join(' · ')}</small>
                  </button>
                  <select className="doc-kcard-move" value={i.status} onChange={(e) => setStatus(i, e.target.value as HealthStatus)} aria-label={`Mover ${i.name} para`}>
                    {HEALTH_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {HEALTH_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </article>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** Calendário do mês: cada coisa no dia marcado (ou no prazo, se ainda não tem dia). */
export function DocMonth({ data, items }: { data: HealthData; items: HealthItem[] }) {
  const openItem = useOpenItem()
  const today = todayISO()
  const [ym, setYm] = useState(today.slice(0, 7))
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const first = `${ym}-01`
  const start = startOfWeekISO(first)
  const days = Array.from({ length: 42 }, (_, k) => addDaysISO(start, k))
  const weeks = days[35]!.slice(0, 7) === ym ? 6 : 5
  const dayOf = (i: HealthItem) => i.date ?? i.deadline ?? null
  const shift = (d: number) => {
    const t = new Date(y, m - 1 + d, 1)
    setYm(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`)
  }
  const noDate = items.filter((i) => !dayOf(i)).length
  return (
    <section className="doc-month" aria-label="Calendário">
      <header className="doc-month-head">
        <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => shift(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <b>
          {MONTHS[m - 1]} de {y}
        </b>
        <button type="button" className="icon-btn" aria-label="Próximo mês" onClick={() => shift(1)}>
          <ChevronRight className="h-4 w-4" />
        </button>
        {ym !== today.slice(0, 7) && (
          <button type="button" className="chip chip-sm" onClick={() => setYm(today.slice(0, 7))}>
            Hoje
          </button>
        )}
      </header>
      <div className="doc-month-grid">
        {inWeekOrder(WD).map((d) => (
          <span key={d} className="doc-month-wd">
            {d}
          </span>
        ))}
        {days.slice(0, weeks * 7).map((d) => {
          const xs = items.filter((i) => dayOf(i) === d)
          return (
            <div key={d} className={cn('doc-day', d.slice(0, 7) !== ym && 'is-out', d === today && 'is-today')}>
              <span className="doc-day-n">{Number(d.slice(8))}</span>
              {xs.map((i) => {
                const spec = data.specialties.find((s) => s.key === i.specialty)
                return (
                  <button key={i.id} type="button" className={cn('doc-ev', !i.date && 'is-deadline')} style={{ '--sc': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties} onClick={() => openItem('consulta', i.id)} title={`${i.name} · ${HEALTH_STATUS_LABELS[i.status]}`}>
                    {!i.date && 'prazo: '}
                    {i.time ? `${formatHM(i.time)} ` : ''}
                    {i.name}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      {noDate > 0 && <p className="m-0 text-xs text-muted">{noDate === 1 ? '1 item sem data nem prazo não aparece' : `${noDate} itens sem data nem prazo não aparecem`} no calendário.</p>}
    </section>
  )
}
