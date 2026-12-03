import { CALENDAR_VIEW_LABELS, CALENDAR_VIEWS, type CalendarView } from '@/domain/entities'

/**
 * Em quais visões do Calendário o item aparece: uma, duas ou as 3.
 * Com "Nas 3" marcado, tocar numa visão deixa só ela.
 */
export function CalendarViewsPicker({ value, onChange }: { value: CalendarView[]; onChange: (v: CalendarView[]) => void }) {
  const all = value.length === CALENDAR_VIEWS.length
  const pick = (v: CalendarView) => {
    if (all) return onChange([v])
    const next = value.includes(v) ? value.filter((x) => x !== v) : CALENDAR_VIEWS.filter((x) => x === v || value.includes(x))
    onChange(next)
  }
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="field-label mb-1.5">Aparece no Calendário na visão</legend>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="chip" aria-pressed={all} onClick={() => onChange([...CALENDAR_VIEWS])}>
          Nas 3
        </button>
        {CALENDAR_VIEWS.map((v) => (
          <button key={v} type="button" className="chip" aria-pressed={!all && value.includes(v)} onClick={() => pick(v)}>
            {CALENDAR_VIEW_LABELS[v]}
          </button>
        ))}
      </div>
      {!value.length && <p className="m-0 mt-1 text-xs text-muted">Escolha pelo menos uma.</p>}
    </fieldset>
  )
}
