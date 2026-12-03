import { useMemo, useState } from 'react'
import type { Habit, HabitFrequency, HabitLog } from '@/domain/entities'
import { completion, doneDates, frequencyOf, monthStartOf, streakOf, weekStartOf } from '@/domain/habits'
import { addDaysISO } from '@/lib/format'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'

type Period = 'semana' | 'mes' | 'ano'
const PERIODS: { value: Period; label: string }[] = [
  { value: 'semana', label: 'Esta semana' },
  { value: 'mes', label: 'Este mês' },
  { value: 'ano', label: 'Este ano' },
]
const FREQS: { value: HabitFrequency | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'diario', label: 'Diários' },
  { value: 'semanal', label: 'Semanais' },
  { value: 'mensal', label: 'Mensais' },
]
const weekFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'numeric', timeZone: 'UTC' })
const pct = (d: number, e: number) => (e ? Math.round((d / e) * 100) : null)

/** Evolução: quanto de cada hábito foi feito, sequências e a tendência semana a semana. */
export function ProgressView({ habits, logs, today }: { habits: Habit[]; logs: HabitLog[]; today: string }) {
  const [period, setPeriod] = useState<Period>('mes')
  const [freq, setFreq] = useState<HabitFrequency | 'todos'>('todos')
  const list = habits.filter((h) => freq === 'todos' || frequencyOf(h) === freq)
  const from = period === 'semana' ? weekStartOf(today) : period === 'mes' ? monthStartOf(today) : `${today.slice(0, 4)}-01-01`

  const stats = useMemo(
    () =>
      list.map((h) => {
        const d = doneDates(logs, h.id)
        // não conta dias antes de o hábito existir
        const start = h.createdAt && h.createdAt.slice(0, 10) > from ? h.createdAt.slice(0, 10) : from
        const c = completion(h, d, start, today, today)
        return { h, ...c, pct: pct(c.done, c.expected), streak: streakOf(h, d, today) }
      }),
    [list, logs, from, today],
  )
  const total = stats.reduce((s, x) => ({ done: s.done + x.done, expected: s.expected + x.expected }), { done: 0, expected: 0 })
  const ranked = stats.filter((s) => s.pct != null && s.expected >= 2).sort((a, b) => b.pct! - a.pct!)
  const best = ranked[0]
  const worst = ranked.length > 1 ? ranked[ranked.length - 1] : undefined
  const longest = [...stats].sort((a, b) => b.streak.value - a.streak.value)[0]

  const weeks = useMemo(() => {
    const out: { label: string; value: number | null; tip: string; parts: { pillar: PillarKey | null; pct: number }[] }[] = []
    const thisWeek = weekStartOf(today)
    for (let i = 7; i >= 0; i--) {
      const ws = addDaysISO(thisWeek, -7 * i)
      const we = addDaysISO(ws, 6)
      let d = 0
      let e = 0
      const byPillar = new Map<PillarKey | null, number>()
      for (const h of list) {
        const start = h.createdAt?.slice(0, 10) ?? ws
        if (start > we) continue
        const c = completion(h, doneDates(logs, h.id), start > ws ? start : ws, we, today)
        d += c.done
        e += c.expected
        const k = h.pillar ?? null
        byPillar.set(k, (byPillar.get(k) ?? 0) + Math.min(c.done, c.expected))
      }
      const v = pct(d, e)
      const label = weekFmt.format(new Date(ws + 'T12:00:00Z'))
      // a barra é dividida na cor do pilar de cada hábito feito
      const order: (PillarKey | null)[] = [...PILLAR_KEYS, null]
      const raw = order.filter((k) => byPillar.get(k)).map((k) => ({ pillar: k, n: byPillar.get(k)! }))
      const sum = raw.reduce((a, x) => a + x.n, 0)
      const parts = raw.map((x) => ({ pillar: x.pillar, pct: sum ? ((v ?? 0) * x.n) / sum : 0 }))
      out.push({ label, value: v, parts, tip: `Semana de ${label}: ${v == null ? 'sem hábitos' : `${v}% (${d} de ${e})`}` })
    }
    return out
  }, [list, logs, today])

  if (!habits.length) return <p className="m-0 text-sm text-muted">Crie hábitos para acompanhar a evolução aqui.</p>

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-1.5">
        {PERIODS.map((p) => (
          <button key={p.value} type="button" className="chip" aria-pressed={period === p.value} onClick={() => setPeriod(p.value)}>
            {p.label}
          </button>
        ))}
        <span className="w-3" />
        {FREQS.map((f) => (
          <button key={f.value} type="button" className="chip" aria-pressed={freq === f.value} onClick={() => setFreq(f.value)}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
        <Tile label="Feitos no período" value={total.expected ? `${pct(total.done, total.expected)}%` : '—'} sub={`${total.done} de ${total.expected} marcações`} />
        <Tile label="Maior sequência atual" value={longest && longest.streak.value ? `${longest.streak.value} ${longest.streak.unit === 'dia' ? (longest.streak.value === 1 ? 'dia' : 'dias') : longest.streak.unit === 'semana' ? (longest.streak.value === 1 ? 'semana' : 'semanas') : longest.streak.value === 1 ? 'mês' : 'meses'}` : '—'} sub={longest?.streak.value ? longest.h.name : 'nenhuma sequência ainda'} />
        <Tile label="Mais constante" value={best?.h.name ?? '—'} sub={best ? `${best.pct}% do esperado` : 'ainda sem dados'} text />
        <Tile label="Precisa de atenção" value={worst?.h.name ?? '—'} sub={worst ? `${worst.pct}% do esperado` : 'ainda sem dados'} text />
      </div>

      <div className="cal-layout">
        <section className="card min-w-0">
          <header className="card-head">
            <h2 className="card-title">Cada hábito no período</h2>
          </header>
          <div className="flex flex-col gap-2">
            {stats.map((s) => (
              <div key={s.h.id} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_3rem] items-center gap-3" style={pillarStyle(s.h.pillar)}>
                <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                  <i className="legend-dot shrink-0" />
                  <span className="truncate">{s.h.name}</span>
                </span>
                <span className="h-bar is-wide" role="img" aria-label={`${s.done} de ${s.expected}`}>
                  <i style={{ width: `${s.pct ?? 0}%` }} />
                </span>
                <b className="text-right text-sm tabular-nums">{s.pct == null ? '—' : `${s.pct}%`}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="card min-w-0">
          <header className="card-head">
            <h2 className="card-title">Semana a semana</h2>
          </header>
          <p className="mb-2 mt-0 text-xs text-muted">% dos hábitos feitos em cada uma das últimas 8 semanas, dividido pela cor do pilar</p>
          <div className="mb-3 flex flex-wrap gap-3 text-xs font-semibold text-muted">
            {legendOf(list).map((p) => (
              <span key={p ?? 'none'} className="inline-flex items-center gap-1.5" style={pillarStyle(p)}>
                <i className="legend-dot" /> {p ? PILLARS[p].name : 'Sem pilar'}
              </span>
            ))}
          </div>
          <div className="bars" role="list">
            {weeks.map((w, i) => (
              <span key={w.label} className="bar-col" role="listitem" title={w.tip} aria-label={w.tip}>
                <span className="text-[0.6875rem] font-bold tabular-nums">{w.value == null ? '' : `${w.value}%`}</span>
                <span className={cn('bar-stack', i === weeks.length - 1 && 'is-now')} style={{ height: `${(w.value ?? 0) * 1.3}px` }}>
                  {w.parts.map((p) => (
                    <i key={p.pillar ?? 'none'} style={{ ...pillarStyle(p.pillar), flexGrow: p.pct }} />
                  ))}
                </span>
              </span>
            ))}
          </div>
          <div className="flex gap-2 pt-1 text-[0.625rem] tabular-nums text-muted">
            {weeks.map((w) => (
              <span key={w.label} className="flex-1 text-center">
                {w.label}
              </span>
            ))}
          </div>
        </section>
      </div>
      <p className="m-0 text-xs text-muted">Percentual = marcações feitas ÷ esperadas até hoje (dias do hábito, ou a meta de vezes da semana/mês). Dias antes de o hábito ser criado não contam.</p>
    </div>
  )
}

function Tile({ label, value, sub, text }: { label: string; value: string; sub: string; text?: boolean }) {
  return (
    <div className="stat-box">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <b className={text ? 'text-lg leading-snug' : 'text-3xl tabular-nums'}>{value}</b>
      <span className="text-xs text-muted">{sub}</span>
    </div>
  )
}

function legendOf(habits: Habit[]): (PillarKey | null)[] {
  const used = new Set(habits.map((h) => h.pillar ?? null))
  return [...PILLAR_KEYS.filter((k) => used.has(k)), ...(used.has(null) ? [null] : [])]
}
