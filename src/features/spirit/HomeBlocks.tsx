import { useState, type CSSProperties, type ReactNode } from 'react'
import { Card } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { cn } from '@/lib/cn'
import { addDaysISO, dateWithWeekday, formatTime, todayISO, toISODateInTZ } from '@/lib/format'
import { moonIllumination, moonInfo, moonPhase, moonSign, upcomingPhases } from '@/lib/moon'
import { MoonDialog } from '../moon/MoonDialog'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const wdOf = (iso: string) => WD[new Date(`${iso}T12:00:00Z`).getUTCDay()]!

/** A Lua de hoje no céu, as sete noites que vêm e a próxima fase (29/12). */
export function MoonToday() {
  const [open, setOpen] = useState(false)
  const now = new Date()
  const today = todayISO()
  const moon = moonInfo(now)
  const sign = moonSign(now)
  const next = upcomingPhases(now)[0]
  return (
    <Card icon="moon" label="Lua de hoje" title="Lua de hoje">
      <button type="button" className="moon-sky" onClick={() => setOpen(true)} aria-label={`${moon.name}: abrir o painel da Lua`}>
        <MoonPhaseIcon phase={moon.phase} aria-hidden />
        <span>
          <b>{moon.name}</b>
          <small>
            {moon.waxing ? 'crescendo' : 'diminuindo'} · {Math.round(moonIllumination(moon.phase))}% iluminada
          </small>
          <small>
            Lua em {sign.name} {sign.symbol}
          </small>
        </span>
      </button>
      <p className="moon-say">{moon.description}</p>
      <ol className="moon-week" aria-label="As próximas noites">
        {Array.from({ length: 7 }, (_, i) => addDaysISO(today, i + 1)).map((d) => (
          <li key={d}>
            <MoonPhaseIcon phase={moonPhase(new Date(`${d}T23:00:00Z`))} aria-hidden />
            <small>{wdOf(d)}</small>
          </li>
        ))}
      </ol>
      {next && (
        <p className="moon-next">
          <b>{next.name}</b> {dateWithWeekday(toISODateInTZ(next.at))}, às {formatTime(next.at)}
        </p>
      )}
      <MoonDialog open={open} onOpenChange={setOpen} date={now} />
    </Card>
  )
}

const SIZES = [2, 1, 3, 1, 2, 3, 1]
/** A semana em sete velas de verdade sobre a mesa: fica acesa a do dia em que houve conexão (29/12). */
export function WeekCandles({ week, has, children }: { week: string[]; has: Set<string>; children: ReactNode }) {
  return (
    <div className="vela-mesa">
      <ol>
        {week.map((d, i) => {
          const last = i === week.length - 1
          const lit = has.has(d)
          const n = SIZES[i % 7]!
          return (
            <li key={d} className={cn(lit && 'is-lit', last && 'is-today')} style={{ '--t': [46, 62, 78][n - 1], '--d': `${-i * 0.37}s` } as CSSProperties} aria-label={`${last ? 'hoje' : wdOf(d)}: ${lit ? 'acesa' : 'apagada'}`}>
              <span aria-hidden="true">
                <img src={`/cenas/velas/vela-${n}${lit ? '' : '-apagada'}.webp`} alt="" />
                {lit && <img className="vela-chama" src="/cenas/velas/chama.webp" alt="" />}
              </span>
              <small>{last ? 'hoje' : wdOf(d)}</small>
            </li>
          )
        })}
      </ol>
      {children}
    </div>
  )
}
