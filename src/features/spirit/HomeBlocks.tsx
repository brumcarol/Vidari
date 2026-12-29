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

const DROP = [2.2, 4.1, 2.9, 5, 3.3, 4.5, 2.5]
/** A semana em sete lanternas penduradas num galho: acende a do dia em que houve conexão (29/12). */
export function WeekLanterns({ week, has, children }: { week: string[]; has: Set<string>; children: ReactNode }) {
  return (
    <div className="lan-sky">
      <svg className="lan-back" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 176Q60 150 120 168T250 160T400 170V240H0Z" fill="#2a2058" />
        <path d="M0 204Q90 180 190 200T400 192V240H0Z" fill="#1a1440" />
        {[14, 44, 330, 362, 388].map((x, i) => (
          <path key={x} d={`M${x} ${118 + (i % 3) * 14}l9 26h-5l8 24h-5l10 30h-34l10-30h-5l8-24h-5Z`} fill="#17113a" />
        ))}
      </svg>
      <svg className="lan-bough" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-5 14Q90 30 190 17T405 20V13Q300 6 190 11T-5 3Z" fill="#4a3444" />
        <path d="M70 21Q84 34 102 36M250 13Q268 28 292 27" stroke="#4a3444" strokeWidth="2" fill="none" />
        {[[30, 20, 20], [58, 25, -30], [96, 35, 40], [104, 24, -20], [150, 22, 25], [205, 17, -25], [236, 15, 35], [288, 27, -35], [300, 14, 15], [352, 17, -30], [380, 19, 28]].map(([x, y, r]) => (
          <path key={x} d="M0 0C-4 -4 -4 -11 0 -15C4 -11 4 -4 0 0" transform={`translate(${x} ${y! + 7}) rotate(${r! + 180})`} fill="#5f7f6c" />
        ))}
      </svg>
      <ol>
        {week.map((d, i) => {
          const last = i === week.length - 1
          return (
            <li key={d} className={cn(has.has(d) && 'is-lit', last && 'is-today')} style={{ '--h': `${DROP[i % 7]}rem`, '--d': `${-i * 0.7}s` } as CSSProperties} aria-label={`${last ? 'hoje' : wdOf(d)}: ${has.has(d) ? 'acesa' : 'apagada'}`}>
              <svg viewBox="0 0 30 44" aria-hidden="true">
                <path d="M11 6a4 4 0 0 1 8 0" stroke="#b9a58e" strokeWidth="1.4" fill="none" />
                <path d="M7 12L15 5L23 12Z" fill="#8a7462" />
                <rect className="lan-glass" x="7.500" y="12" width="15" height="24" rx="1.500" />
                <path className="lan-fire" d="M15 18C18.500 23 18.500 28 15 29.500C11.500 28 11.500 23 15 18Z" />
                <rect x="12.500" y="29.500" width="5" height="6" fill="#efe6dc" opacity=".85" />
                <path d="M7.500 12V36M22.500 12V36M15 12V17" stroke="#8a7462" strokeWidth="1.500" />
                <rect x="5.500" y="35.500" width="19" height="4" rx="1.500" fill="#8a7462" />
              </svg>
              <small>{last ? 'hoje' : wdOf(d)}</small>
            </li>
          )
        })}
      </ol>
      {children}
    </div>
  )
}
