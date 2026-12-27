import type { CSSProperties, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, History, Moon, Sparkle, Sun, Sunrise } from 'lucide-react'
import { addDaysISO, startOfWeekISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, longDayFmt, noon } from '../calendar/shared'

const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/**
 * O alto do dia, igual em todas as páginas de rotina (28/12, prévia aprovada): a roda com o que já foi feito,
 * o dia por extenso e a semana para pular de um dia para outro. Vale para Geral, Casa, Beleza, Treinos e Estudos.
 */
export function DayHead({ date, today, done, total, onDate, has, children }: { date: string; today: string; done: number; total: number; onDate: (iso: string) => void; /** a bolinha nos dias que têm alguma coisa */ has?: (iso: string) => boolean; /** embaixo do nome do dia */ children?: ReactNode }) {
  const start = startOfWeekISO(date)
  return (
    <section className="rd-head">
      <svg className="rd-ring" viewBox="0 0 76 76" role="progressbar" aria-label="Feitas do dia" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-valuetext={`${done} de ${total} feitas`}>
        <circle cx="38" cy="38" r="32" className="is-bg" />
        <circle cx="38" cy="38" r="32" className="is-on" strokeDasharray={`${total ? (done / total) * 201 : 0} 201`} transform="rotate(-90 38 38)" strokeOpacity={done ? 1 : 0} />
        <text x="38" y="44" textAnchor="middle">
          {done}/{total}
        </text>
      </svg>
      <div className="rd-title">
        <h2 aria-live="polite">{capitalize(longDayFmt.format(noon(date)))}</h2>
        {children && <div className="rd-sub">{children}</div>}
      </div>
      <div className="rd-week">
        {date !== today && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDate(today)}>
            Hoje
          </button>
        )}
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(date, -1))} aria-label="Dia anterior">
          <ChevronLeft className="h-5 w-5" />
        </button>
        {Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)).map((iso) => (
          <button key={iso} type="button" className={cn('rd-d', iso === today && 'is-today')} aria-current={iso === date ? 'date' : undefined} aria-label={capitalize(longDayFmt.format(noon(iso)))} onClick={() => onDate(iso)}>
            <span aria-hidden>{WD[noon(iso).getUTCDay()]}</span>
            <b aria-hidden>{Number(iso.slice(8))}</b>
            <i className={has?.(iso) ? 'is-on' : undefined} aria-hidden />
          </button>
        ))}
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(date, 1))} aria-label="Próximo dia">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  )
}

const LOOK: Record<string, { bg: string; icon: typeof Sun }> = {
  manha: { bg: '#fbeedd', icon: Sunrise },
  tarde: { bg: '#e6eefa', icon: Sun },
  noite: { bg: '#e8e1f5', icon: Moon },
  late: { bg: '#fbe4ea', icon: History },
}

/** Um bloco do dia (Manhã, Tarde, Noite, um cômodo ou as atrasadas), com a faixa colorida no alto. */
export function DayBox({ slot, label, note, color, className, children, tools, ...rest }: { /** manha, tarde, noite, late ou outra coisa */ slot: string; label: string; note?: string; color?: string | null; className?: string; children: ReactNode; tools?: ReactNode } & { 'data-slot'?: string }) {
  const look = LOOK[slot]
  const Ic = look?.icon ?? Sparkle
  return (
    <section className={cn('rd-box day-group', className)} aria-label={label} style={{ '--g': look?.bg ?? (color ? `color-mix(in srgb, ${color} 20%, #fff)` : '#ece7f4') } as CSSProperties} {...rest}>
      <header>
        <Ic aria-hidden />
        <h3>{label}</h3>
        {note && <small>{note}</small>}
        {tools}
      </header>
      {children}
    </section>
  )
}
