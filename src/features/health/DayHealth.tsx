import { type CSSProperties } from 'react'
import { HeartPulse } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { modalityColor, sessionsOnWeekday } from '@/domain/health'
import { weekdayOfISO } from '@/lib/format'

const EMPTY: never[] = []
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)

/**
 * Quadro “Saúde do dia” ao lado da visão Dia do Calendário (17/12): os treinos feitos fora do plano.
 * As consultas (28/12) e os treinos do plano ficam na própria lista do dia (com check e “Iniciar”).
 * Some quando o dia não tem nada disso.
 */
export function DayHealthCard({ date, today }: { date: string; today: string }) {
  const sessions = alive(useCollection('fit_sessions').data ?? EMPTY)
  const logs = alive(useCollection('fit_logs').data ?? EMPTY)
  const plan = sessionsOnWeekday(sessions, weekdayOfISO(date))
  const dayLogs = logs.filter((l) => l.date === date)
  const extra = dayLogs.filter((l) => !plan.some((s) => s.id === l.sessionId))
  if (!extra.length) return null
  return (
    <section className="card" aria-label="Saúde do dia">
      <h2 className="card-title mb-2 flex items-center gap-2">
        <HeartPulse className="size-4" aria-hidden /> {date === today ? 'Saúde de hoje' : 'Saúde do dia'}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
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
