import { autoViews } from '@/domain/calendar-rules'
import { CALENDAR_VIEW_LABELS, CALENDAR_VIEWS, type CalendarView } from '@/domain/entities'

/**
 * Em quais visões do Calendário o item aparece.
 * Automático (padrão): pela regra do Calendário (data marcada na Mensal; dia da semana na Semanal; tudo na Diária).
 * Ou à mão: uma ou duas visões. Marcar as 3 volta ao automático.
 * (Guardado como antes: as 3 = automático, para os itens antigos seguirem a regra nova.)
 */
export function CalendarViewsPicker({ value, onChange, recurrence }: { value: CalendarView[]; onChange: (v: CalendarView[]) => void; recurrence?: string | null }) {
  const auto = value.length === CALENDAR_VIEWS.length
  const pick = (v: CalendarView) => {
    if (auto) return onChange([v])
    const next = value.includes(v) ? value.filter((x) => x !== v) : CALENDAR_VIEWS.filter((x) => x === v || value.includes(x))
    onChange(next)
  }
  const autoLabel = autoViews(recurrence)
    .map((v) => CALENDAR_VIEW_LABELS[v])
    .join(', ')
    .replace(/, ([^,]*)$/, ' e $1')
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="field-label mb-1.5">Aparece no Calendário</legend>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="chip" aria-pressed={auto} onClick={() => onChange([...CALENDAR_VIEWS])}>
          Automático
        </button>
        {CALENDAR_VIEWS.map((v) => (
          <button key={v} type="button" className="chip" aria-pressed={!auto && value.includes(v)} onClick={() => pick(v)}>
            {CALENDAR_VIEW_LABELS[v]}
          </button>
        ))}
      </div>
      <p className="m-0 mt-1 text-xs text-muted">{!value.length ? 'Escolha pelo menos uma.' : auto ? `Automático: aparece na ${autoLabel}.` : 'Escolhido à mão. Toque em Automático para voltar à regra do Calendário.'}</p>
    </fieldset>
  )
}
