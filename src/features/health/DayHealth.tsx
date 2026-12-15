import { type CSSProperties } from 'react'
import { HeartPulse, Play } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { allSpecialties, HEALTH_KIND_LABELS, modalityColor, sessionsOnWeekday } from '@/domain/health'
import { weekdayOfISO } from '@/lib/format'
import { useOpenItem } from '../item/useOpenItem'
import { startWorkout } from './runStore'

const EMPTY: never[] = []
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)

/**
 * Quadro “Saúde do dia” ao lado da visão Dia do Calendário (17/12): as consultas, exames e procedimentos com data
 * e os treinos do plano da semana (com “Iniciar” no dia de hoje). Some quando o dia não tem nada de saúde.
 */
export function DayHealthCard({ date, today }: { date: string; today: string }) {
  const items = alive(useCollection('health_items').data ?? EMPTY)
  const specRows = useCollection('health_specialties').data ?? EMPTY
  const sessions = alive(useCollection('fit_sessions').data ?? EMPTY)
  const logs = alive(useCollection('fit_logs').data ?? EMPTY)
  const openItem = useOpenItem()
  const specs = allSpecialties(alive(specRows))
  const appts = items.filter((i) => i.date === date && i.status !== 'cancelado').sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
  const plan = sessionsOnWeekday(sessions, weekdayOfISO(date))
  const dayLogs = logs.filter((l) => l.date === date)
  const extra = dayLogs.filter((l) => !plan.some((s) => s.id === l.sessionId))
  if (!appts.length && !plan.length && !extra.length) return null
  return (
    <section className="card" aria-label="Saúde do dia">
      <h2 className="card-title mb-2 flex items-center gap-2">
        <HeartPulse className="size-4" aria-hidden /> {date === today ? 'Saúde de hoje' : 'Saúde do dia'}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {appts.map((i) => {
          const spec = specs.find((s) => s.key === i.specialty)
          return (
            <li key={i.id} className="pend-row" style={{ '--p': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
              <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('consulta', i.id)}>
                {spec?.icon} {i.name}
              </button>
              <span className="text-xs text-muted">{[i.time, HEALTH_KIND_LABELS[i.kind].toLowerCase(), i.status === 'realizado' ? 'feito' : null].filter(Boolean).join(' · ')}</span>
            </li>
          )
        })}
        {plan.map((s) => {
          const done = dayLogs.some((l) => l.sessionId === s.id)
          return (
            <li key={s.id} className="pend-row" style={{ '--p': modalityColor(s.modality) } as CSSProperties}>
              <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('treino', s.id)}>
                {s.name}
              </button>
              {done ? (
                <span className="text-xs text-muted">✓ feito</span>
              ) : date === today ? (
                <button type="button" className="icon-btn fit-play" aria-label={`Iniciar ${s.name}`} onClick={() => startWorkout(s.id, today)}>
                  <Play className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="text-xs text-muted">{[s.time, 'treino'].filter(Boolean).join(' · ')}</span>
              )}
            </li>
          )
        })}
        {extra.map((l) => (
          <li key={l.id} className="pend-row" style={{ '--p': modalityColor(l.modality) } as CSSProperties}>
            <span className="pend-title flex-1">{l.sessionName || 'Treino'}</span>
            <span className="text-xs text-muted">✓ feito</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
