import type { ReactNode } from 'react'
import { Feather, Flame, HeartHandshake, MoonStar, Sparkles, Wind } from 'lucide-react'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { tally, type MomentMore } from '@/domain/connection'
import { lightMoon, MOON4, moon4On, PHASE4 } from '@/domain/dreams'
import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'

type Row = { date: string; time: string | null; what: string; more: MomentMore }
const DAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const shortWeekday = (iso: string) => DAYS[weekdayOfISO(iso)]!
const times = (n: number) => (n === 1 ? '1 vez' : `${n} vezes`)

const Card = ({ icon, title, count, children }: { icon: ReactNode; title: string; count?: string; children: ReactNode }) => (
  <section className="card con-card" aria-label={title}>
    <h2>
      <span>{icon}</span> {title} {count && <small>{count}</small>}
    </h2>
    {children}
  </section>
)
const Bar = ({ label, info, size }: { label: string; info: string; size: number }) => (
  <li>
    <span>
      <b>{label}</b> <small>{info}</small>
    </span>
    <i style={{ width: `${Math.max(4, size * 100)}%` }} />
  </li>
)
export const MonthCandle = ({ size, on }: { size: number; on: boolean }) => (
  <svg viewBox="0 0 30 90" aria-hidden="true">
    {on && <path className="year-flame" d={`M15 ${66 - size * 54}c4 5 4 8 4 10a4 4 0 0 1-8 0c0-2 1-5 4-10z`} />}
    <path d={`M9 ${on ? 83 - size * 54 : 84}h12V88H9z`} fill="currentColor" opacity={on ? 0.8 : 0.3} />
  </svg>
)

/** O que os momentos dela contam: a semana, os tipos, a Lua, como chega e sai, o que usa e a última intenção. */
export function ConnectionCards({ rows, today }: { rows: Row[]; today: string }) {
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6))
  const has = new Set(rows.map((r) => r.date))
  const days = week.filter((d) => has.has(d)).length
  const types = tally(rows.map((r) => r.what)).slice(0, 4)
  const moons = new Map(tally(rows.map((r) => moon4On(r.date))))
  const before = tally(rows.map((r) => r.more.antes))
  const after = tally(rows.map((r) => r.more.depois))
  const used = tally(rows.flatMap((r) => r.more.usei)).slice(0, 10)
  const last = [...rows].filter((r) => r.more.intencao).sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))[0]
  const wait = <p className="text-sm text-muted">Aparece quando você contar isso num momento.</p>
  return (
    <div className="con-cards">
      <Card icon={<Flame aria-hidden />} title="A minha semana" count={days === 1 ? '1 dia' : `${days} dias`}>
        <WeekCandles week={week} has={has} />
      </Card>
      <Card icon={<HeartHandshake aria-hidden />} title="Como eu mais me conecto">
        {types.length ? (
          <ul className="con-bars">
            {types.map(([t, n]) => (
              <Bar key={t} label={t} info={times(n)} size={n / types[0]![1]} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Os seus momentos aparecem aqui.</p>
        )}
      </Card>
      <Card icon={<MoonStar aria-hidden />} title="Em que Lua eu me conecto">
        <div className="con-moons">
          {MOON4.map((m) => (
            <span key={m}>
              <MoonPhaseIcon phase={lightMoon(PHASE4[m])} aria-hidden />
              <b>{moons.get(m) ?? 0}</b>
              {m.toLowerCase()}
            </span>
          ))}
        </div>
      </Card>
      <Card icon={<Wind aria-hidden />} title="Como eu chego e como eu saio">
        {before[0] || after[0] ? (
          <ul className="con-bars">
            {before[0] && <Bar label="Antes" info={`mais vezes ${before[0][0].toLowerCase()}`} size={before[0][1] / before.reduce((a, b) => a + b[1], 0)} />}
            {after[0] && <Bar label="Depois" info={`mais vezes ${after[0][0].toLowerCase()}`} size={after[0][1] / after.reduce((a, b) => a + b[1], 0)} />}
          </ul>
        ) : (
          wait
        )}
      </Card>
      <Card icon={<Sparkles aria-hidden />} title="O que mais uso">
        {used.length ? (
          <div className="caps">
            {used.map(([t, n]) => (
              <span key={t} className="cap-chip is-flat">
                {t} {n}
              </span>
            ))}
          </div>
        ) : (
          wait
        )}
      </Card>
      <Card icon={<Feather aria-hidden />} title="A minha última intenção">
        {last ? <p className="con-quote">“{last.more.intencao}”</p> : wait}
      </Card>
    </div>
  )
}

/** Uma velinha para cada dia: acesa quando houve conexão. */
export function WeekCandles({ week, has }: { week: string[]; has: Set<string> }) {
  return (
    <ol className="week-candles">
      {week.map((d, i) => (
        <li key={d} className={cn(has.has(d) && 'is-lit')} aria-label={`${i === week.length - 1 ? 'hoje' : shortWeekday(d)}: ${has.has(d) ? 'acesa' : 'apagada'}`}>
          <svg viewBox="0 0 24 44" aria-hidden="true">
            {has.has(d) && <path className="year-flame" d="M12 3c4 6 5 8 5 11a5 5 0 0 1-10 0c0-3 1-5 5-11z" />}
            <path d="M12 18v5" stroke="currentColor" strokeWidth="1.4" />
            <rect className="wax" x="7" y="22" width="10" height="18" rx="2" />
            <path d="M4 41h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <small>{i === week.length - 1 ? 'hoje' : shortWeekday(d)}</small>
        </li>
      ))}
    </ol>
  )
}
