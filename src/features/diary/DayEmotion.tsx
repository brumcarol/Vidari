import { useNavigate } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { Checkbox } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { localDayOf } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { emotionColor } from './emotion'

const EMPTY: never[] = []
const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Mostrar a emoção do dia no Calendário principal (16/12, M3); ela desliga na caixinha do quadro ou no Diário emocional. */
export function useEmotionInCalendar() {
  const { value, save } = usePreference<{ show: boolean }>('calendario:emocao', { show: true })
  return { show: value.show !== false, setShow: (show: boolean) => save({ show }) }
}

/**
 * Quadro "Como você estava" na visão Dia do Calendário: só a cor e o nome da emoção mais forte do dia (sem o texto).
 * Tocar abre o registro no Arquivo do Diário.
 */
export function DayEmotionCard({ date, today }: { date: string; today: string }) {
  const pref = useEmotionInCalendar()
  const entries = useCollection('therapy_entries').data ?? EMPTY
  const navigate = useNavigate()
  if (!pref.show) return null
  let best: { id: string; emotion: string; intensity: number; count: number } | null = null
  let count = 0
  for (const e of entries) {
    if (e.deletedAt || e.kind !== 'emocao' || localDayOf(e.at) !== date) continue
    const emotion = listOf(e.data?.emotions)[0]
    if (!emotion) continue
    count++
    const intensity = Number(e.data?.intensity) || 0
    if (!best || intensity >= best.intensity) best = { id: e.id, emotion, intensity, count: 0 }
  }
  return (
    <section className="card" aria-label="Como você estava">
      <h2 className="card-title mb-2 flex items-center gap-2">
        <Heart className="size-4" aria-hidden /> {date === today ? 'Como você está hoje' : 'Como você estava'}
      </h2>
      {best ? (
        <button type="button" className="day-look" onClick={() => void navigate({ to: '/palavras/diario/arquivo' as never, search: { abrir: best.id } as never })}>
          <i className="day-emotion-dot" style={{ background: emotionColor(best.emotion) }} aria-hidden />
          <span className="min-w-0 flex-1">
            <b>{best.emotion}</b>
            <small>
              {best.intensity ? `intensidade ${best.intensity}` : 'sem intensidade'}
              {count > 1 ? ` · ${count} registros no dia` : ''}
            </small>
          </span>
        </button>
      ) : (
        <p className="text-sm text-muted">Nenhum registro emocional neste dia.</p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="link-btn text-sm" onClick={() => void navigate({ to: '/palavras/diario/emocional' as never })}>
          {best ? 'Ver no Diário' : 'Registrar como estou'}
        </button>
        <label className="day-card-show">
          <Checkbox checked={pref.show} onChange={pref.setShow} label="Mostrar a emoção do dia no Calendário" />
          <span aria-hidden>Mostrar aqui</span>
        </label>
      </div>
    </section>
  )
}

/** Caixinha no Diário emocional: liga e desliga a emoção do dia no Calendário principal. */
export function EmotionInCalendarToggle() {
  const pref = useEmotionInCalendar()
  return (
    <label className="gr-cal-sync">
      <Checkbox checked={pref.show} onChange={pref.setShow} label="Mostrar a emoção do dia no Calendário principal" />
      <span>Mostrar a emoção do dia no Calendário principal (só a cor e o nome, sem o que você escreveu)</span>
    </label>
  )
}
