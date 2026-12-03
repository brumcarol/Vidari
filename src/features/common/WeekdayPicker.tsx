const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Escolha de dias da semana (0 = domingo). */
export function WeekdayPicker({ value, onChange, label, hint }: { value: number[]; onChange: (v: number[]) => void; label: string; hint?: string }) {
  const toggle = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort())
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="field-label mb-1.5">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {LETTERS.map((l, d) => (
          <button key={d} type="button" className="chip weekday-chip" aria-pressed={value.includes(d)} aria-label={NAMES[d]} onClick={() => toggle(d)}>
            {l}
          </button>
        ))}
      </div>
      {hint && <p className="m-0 mt-1 text-xs text-muted">{hint}</p>}
    </fieldset>
  )
}
