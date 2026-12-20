import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { Button, Checkbox, Dialog, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert } from '@/data/hooks'
import { WEEKDAY_SHORT } from '@/domain/tasks'
import { addDaysISO, localDayOf, weekdayOfISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { CardMenu } from '../common/CardMenu'
import { emotionColor, strongestByDay } from './emotion'

const EMPTY: never[] = []

/** Mostrar a emoção do dia no Calendário principal (16/12, M3); ela desliga na caixinha do quadro ou no Diário emocional. */
export function useEmotionInCalendar() {
  const { value, save } = usePreference<{ show: boolean }>('calendario:emocao', { show: true })
  return { show: value.show !== false, setShow: (show: boolean) => save({ show }) }
}

const QUICK_EMOTIONS = ['Alegria', 'Calma', 'Cansaço', 'Ansiedade', 'Tristeza', 'Gratidão']

/**
 * Quadro “Como você está hoje?” na visão Dia do Calendário (A2, 20/12): tocar numa emoção abre a janelinha já preenchida
 * (com a intensidade) para confirmar; o registro vai para o Diário emocional (o mesmo de sempre, sem cópia).
 * Embaixo, a cor da emoção mais forte de cada dia da semana. O “Mostrar no Calendário” fica no menu ⋯.
 */
export function DayEmotionCard({ date, today }: { date: string; today: string }) {
  const pref = useEmotionInCalendar()
  const entries = useCollection('therapy_entries').data ?? EMPTY
  const insert = useInsert('therapy_entries')
  const navigate = useNavigate()
  const [ask, setAsk] = useState<{ emotion: string; intensity: number } | null>(null)
  const byDay = useMemo(() => strongestByDay(entries.filter((e) => !e.deletedAt)), [entries])
  if (!pref.show) return null
  const todays = entries.filter((e) => !e.deletedAt && e.kind === 'emocao' && localDayOf(e.at) === date)
  const best = byDay.get(date)
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(date, i - 6))
  const save = () => {
    if (!ask?.emotion.trim()) return
    const at = date === today ? new Date().toISOString() : new Date(`${date}T12:00:00`).toISOString()
    const emotion = ask.emotion.trim().slice(0, 40)
    insert.mutate({ kind: 'emocao', at, day: localDayOf(at), title: emotion, body: '', data: { emotions: [emotion], intensity: ask.intensity }, tags: [], favorite: false, position: 0 })
    toast({ message: 'Guardado no Diário emocional.' })
    setAsk(null)
  }
  return (
    <section className="card day-card" aria-label="Como você estava">
      <div className="day-card-head">
        <h2 className="card-title m-0 flex items-center gap-2">
          <Heart className="size-4" aria-hidden /> {date === today ? 'Como você está hoje?' : 'Como você estava'}
        </h2>
        <CardMenu label="Opções de como você está">
          <label className="day-card-show">
            <Checkbox checked={pref.show} onChange={pref.setShow} label="Mostrar a emoção do dia no Calendário" />
            <span aria-hidden>Mostrar no Calendário</span>
          </label>
        </CardMenu>
      </div>
      {best && (
        <p className="day-emo-now">
          <i className="day-emotion-dot is-sm" style={{ background: emotionColor(best.emotion) }} aria-hidden />
          <span>
            <b>{best.emotion}</b>
            <small className="text-muted">
              {' '}
              {best.intensity ? `· intensidade ${best.intensity}` : ''}
              {todays.length > 1 ? ` · ${todays.length} registros no dia` : ''}
            </small>
          </span>
        </p>
      )}
      <div className="day-emo-chips" role="group" aria-label="Registrar uma emoção">
        {QUICK_EMOTIONS.map((e) => (
          <button key={e} type="button" className="day-emo-chip" style={{ '--c': emotionColor(e) } as CSSProperties} onClick={() => setAsk({ emotion: e, intensity: 5 })}>
            <i aria-hidden /> {e}
          </button>
        ))}
        <button type="button" className="day-emo-chip is-other" onClick={() => setAsk({ emotion: '', intensity: 5 })}>
          + outra
        </button>
      </div>
      <ol className="day-emo-week" aria-label="A emoção mais forte de cada dia da semana">
        {week.map((d) => {
          const b = byDay.get(d)
          return (
            <li key={d} title={b ? `${d.split('-').reverse().join('/')}: ${b.emotion}` : `${d.split('-').reverse().join('/')}: sem registro`}>
              <i style={{ background: b ? emotionColor(b.emotion) : undefined }} className={b ? undefined : 'is-empty'} aria-hidden />
              <small>{d === today ? 'hoje' : WEEKDAY_SHORT[weekdayOfISO(d)]}</small>
              <span className="sr-only">{b ? b.emotion : 'sem registro'}</span>
            </li>
          )
        })}
      </ol>
      <button type="button" className="link-btn text-sm self-start" onClick={() => void navigate({ to: (best ? '/palavras/diario/arquivo' : '/palavras/diario/emocional') as never, search: (best && todays[0] ? { abrir: todays[0].id } : {}) as never })}>
        {best ? 'Ver no Diário' : 'Escrever mais no Diário emocional'} ›
      </button>
      <Dialog open={!!ask} onOpenChange={(o) => !o && setAsk(null)} title="Registrar como estou" eyebrow="Diário emocional">
        {ask && (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <TextField label="Emoção" value={ask.emotion} onChange={(e) => setAsk({ ...ask, emotion: e.target.value })} maxLength={40} required autoFocus={!ask.emotion} />
            <div className="flex flex-col gap-1.5">
              <span className="field-label">Intensidade</span>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Intensidade (1 a 10)">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={ask.intensity === n} className="chip chip-sm" onClick={() => setAsk({ ...ask, intensity: n })}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => (setAsk(null), void navigate({ to: '/palavras/diario/emocional' as never }))}>
                Escrever mais
              </Button>
              <Button type="submit">Salvar</Button>
            </div>
          </form>
        )}
      </Dialog>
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
