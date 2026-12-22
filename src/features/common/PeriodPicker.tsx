import { useState } from 'react'
import { CalendarRange } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { isAllTime, MONTHS_LONG, MONTHS_SHORT, periodLabel, toggleMonth, toggleYear, type PeriodSel } from '@/domain/journal'
import { cn } from '@/lib/cn'

/**
 * Escolher um período: anos × meses, cada ano com os seus meses (jan de 2025 não liga jan de 2026).
 * Tocar no ano liga o ano inteiro; nada escolhido = tudo. Usado no Arquivo do Diário, no Diário de leitura e na Estante.
 */
export function PeriodPicker({ value, onChange, years, label = 'Período' }: { value: PeriodSel; onChange: (v: PeriodSel) => void; years: string[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const all = isAllTime(value)
  return (
    <>
      <button type="button" className={cn('filter-pill period-pill', !all && 'is-on')} onClick={() => setOpen(true)} aria-label={`${label}: ${periodLabel(value)}. Escolher`}>
        <CalendarRange aria-hidden className="h-3.5 w-3.5" />
        <span className="filter-pill-label">{label}:</span> <b>{periodLabel(value)}</b>
      </button>
      {open && (
        <Dialog open onOpenChange={setOpen} title={label} description="Escolha um ou mais meses em cada ano (são independentes). Tocar no ano escolhe o ano inteiro.">
          <PeriodMatrix value={value} onChange={onChange} years={years} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted">{all ? 'Mostrando tudo' : periodLabel(value)}</span>
            <span className="flex gap-2">
              <Button variant="ghost" onClick={() => onChange({})} disabled={all}>
                Limpar
              </Button>
              <Button variant="primary" onClick={() => setOpen(false)}>
                Pronto
              </Button>
            </span>
          </div>
        </Dialog>
      )}
    </>
  )
}

/** O quadro de anos × meses (também aparece solto, sem a janela). */
export function PeriodMatrix({ value, onChange, years }: { value: PeriodSel; onChange: (v: PeriodSel) => void; years: string[] }) {
  return (
    <div className="period-scroll">
      <table className="period-mx">
        <caption className="sr-only">Anos e meses</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Ano</span>
            </th>
            {MONTHS_SHORT.map((m) => (
              <th key={m} scope="col">
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {years.map((y) => {
            const sel = value[y]
            const whole = !!sel && sel.length === 0
            return (
              <tr key={y}>
                <th scope="row">
                  <button type="button" className={cn('period-year', whole && 'is-on', sel && !whole && 'is-part')} aria-pressed={whole} onClick={() => onChange(toggleYear(value, y))}>
                    {y}
                  </button>
                </th>
                {MONTHS_SHORT.map((m, i) => {
                  const on = whole || !!sel?.includes(i + 1)
                  return (
                    <td key={m}>
                      <button type="button" className={cn('period-cell', on && 'is-on')} aria-pressed={on} aria-label={`${MONTHS_LONG[i]} de ${y}`} onClick={() => onChange(toggleMonth(value, y, i + 1))}>
                        {m}
                      </button>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
